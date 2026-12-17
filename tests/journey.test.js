// Integration tests use a fresh temporary database and actual HTTP requests to Express.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import net from "node:net";
import Database from "better-sqlite3";
const dir = mkdtempSync(join(tmpdir(), "queueless-"));
const database = join(dir, "test.sqlite");
let server, base, sql, admin, desk, doctorJWT, day;
const patient = {
  name: "Test Patient",
  phone: "0000000222",
  age: 20,
  doctor: 1,
  reason: "Demo",
};
async function request(path, method = "GET", body, jwt, status = 200) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(jwt ? { Authorization: "Bearer " + jwt } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  return result;
}
before(async () => {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((r) => socket.close(r));
  const env = {
    ...process.env,
    NODE_ENV: "test",
    DEMO_PASSWORD: "TemporaryTestPass!",
    DATABASE_PATH: database,
    PORT: String(port),
    CLINIC_TZ: "Asia/Kolkata",
  };
  const seed = spawnSync(process.execPath, ["server/seed.js"], { env });
  assert.equal(seed.status, 0, seed.stderr.toString());
  server = spawn(process.execPath, ["server/index.js"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  base = "http://127.0.0.1:" + port + "/api";
  for (let i = 0; i < 100; i++) {
    try {
      day = (await request("/doctors")).day;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  assert.ok(day);
  sql = new Database(database);
  [admin, desk, doctorJWT] = await Promise.all(
    ["admin", "reception", "doctor"].map(
      async (username) =>
        (
          await request("/login", "POST", {
            username,
            password: env.DEMO_PASSWORD,
          })
        ).jwt,
    ),
  );
});
after(async () => {
  if (server?.exitCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
  sql?.close();
  rmSync(dir, { recursive: true, force: true });
});
test("Patient receipt, duplicate prevention, independent queues and cancellation ownership", async () => {
  const result = await request("/tokens", "POST", patient, null, 201);
  assert.equal(result.code, "CARD-005");
  assert.equal(result.wait, 48);
  await request("/tokens", "POST", patient, null, 409);
  const other = await request(
    "/tokens",
    "POST",
    { ...patient, doctor: 2 },
    null,
    201,
  );
  const matches = await request("/lookup", "POST", { query: patient.phone });
  assert.equal(matches.length, 2);
  assert.equal(matches[0].name, undefined);
  assert.equal(matches[0].cancelKey, undefined);
  await request(
    "/tokens/" + result.secret + "/cancel",
    "POST",
    { key: "x".repeat(40) },
    null,
    403,
  );
  for (const t of [result, other]) {
    await request("/tokens/" + t.secret + "/cancel", "POST", {
      key: t.cancelKey,
    });
    assert.equal((await request("/tokens/" + t.secret)).status, "Cancelled");
  }
  await request("/tokens", "POST", { ...patient, age: -1 }, null, 400);
});
test("Doctor role, priority audit, SSE, alerts, consultation and analytics", async () => {
  await request("/staff/queues?doctor=1", "GET", null, null, 401);
  await request("/staff/queues?doctor=2", "GET", null, doctorJWT, 403);
  let rows = await request("/staff/queues?doctor=1", "GET", null, desk);
  const last = rows.at(-1);
  const key = sql
    .prepare("SELECT secret FROM tokens WHERE id=?")
    .get(last.id).secret;
  assert.equal((await request("/tokens/" + key)).ahead, 3);
  assert.ok(
    sql
      .prepare("SELECT 1 FROM alerts WHERE token=? AND kind='three-away'")
      .get(last.id),
  );
  const signal = new AbortController();
  try {
    const stream = await fetch(base + "/events", { signal: signal.signal }),
      reader = stream.body.getReader();
    await reader.read();
    await request(
      "/staff/tokens/" + last.id,
      "PATCH",
      { action: "emergency", note: "Simulated priority change" },
      desk,
    );
    const chunk = await reader.read();
    assert.match(new TextDecoder().decode(chunk.value), /data: changed/);
  } finally {
    signal.abort();
  }
  assert.equal(
    sql
      .prepare(
        "SELECT note FROM audit_log WHERE token=? AND action='emergency'",
      )
      .get(last.id).note,
    "Simulated priority change",
  );
  rows = await request("/staff/queues?doctor=1", "GET", null, doctorJWT);
  assert.equal(rows[0].id, last.id);
  await request("/staff/doctors/1/call", "POST", {}, desk, 403);
  await request("/staff/doctors/1/call", "POST", {}, doctorJWT);
  assert.equal((await request("/tokens/" + key)).status, "Called");
  assert.ok(
    sql
      .prepare("SELECT 1 FROM alerts WHERE token=? AND kind='called'")
      .get(last.id),
  );
  for (const [action, status] of [
    ["start", "In consultation"],
    ["complete", "Completed"],
  ]) {
    await request("/staff/tokens/" + last.id, "PATCH", { action }, doctorJWT);
    assert.equal((await request("/tokens/" + key)).status, status);
  }
  assert.equal(
    (await request("/staff/analytics", "GET", null, admin)).week.at(-1).served,
    1,
  );
});
test("Appointment reservation, slot collision, automatic check-in, private receipt and priority", async () => {
  const tomorrow = new Date(Date.parse(day) + 86400000)
    .toISOString()
    .slice(0, 10);
  const [slot] = await request("/slots?doctor=3&day=" + tomorrow);
  const body = { ...patient, doctor: 3, day: tomorrow, slot };
  const booked = await request("/appointments", "POST", body, null, 201);
  await request(
    "/appointments",
    "POST",
    { ...body, phone: "0000000999" },
    null,
    409,
  );
  assert.equal(
    (await request("/appointments/" + booked.accessKey)).status,
    "Booked",
  );
  // Simulate the reserved time becoming due without a real overnight wait.
  sql
    .prepare("UPDATE appointments SET day=?,slot=? WHERE id=?")
    .run(day, "00:00", Number(booked.reference.slice(4)));
  const checked = await request("/appointments/" + booked.accessKey);
  assert.equal(checked.status, "Checked in");
  assert.equal(checked.token.position, 1);
  assert.ok(checked.token.cancelKey);
  await request("/doctors");
  assert.equal(
    sql
      .prepare("SELECT count(*) n FROM tokens WHERE appointment IS NOT NULL")
      .get().n,
    1,
  );
});
test("Admin doctor settings, capacity, walk-ins, reorder and no-show", async () => {
  const d = {
    name: "Dr. Test",
    department: "ENT",
    prefix: "ENT",
    avg: 5,
    daily_limit: 2,
    available: 1,
  };
  await request("/staff/doctors", "POST", d, desk, 403);
  await request("/staff/doctors", "POST", d, admin, 201);
  const id = (await request("/doctors")).doctors.at(-1).id;
  const [a, b] = await Promise.all(
    ["0000000888", "0000000889"].map((phone) =>
      request(
        "/staff/walkins",
        "POST",
        { ...patient, doctor: id, phone },
        desk,
        201,
      ),
    ),
  );
  assert.notEqual(a.code, b.code);
  await request("/tokens", "POST", { ...patient, doctor: id }, null, 409);
  const rows = await request("/staff/queues?doctor=" + id, "GET", null, desk);
  await request("/staff/tokens/" + rows[1].id, "PATCH", { action: "up" }, desk);
  await request("/staff/doctors/" + id + "/call", "POST", {}, admin);
  await request(
    "/staff/tokens/" + rows[1].id,
    "PATCH",
    { action: "skip" },
    admin,
  );
  await request("/staff/doctors/" + id, "PATCH", { ...d, available: 0 }, admin);
  assert.equal((await request("/doctors")).doctors.at(-1).available, 0);
});
test("Day turnover releases stale tokens and restarts numbering", async () => {
  sql.prepare("UPDATE tokens SET day='2000-01-01' WHERE doctor=4").run();
  const t = await request(
    "/tokens",
    "POST",
    { ...patient, doctor: 4 },
    null,
    201,
  );
  assert.equal(t.code, "ORTH-001");
  assert.equal(
    sql
      .prepare("SELECT status FROM tokens WHERE doctor=4 AND day='2000-01-01'")
      .get().status,
    "Cancelled",
  );
});
