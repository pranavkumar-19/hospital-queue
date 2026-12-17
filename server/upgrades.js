// Remove the original per-phone booking constraint while keeping every existing receipt.
export function migrateFamilies(db) {
  if (db.pragma("user_version", { simple: true }) >= 1) return;
  db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      db.exec(`
        CREATE TABLE family_appointments (
          id INTEGER PRIMARY KEY, doctor INTEGER NOT NULL REFERENCES doctors(id),
          patient INTEGER NOT NULL REFERENCES patients(id), phone TEXT NOT NULL,
          day TEXT NOT NULL, slot TEXT NOT NULL, reason TEXT NOT NULL, status TEXT DEFAULT 'Booked',
          UNIQUE(doctor,day,slot), UNIQUE(doctor,day,patient)
        );
        INSERT INTO family_appointments SELECT * FROM appointments;
        DROP TABLE appointments;
        ALTER TABLE family_appointments RENAME TO appointments;
        DROP INDEX IF EXISTS active_phone;
        CREATE UNIQUE INDEX active_patient ON tokens(doctor,patient)
          WHERE status IN ('Waiting','Called','In consultation');
        PRAGMA user_version=1;
      `);
      if (db.pragma("foreign_key_check").length) throw new Error("Queue migration failed");
    })();
  } finally { db.pragma("foreign_keys = ON"); }
}
export const clinic = {
  name: process.env.CLINIC_NAME || "QueueLess demo clinic",
  address: process.env.CLINIC_ADDRESS || "",
};

