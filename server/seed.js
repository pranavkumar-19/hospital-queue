import bcrypt from "bcryptjs";
import { db, one, run, clinicClock, issue, doctor } from "./store.js";
const production = process.env.NODE_ENV === "production";
const roles = ["admin", "reception", "doctor"];
const passwords = roles.map(
  (role) =>
    process.env[role.toUpperCase() + "_PASSWORD"] ||
    (!production && (process.env.DEMO_PASSWORD || "QueueLessDemo26!")),
);
if (
  passwords.some((p) => !p || p.length < 12 || Buffer.byteLength(p) > 72) ||
  (production &&
    (new Set(passwords).size !== 3 || passwords.includes("QueueLessDemo26!")))
)
  throw new Error("Set a different 12–72 byte password for each hosted role.");
db.transaction(() => {
  const doctors = [
    ["Dr. Meera Krishnan", "Cardiology", "CARD", 12],
    ["Dr. Arjun Raman", "General Medicine", "GEN", 8],
    ["Dr. Nila Iyer", "Paediatrics", "PED", 10],
    ["Dr. Karthik Kumar", "Orthopaedics", "ORTH", 15],
  ];
  if (!one("SELECT id FROM doctors LIMIT 1")) {
    for (const [name, dept, prefix, avg] of doctors)
      run(
        "INSERT INTO doctors(name,department,prefix,avg,daily_limit) VALUES(?,?,?,?,?)",
        name,
        dept,
        prefix,
        avg,
        60,
      );
    for (let i = 0; i < 10; i++) {
      const number = "00000000" + String(i).padStart(2, "0"),
        name =
          [
            "Anu",
            "Mani",
            "Kavi",
            "Ravi",
            "Devi",
            "Nila",
            "Hari",
            "Maya",
            "Arun",
            "Vani",
          ][i] + " Demo";
      const p = run(
        "INSERT INTO patients(name,phone,age) VALUES(?,?,?)",
        name,
        number,
        20 + i,
      );
      issue(
        doctor([1, 2, 1, 3, 2, 4, 1, 3, 2, 1][i]),
        { id: p.lastInsertRowid, phone: number },
        "Demo visit",
        clinicClock().day,
      );
    }
  }
  for (const [i, role] of roles.entries()) {
    if (!one("SELECT id FROM staff_users WHERE username=?", role))
      run(
        "INSERT INTO staff_users(username,hash,role,doctor) VALUES(?,?,?,?)",
        role,
        bcrypt.hashSync(passwords[i], 12),
        role,
        role === "doctor" ? 1 : null,
      );
  }
})();
console.log(
  "Seed complete. Accounts: admin, reception, doctor. Password is configured in .env or the local demo default.",
);
