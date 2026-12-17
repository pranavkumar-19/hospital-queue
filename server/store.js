import { migrateFamilies, clinic } from "./upgrades.js";
import "dotenv/config";
import Database from "better-sqlite3";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomBytes } from "node:crypto";

const path = process.env.DATABASE_PATH || "./data/queue.sqlite";
mkdirSync(dirname(path), { recursive: true });
export const db = new Database(path);
db.pragma("journal_mode = WAL");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
migrateFamilies(db);
export const one = (sql, ...args) => db.prepare(sql).get(...args);
export const all = (sql, ...args) => db.prepare(sql).all(...args);
export const run = (sql, ...args) => db.prepare(sql).run(...args);
export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
export function clinicClock(time = Date.now()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: process.env.CLINIC_TZ || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(time)
      .map((x) => [x.type, x.value]),
  );
  return {
    day: parts.year + "-" + parts.month + "-" + parts.day,
    slot: parts.hour + ":" + parts.minute,
  };
}
export function string(value, min, max, label) {
  if (typeof value !== "string") fail("Enter a valid " + label);
  const s = value.trim();
  if (s.length < min || s.length > max || /[<>\x00-\x1f]/u.test(s))
    fail("Check " + label + " (" + min + "–" + max + " characters)");
  return s;
}
export function integer(value, min, max, label) {
  if (
    typeof value !== "number" &&
    (typeof value !== "string" || !/^\d+$/.test(value))
  )
    fail("Check " + label);
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail("Check " + label);
  return n;
}
export function phone(value) {
  const p = String(value ?? "")
    .replace(/[\s()-]/g, "")
    .replace(/^\+91/, "");
  if (!/^\d{10}$/.test(p)) fail("Enter a 10-digit Indian phone number");
  return p;
}
export function person(body) {
  const name = string(body.name, 2, 80, "name"),
    number = phone(body.phone),
    age = integer(body.age, 0, 120, "age");
  // Prefer the identity attached to an existing reservation or active token on upgraded databases.
  const existing = one(`SELECT p.id FROM patients p WHERE p.phone=? AND p.name=? COLLATE NOCASE AND p.age=?
    ORDER BY (EXISTS(SELECT 1 FROM appointments a WHERE a.patient=p.id AND a.status='Booked')
      OR EXISTS(SELECT 1 FROM tokens t WHERE t.patient=p.id AND t.status IN ('Waiting','Called','In consultation'))) DESC, p.id LIMIT 1`,
    number, name, age);
  if (existing) return {id:existing.id,phone:number};
  return {
    id: Number(
      run(
        "INSERT INTO patients(name,phone,age) VALUES(?,?,?)",
        name,
        number,
        age,
      ).lastInsertRowid,
    ),
    phone: number,
  };
}
export function doctor(id) {
  return (
    one(
      "SELECT * FROM doctors WHERE id=?",
      integer(id, 1, 2147483647, "doctor"),
    ) || fail("Doctor unavailable", 404)
  );
}
export const active = "('Waiting','Called','In consultation')";
export function queue(id) {
  // A patient already being seen keeps their place. Manual ordering works within equal priority tiers.
  return all(
    `SELECT * FROM tokens WHERE doctor=? AND status IN ${active}
 ORDER BY CASE WHEN status='Waiting' THEN 1 ELSE 0 END,priority DESC,slot IS NULL,slot,rank,id`,
    id,
  );
}
export function reserve(d, day) {
  const used = one(
    "SELECT count(*) n FROM tokens WHERE doctor=? AND day=?",
    d.id,
    day,
  ).n;
  const booked = one(
    "SELECT count(*) n FROM appointments WHERE doctor=? AND day=? AND status='Booked'",
    d.id,
    day,
  ).n;
  if (used + booked >= d.daily_limit) fail("Daily limit reached", 409);
}
export function issue(d, p, reason, day, appointment = null) {
  if (
    one(
      `SELECT id FROM tokens WHERE doctor=? AND patient=? AND status IN ${active}`,
      d.id,
      p.id,
    )
  )
    fail("An active token already exists for this doctor and phone", 409);
  const seq = one(
    "SELECT coalesce(max(seq),0)+1 n FROM tokens WHERE doctor=? AND day=?",
    d.id,
    day,
  ).n;
  const code = d.prefix + "-" + String(seq).padStart(3, "0");
  const result = run(
    "INSERT INTO tokens(doctor,patient,phone,reason,day,seq,code,secret,cancel_key,slot,rank,appointment,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
    d.id,
    p.id,
    p.phone,
    reason,
    day,
    seq,
    code,
    randomBytes(18).toString("hex"),
    randomBytes(20).toString("hex"),
    appointment?.slot ?? null,
    seq,
    appointment?.id ?? null,
    Date.now(),
  );
  return one("SELECT * FROM tokens WHERE id=?", result.lastInsertRowid);
}
export function delay(id) {
  const row = one("SELECT until_ms FROM doctor_delays WHERE doctor=?", id);
  return Math.max(0, Math.ceil(((row?.until_ms || 0) - Date.now()) / 60000));
}
export function view(t) {
  const d = doctor(t.doctor),
    pos = queue(d.id).findIndex((x) => x.id === t.id) + 1;
  const ahead = Math.max(0, pos - 1);
  return {
    code: t.code,
    secret: t.secret,
    day: t.day,
    status: t.status,
    doctor: d.name,
    department: d.department,
    position: pos,
    ahead,
    wait: t.status === "Waiting" ? ahead * d.avg + delay(d.id) : 0,
    estimatedAt: Date.now(), clinic, delay: delay(d.id),
    arrived: !!one("SELECT 1 FROM arrivals WHERE token=?", t.id),
  };
}
export const slots = Array.from(
  { length: 16 },
  (_, i) =>
    String(9 + Math.floor(i / 2)).padStart(2, "0") + (i % 2 ? ":30" : ":00"),
);
export function tick() {
  const { day, slot } = clinicClock();
  return db.transaction(() => {
    let changed = run(
      `UPDATE tokens SET status='Cancelled' WHERE day<? AND status IN ${active}`,
      day,
    ).changes;
    run(
      "UPDATE appointments SET status='Expired' WHERE day<? AND status='Booked'",
      day,
    );
    for (const a of all(
      "SELECT * FROM appointments WHERE status='Booked' AND day=? AND slot<=? ORDER BY slot",
      day,
      slot,
    )) {
      const d = doctor(a.doctor);
      if (!d.available) continue;
      const existing = one(
        `SELECT * FROM tokens WHERE doctor=? AND patient=? AND status IN ${active}`,
        d.id,
        a.patient,
      );
      if (existing)
        run(
          "UPDATE tokens SET slot=?,appointment=? WHERE id=?",
          a.slot,
          a.id,
          existing.id,
        );
      else issue(d, { id: a.patient, phone: a.phone }, a.reason, day, a);
      run("UPDATE appointments SET status='Checked in' WHERE id=?", a.id);
      changed++;
    }
    return changed;
  })();
}
