import React, { createContext, useContext, useEffect, useState } from "react";
export const Locale = createContext(false);
export const useT = () => {
  const tamil = useContext(Locale);
  return (en, ta) => (tamil ? ta : en);
};
export const origin = (import.meta.env.VITE_API_ORIGIN || "").replace(
  /\/$/,
  "",
);
export async function api(path, { method = "GET", body, jwt, signal } = {}) {
  const r = await fetch(origin + "/api" + path, {
    method,
    signal,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(jwt ? { Authorization: "Bearer " + jwt } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await r.json();
  if (!r.ok) throw new Error(result.error || "Please try again");
  return result;
}
export function useLive(load, dependencies, interval=0) {
  const [data, setData] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true,
      version = 0;
    async function refresh() {
      const v = ++version;
      try {
        const result = await load();
        if (live && v === version) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (live && v === version) setError(e.message);
      }
    }
    setData(null);
    refresh();
    const timer=interval ? setInterval(refresh,interval) : null;
    window.addEventListener("queue-change", refresh);
    return () => {
      clearInterval(timer);
      live = false;
      window.removeEventListener("queue-change", refresh);
    };
  }, dependencies);
  return [data, error];
}
export const update = () => window.dispatchEvent(new Event("queue-change"));
export function dst(path) {
  window.location.hash = path;
}
export function Notice({ children }) {
  const t = useT();
  const tamilErrors = {
    "Daily limit reached": "இன்றைய டோக்கன்கள் அனைத்தும் வழங்கப்பட்டன.",
    "An active token already exists for this doctor and phone":
      "இந்த மருத்துவரிடம் இந்த எண்ணுக்கு ஏற்கெனவே டோக்கன் உள்ளது.",
    "An appointment is already reserved for today":
      "இன்று ஏற்கெனவே முன்பதிவு உள்ளது.",
    "Enter a 10-digit Indian phone number":
      "10 இலக்க இந்திய தொலைபேசி எண்ணை உள்ளிடுக.",
    "Invalid sign-in details": "பயனர் பெயர் அல்லது கடவுச்சொல் தவறு.",
    "This token cannot be cancelled": "இந்த டோக்கனை ரத்து செய்ய இயலாது.",
    "Invalid cancellation key": "ரத்து செய்வதற்கான ரகசியக் குறியீடு தவறு.",
    "Slot unavailable": "இந்த நேரம் கிடைக்கவில்லை.",
    "Doctor is unavailable": "மருத்துவர் இப்போது இல்லை.",
    "A booking or token already exists":
      "ஏற்கெனவே முன்பதிவு அல்லது டோக்கன் உள்ளது.",
    "Already at the edge of this priority group":
      "இந்த முன்னுரிமைக் குழுவில் மேலும் நகர்த்த முடியாது.",
    "Choose a date within the next 90 days":
      "அடுத்த 90 நாட்களில் ஒரு தேதியைத் தேர்ந்தெடுக்கவும்.",
    "Sign in again": "மீண்டும் உள்நுழைக.",
    "Queue status changed": "வரிசை நிலை மாறியுள்ளது.",
    "Too many requests. Try again shortly.":
      "சிறிது நேரம் கழித்து மீண்டும் முயலவும்.",
  };
  return children ? (
    <div role="alert" className="notice">
      {t(children, tamilErrors[children] || children)}
    </div>
  ) : null;
}
export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Loading() {
  return <div className="skeleton" aria-label="Loading" role="status" />;
}
export function Submit({ busy, children }) {
  return (
    <button className="btn primary" disabled={busy}>
      {children}
    </button>
  );
}
export function statusLabel(t, s) {
  const labels = {
    Waiting: "காத்திருக்கிறது",
    Called: "அழைக்கப்பட்டது",
    "In consultation": "ஆலோசனையில்",
    Completed: "முடிந்தது",
    Cancelled: "ரத்து செய்யப்பட்டது",
  };
  return t(s, labels[s] || s);
}
export const departments = {
  Cardiology: "இதயவியல்",
  "General Medicine": "பொது மருத்துவம்",
  Paediatrics: "குழந்தை மருத்துவம்",
  Orthopaedics: "எலும்பியல்",
};
