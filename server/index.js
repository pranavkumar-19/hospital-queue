import {traffic} from "./travel.js";
import {clinic} from "./upgrades.js";
import {delay} from "./store.js";
import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import {
  db,
  one,
  all,
  run,
  fail,
  string,
  integer,
  phone,
  person,
  doctor,
  active,
  clinicClock,
  queue,
  reserve,
  issue,
  view,
  slots,
  tick,
} from "./store.js";
import { notify } from "./notifications.js";

const app = express(),
  clients = new Set();
const production = process.env.NODE_ENV === "production";
if (production && (process.env.JWT_SECRET || "").length < 32)
  throw new Error("Set JWT_SECRET to at least 32 random characters");
const secret = process.env.JWT_SECRET || randomBytes(40).toString("hex");
const origins = (process.env.CORS_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim());
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(
  cors({
    origin(origin, cb) {
      cb(null, !origin || origins.includes(origin));
    },
  }),
);
app.use(express.json({ limit: "12kb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
const limit = (max, windowMs) =>
  rateLimit({
    max,
    windowMs,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again shortly." },
  });
app.use("/api", limit(600, 60000));
function changed() {
  notify();
  for (const r of clients) r.write("data: changed\n\n");
}
function synchronize() {
  if (tick()) changed();
}
synchronize();
setInterval(synchronize, 15000).unref();
app.use("/api", (req, res, next) => {
  if (
    ["POST", "PATCH"].includes(req.method) &&
    (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
  )
    fail("Send a JSON object");
  synchronize();
  next();
});
app.get("/api/events", (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.write("retry: 3000\nevent: ready\ndata: connected\n\n");
  clients.add(res);
  const timer = setInterval(() => res.write(": heartbeat\n\n"), 20000);
  res.on("close", () => {
    clearInterval(timer);
    clients.delete(res);
  });
});
app.post("/api/travel", limit(15, 60000), traffic);
app.get("/api/doctors", (req, res) =>
  res.json({
    day: clinicClock().day,
    clinic, doctors: all("SELECT * FROM doctors ORDER BY id").map((d) => {
      const q = queue(d.id),
        day = clinicClock().day;
      const used = one(
        "SELECT count(*) n FROM tokens WHERE doctor=? AND day=?",
        d.id,
        day,
      ).n;
      const reserved = one(
        "SELECT count(*) n FROM appointments WHERE doctor=? AND day=? AND status='Booked'",
        d.id,
        day,
      ).n;
      return {
        ...d,
        length: q.length,
        open: !!d.available && used + reserved < d.daily_limit,
        wait: q.length * d.avg + delay(d.id),
      };
    }),
  }),
);
function join(body) {
  const d = doctor(body.doctor),
    { day } = clinicClock();
  if (!d.available) fail("Doctor is unavailable", 409);
  reserve(d, day);
  const p = person(body),
    reason = string(body.reason, 1, 200, "reason");
  if (
    one(
      "SELECT id FROM appointments WHERE doctor=? AND day=? AND patient=? AND status='Booked'",
      d.id,
      day,
      p.id,
    )
  )
    fail("An appointment is already reserved for today", 409);
  return issue(d, p, reason, day);
}
function receipt(t) {
  return { ...view(t), cancelKey: t.cancel_key };
}
app.post("/api/tokens", limit(35, 60000), (req, res) => {
  const t = db.transaction(join)(req.body);
  changed();
  res.status(201).json(receipt(t));
});
app.post("/api/lookup", limit(30, 60000), (req, res) => {
  const q = string(req.body.query, 3, 60, "token or phone");
  const rows = /^[A-Z]{2,8}-\d{3,}$/i.test(q)
    ? all(
        "SELECT * FROM tokens WHERE day=? AND code=?",
        clinicClock().day,
        q.toUpperCase(),
      )
    : all(
        "SELECT * FROM tokens WHERE day=? AND phone=? ORDER BY id DESC",
        clinicClock().day,
        phone(q),
      );
  res.json(rows.map(view));
});
app.get("/api/tokens/:secret", (req, res) => {
  const t =
    one("SELECT * FROM tokens WHERE secret=?", req.params.secret) ||
    fail("Token not found", 404);
  res.json(view(t));
});
app.post("/api/tokens/:secret/cancel", limit(25, 60000), (req, res) => {
  const t =
    one(
      "SELECT * FROM tokens WHERE secret=? AND cancel_key=?",
      req.params.secret,
      string(req.body.key, 40, 40, "private cancellation key"),
    ) || fail("Invalid cancellation key", 403);
  if (!["Called", "Waiting"].includes(t.status))
    fail("This token cannot be cancelled", 409);
  run("UPDATE tokens SET status='Cancelled' WHERE id=?", t.id);
  changed();
  res.json({ ok: true });
});
function validDay(day) {
  if (
    typeof day !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day ||
    day < clinicClock().day ||
    day > clinicClock(Date.now() + 90 * 86400000).day
  )
    fail("Choose a date within the next 90 days");
  return day;
}
function availableSlots(id, day) {
  const taken = all(
    "SELECT slot FROM appointments WHERE doctor=? AND day=?",
    id,
    day,
  ).map((a) => a.slot);
  const now = clinicClock();
  return slots.filter(
    (s) => !taken.includes(s) && (day > now.day || s > now.slot),
  );
}
app.get("/api/slots", (req, res) => {
  const d = doctor(req.query.doctor),
    day = validDay(req.query.day);
  let free = availableSlots(d.id, day);
  try {
    reserve(d, day);
  } catch (e) {
    if (e.status !== 409) throw e;
    free = [];
  }
  res.json(d.available ? free : []);
});
app.post("/api/appointments", limit(35, 60000), (req, res) => {
  const result = db.transaction((b) => {
    const d = doctor(b.doctor),
      day = validDay(b.day);
    if (!d.available || !availableSlots(d.id, day).includes(b.slot))
      fail("Slot unavailable", 409);
    reserve(d, day);
    const p = person(b);
    if (
      one(
        "SELECT id FROM appointments WHERE doctor=? AND day=? AND patient=?",
        d.id,
        day,
        p.id,
      ) ||
      one(
        `SELECT id FROM tokens WHERE doctor=? AND day=? AND patient=? AND status IN ${active}`,
        d.id,
        day,
        p.id,
      )
    )
      fail("A booking or token already exists", 409);
    const result = run(
      "INSERT INTO appointments(doctor,patient,phone,day,slot,reason) VALUES(?,?,?,?,?,?)",
      d.id,
      p.id,
      p.phone,
      day,
      b.slot,
      string(b.reason, 1, 200, "reason"),
    );
    const accessKey = randomBytes(24).toString("hex");
    run(
      "INSERT INTO appointment_links(appointment,access_key) VALUES(?,?)",
      result.lastInsertRowid,
      accessKey,
    );
    return {
      reference: "APT-" + result.lastInsertRowid,
      day,
      slot: b.slot,
      doctor: d.name,
      accessKey,
    };
  })(req.body);
  changed();
  res.status(201).json(result);
});
app.get("/api/appointments/:key", (req, res) => {
  const a =
    one(
      "SELECT a.id,a.day,a.slot,a.status,d.name doctor FROM appointment_links l JOIN appointments a ON a.id=l.appointment JOIN doctors d ON d.id=a.doctor WHERE l.access_key=?",
      req.params.key,
    ) || fail("Unknown booking", 404);
  const token = one("SELECT * FROM tokens WHERE appointment=?", a.id);
  res.json({
    ...a,
    reference: "APT-" + a.id,
    token: token ? receipt(token) : null,
  });
});
app.post("/api/login", limit(12, 900000), async (req, res) => {
  const u = one(
    "SELECT * FROM staff_users WHERE username=?",
    string(req.body.username, 1, 60, "username"),
  );
  const pass = string(req.body.password, 1, 128, "password");
  if (!u || !(await bcrypt.compare(pass, u.hash)))
    fail("Invalid sign-in details", 401);
  res.json({
    jwt: jwt.sign({ sub: String(u.id) }, secret, {
      expiresIn: "4h",
      algorithm: "HS256",
    }),
    role: u.role,
    doctor: u.doctor,
  });
});
app.use("/api/staff", (req, res, next) => {
  try {
    const claims = jwt.verify(
      (req.headers.authorization || "").replace(/^Bearer /, ""),
      secret,
      { algorithms: ["HS256"] },
    );
    req.staff = one(
      "SELECT id,role,doctor FROM staff_users WHERE id=?",
      Number(claims.sub),
    );
  } catch {}
  if (!req.staff) fail("Sign in again", 401);
  next();
});
function access(req, roles, id) {
  if (
    !roles.includes(req.staff.role) ||
    (req.staff.role === "doctor" && id !== req.staff.doctor)
  )
    fail("Access denied", 403);
}
const desk = ["reception", "admin"],
  care = ["doctor", "admin"];
app.post("/api/staff/doctors/:id/delay", (req,res) => {
  const d=doctor(req.params.id);
  access(req, [...desk,"doctor"],d.id);
  const minutes=integer(req.body.minutes,0,480,"delay in minutes");
  run("INSERT INTO doctor_delays VALUES(?,?) ON CONFLICT(doctor) DO UPDATE SET until_ms=excluded.until_ms",d.id,Date.now()+60000*minutes);
  changed(); res.json({ok:true});
});
app.post("/api/staff/doctors/:id/checkin",(req,res) => {
  const d=doctor(req.params.id);
  access(req,desk);
  const day=clinicClock().day;
  if(req.body.day !== day) fail("This pass belongs to a different day",409);
  const code=string(req.body.code,4,20,"token code").toUpperCase();
  const t=one("SELECT id,status FROM tokens WHERE doctor=? AND day=? AND code=?",d.id,day,code);
  if(!t || !["Waiting","Called"].includes(t.status)) fail("No active token for this doctor and day",409);
  const result=run("INSERT OR IGNORE INTO arrivals VALUES(?,?)",t.id,Date.now());
  if(result.changes){ audit(req,t.id,"arrival"); changed(); }
  res.json({code,arrived:true});
});
app.get("/api/staff/queues", (req, res) => {
  const d = doctor(req.query.doctor);
  access(req, [...desk, "doctor"], d.id);
  res.json(
    queue(d.id).map((t) => {
      const p = one("SELECT name,age FROM patients WHERE id=?", t.patient);
      return {
        id: t.id,
        code: t.code,
        status: t.status,
        arrived: !!one("SELECT 1 FROM arrivals WHERE token=?",t.id),
        priority: t.priority,
        slot: t.slot,
        reason: t.reason,
        ...p,
      };
    }),
  );
});
app.post("/api/staff/walkins", (req, res) => {
  access(req, desk);
  const t = db.transaction(join)(req.body);
  changed();
  res.status(201).json(receipt(t));
});
function audit(req, id, act, note = "") {
  run(
    "INSERT INTO audit_log(staff,token,action,note,created) VALUES(?,?,?,?,?)",
    req.staff.id,
    id,
    act,
    note,
    Date.now(),
  );
}
app.post("/api/staff/doctors/:id/call", (req, res) => {
  const d = doctor(req.params.id);
  access(req, care, d.id);
  db.transaction(() => {
    const q = queue(d.id);
    if (!q.length || q[0].status !== "Waiting")
      fail("Finish the current consultation or wait for a patient", 409);
    run(
      "UPDATE tokens SET status='Called',called=? WHERE id=?",
      Date.now(),
      q[0].id,
    );
    audit(req, q[0].id, "call");
  })();
  changed();
  res.json({ ok: true });
});
app.patch("/api/staff/tokens/:id", (req, res) => {
  db.transaction(() => {
    const t =
      one(
        "SELECT * FROM tokens WHERE id=?",
        integer(req.params.id, 1, 2147483647, "token"),
      ) || fail("Unknown token", 404);
    const action = req.body.action;
    const transitions = {
      start: ["Called", "In consultation"],
      complete: ["In consultation", "Completed"],
      skip: ["Called", "Cancelled"],
    };
    if (Object.hasOwn(transitions, action)) {
      access(req, care, t.doctor);
      const [from, to] = transitions[action];
      if (t.status !== from) fail("Queue status changed", 409);
      run(
        "UPDATE tokens SET status=?,completed=? WHERE id=?",
        to,
        to === "Completed" ? Date.now() : null,
        t.id,
      );
    } else if (action === "cancel") {
      access(req, desk);
      if (!["Waiting", "Called"].includes(t.status))
        fail("Queue status changed", 409);
      run("UPDATE tokens SET status='Cancelled' WHERE id=?", t.id);
    } else if (action === "emergency") {
      access(req, [...desk, "doctor"], t.doctor);
      if (t.status !== "Waiting")
        fail("Only waiting tokens can be flagged", 409);
      const note = string(req.body.note, 3, 180, "audit note");
      run("UPDATE tokens SET priority=1 WHERE id=?", t.id);
      audit(req, t.id, action, note);
      return;
    } else if (action === "up" || action === "down") {
      access(req, desk);
      if (t.status !== "Waiting") fail("Only waiting tokens can move", 409);
      const peers = queue(t.doctor).filter(
        (x) =>
          x.status === "Waiting" &&
          x.priority === t.priority &&
          x.slot === t.slot,
      );
      const neighbor =
        peers[
          peers.findIndex((x) => x.id === t.id) + (action === "up" ? -1 : 1)
        ];
      if (!neighbor) fail("Already at the edge of this priority group", 409);
      run("UPDATE tokens SET rank=? WHERE id=?", neighbor.rank, t.id);
      run("UPDATE tokens SET rank=? WHERE id=?", t.rank, neighbor.id);
    } else fail("Unknown action");
    audit(req, t.id, action);
  })();
  changed();
  res.json({ ok: true });
});
function doctorFields(b) {
  return [
    string(b.name, 2, 80, "doctor name"),
    string(b.department, 2, 60, "department"),
    integer(b.avg, 1, 180, "average minutes"),
    integer(b.daily_limit, 1, 999, "daily limit"),
    integer(b.available, 0, 1, "availability"),
  ];
}
app.post("/api/staff/doctors", (req, res) => {
  access(req, ["admin"]);
  const prefix = string(req.body.prefix, 2, 8, "prefix").toUpperCase();
  if (!/^[A-Z]+$/.test(prefix)) fail("Use letters for the prefix");
  if (one("SELECT id FROM doctors WHERE prefix=?", prefix))
    fail("Prefix already in use", 409);
  run(
    "INSERT INTO doctors(name,department,avg,daily_limit,available,prefix) VALUES(?,?,?,?,?,?)",
    ...doctorFields(req.body),
    prefix,
  );
  changed();
  res.status(201).json({ ok: true });
});
app.patch("/api/staff/doctors/:id", (req, res) => {
  access(req, ["admin"]);
  const d = doctor(req.params.id);
  run(
    "UPDATE doctors SET name=?,department=?,avg=?,daily_limit=?,available=? WHERE id=?",
    ...doctorFields(req.body),
    d.id,
  );
  changed();
  res.json({ ok: true });
});
app.get("/api/staff/analytics", (req, res) => {
  access(req, ["admin"]);
  const week = Array.from({ length: 7 }, (_, i) => ({
    day: clinicClock(Date.now() - (6 - i) * 86400000).day,
    served: 0,
    wait: 0,
  }));
  const hours = Array(24).fill(0);
  for (const t of all(
    "SELECT day,created,called,status FROM tokens WHERE day>=?",
    week[0].day,
  )) {
    const row = week.find((r) => r.day === t.day);
    if (!row) continue;
    hours[Number(clinicClock(t.created).slot.slice(0, 2))]++;
    if (t.status === "Completed") {
      row.served++;
      row.wait += (t.called - t.created) / 60000;
    }
  }
  res.json({
    week: week.map((r) => ({
      ...r,
      wait: r.served ? Math.round(r.wait / r.served) : 0,
    })),
    hours,
  });
});
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Unknown endpoint" }),
);
app.use(express.static(resolve("dist")));
app.get("/{*path}", (req, res) => res.sendFile(resolve("dist/index.html")));
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err.message);
  res
    .status(status)
    .json({ error: status === 500 ? "Request failed" : err.message });
});
app.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.log("QueueLess listening on " + (process.env.PORT || 3000)),
);
