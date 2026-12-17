import {ArrivalPass} from "./reception";
import {Trip} from "./trip";
import React, { useState, useEffect, useRef } from "react";
import {
  CheckCircle2,
  Ticket,
  BellRing,
  Volume2,
  Clock3,
  Users,
  ListOrdered,
  CalendarCheck,
  Search,
} from "lucide-react";
import {
  useT,
  api,
  useLive,
  dst,
  Notice,
  Field,
  Loading,
  Submit,
  statusLabel,
  departments,
  update,
} from "./shared";

export function Patient({ mode, docs, day, id, jwt, onDone, clinic }) {
  const t = useT(),
    booking = mode === "book",
    walk = mode === "walk";
  const [doctor, setDoctor] = useState(id || ""),
    [date, setDate] = useState(day || ""),
    [slots, setSlots] = useState([]),
    [slot, setSlot] = useState(""),
    [error, err] = useState(""),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(null);
  useEffect(() => {
    if (!date && day) setDate(day);
  }, [day]);
  useEffect(() => {
    let active = true;
    setSlots([]);
    setSlot("");
    if (booking && doctor && date)
      api("/slots?doctor=" + doctor + "&day=" + date)
        .then((s) => {
          if (active) setSlots(s);
        })
        .catch((e) => {
          if (active) err(e.message);
        });
    return () => {
      active = false;
    };
  }, [doctor, date, booking]);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    err("");
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const r = await api(
        booking ? "/appointments" : walk ? "/staff/walkins" : "/tokens",
        { method: "POST", body, jwt },
      );
      setResult(r);
      update();
    } catch (e) {
      err(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (result)
    return (
      <section className="panel narrow">
        <CheckCircle2 className="successIcon" />
        <h1>
          {booking
            ? t("Visit booked", "முன்பதிவு முடிந்தது")
            : t("You’re in the queue", "வரிசையில் சேர்ந்துவிட்டீர்கள்")}
        </h1>
        <p>
          {result.doctor} · {result.day} {result.slot}
        </p>
        <div className="ticket">{result.code || result.reference}</div>
        {booking ? (
          <p>
            {t(
              "Your token is created automatically at the booked time. Track it using your phone number.",
              "முன்பதிவு நேரத்தில் டோக்கன் தானாக உருவாகும். தொலைபேசி எண்ணுடன் பார்க்கலாம்.",
            )}
          </p>
        ) : (
          <p>
            {t(
              "Save the private tracking link below to manage your token on another device.",
              "வேறொரு சாதனத்தில் பயன்படுத்த கீழுள்ள தனிப்பட்ட இணைப்பைச் சேமிக்கவும்.",
            )}
          </p>
        )}
        <div className="actions">
          <a
            className="btn primary"
            href={
              booking
                ? "#booking/" + result.accessKey
                : "#track/" + result.secret + "/" + result.cancelKey
            }
          >
            {booking
              ? t("Track booked visit", "முன்பதிவு நிலை")
              : t("Track my token", "டோக்கனைப் பார்க்க")}
          </a>
          {walk && (
            <button className="btn outline" onClick={onDone}>
              {t("Back to reception", "வரவேற்புக்குத் திரும்ப")}
            </button>
          )}
        </div>
      </section>
    );
  return (
    <section className={"panel " + (walk ? "" : "narrow")}>
      <div className="eyebrow">
        {booking ? <CalendarCheck size={17} /> : <Ticket size={17} />}QueueLess
      </div>
      <h1>
        {booking
          ? t("Book an appointment", "முன்பதிவு செய்க")
          : walk
            ? t("Add a walk-in", "நேரடி நோயாளியைச் சேர்க்க")
            : t("Join a queue", "வரிசையில் சேருங்கள்")}
      </h1>
      <p>{clinic?.name || "Participating clinic"} · Enter each family member’s own name and age. A contact number can be shared.</p>
      <form onSubmit={submit}>
        <Field label={t("Doctor and department", "மருத்துவர் மற்றும் துறை")}>
          <select
            name="doctor"
            required
            value={doctor}
            onChange={(e) => setDoctor(e.target.value)}
          >
            <option value="">
              {t("Choose a doctor", "மருத்துவரைத் தேர்ந்தெடுக்கவும்")}
            </option>
            {docs.map((d) => (
              <option
                key={d.id}
                value={d.id}
                disabled={booking ? !d.available : !d.open}
              >
                {d.name} ·{" "}
                {t(d.department, departments[d.department] || d.department)}
              </option>
            ))}
          </select>
        </Field>
        {booking && (
          <div className="formGrid">
            <Field label={t("Visit date", "தேதி")}>
              <input
                type="date"
                name="day"
                min={day}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field
              label={t("Time slot (clinic time)", "நேரம் (மருத்துவமனை நேரம்)")}
            >
              <select
                required
                name="slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
              >
                <option value="">
                  {slots.length
                    ? t("Choose a time", "நேரத்தைத் தேர்வுசெய்க")
                    : t("No available slots", "நேரம் கிடைக்கவில்லை")}
                </option>
                {slots.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>
        )}
        <Field label={t("Patient name", "நோயாளியின் பெயர்")}>
          <input
            name="name"
            autoComplete="name"
            minLength="2"
            maxLength="80"
            required
          />
        </Field>
        <div className="formGrid">
          <Field label={t("Phone number", "தொலைபேசி எண்")}>
            <input
              name="phone"
              type="tel"
              autoComplete="tel-national"
              pattern="[0-9]{10}"
              placeholder={t("10 digits", "10 இலக்கங்கள்")}
              required
            />
          </Field>
          <Field label={t("Age in years", "வயது")}>
            <input name="age" type="number" min="0" max="120" required />
          </Field>
        </div>
        <Field label={t("Reason for visit", "வருகைக்கான காரணம்")}>
          <textarea name="reason" maxLength="200" required rows="2" />
        </Field>
        <Notice>{error}</Notice>
        <Submit busy={busy}>
          {busy
            ? t("Saving…", "சேமிக்கிறது…")
            : booking
              ? t("Book appointment", "முன்பதிவு செய்க")
              : t("Get my token", "டோக்கன் பெறுக")}
        </Submit>
      </form>
    </section>
  );
}
export function Tracker({ id, cancelKey, connected }) {
  const t = useT(),
    [rows, setRows] = useState(null),
    [error, err] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [key, setKey] = useState(cancelKey || ""),
    [sound, setSound] = useState(false);
  const [token, loadError] = useLive(
    () => (id ? api("/tokens/" + id) : Promise.resolve(null)),
    [id], id ? 30000 : 0,
  );
  const audio = useRef(null),
    last = useRef("");
  const alert =
    token?.status === "Called"
      ? "called"
      : token?.status === "Waiting" && token.ahead === 3
        ? "three"
        : "";
  useEffect(() => {
    if (!sound || !alert || last.current === alert) return;
    last.current = alert;
    const ctx = audio.current,
      osc = ctx.createOscillator(),
      volume = ctx.createGain();
    osc.frequency.value = alert === "called" ? 880 : 660;
    volume.gain.setValueAtTime(0.12, ctx.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(volume);
    volume.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  }, [alert, sound]);
  useEffect(
    () => () => {
      audio.current?.close();
    },
    [],
  );
  async function lookup(e) {
    e.preventDefault();
    setBusy(true);
    err("");
    try {
      const r = await api("/lookup", {
        method: "POST",
        body: { query: new FormData(e.currentTarget).get("query") },
      });
      setRows(r);
      if (r.length === 1) dst("track/" + r[0].secret);
    } catch (e) {
      err(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    setBusy(true);
    err("");
    try {
      await api("/tokens/" + id + "/cancel", { method: "POST", body: { key } });
      setConfirm(false);
      update();
    } catch (e) {
      err(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!id)
    return (
      <section className="panel narrow">
        <div className="eyebrow">
          <Search size={16} />
          QueueLess
        </div>
        <h1>{t("Track my token", "என் டோக்கன் நிலை")}</h1>
        <p>
          {t(
            "Find today’s token using your token number or phone.",
            "இன்றைய டோக்கனை அதன் எண் அல்லது தொலைபேசி எண் மூலம் தேடுங்கள்.",
          )}
        </p>
        <form onSubmit={lookup}>
          <Field
            label={t("Token or phone number", "டோக்கன் அல்லது தொலைபேசி எண்")}
          >
            <input
              name="query"
              placeholder="CARD-001"
              required
              maxLength="60"
            />
          </Field>
          <Submit busy={busy}>{t("Find token", "டோக்கனைத் தேடுக")}</Submit>
        </form>
        <Notice>{error}</Notice>
        {rows?.length === 0 && (
          <p role="status">
            {t("No matching token for today.", "இன்றைய டோக்கன் கிடைக்கவில்லை.")}
          </p>
        )}
        {rows?.map((r) => (
          <a className="resultRow" key={r.secret} href={"#track/" + r.secret}>
            {r.code} · {r.doctor} · {statusLabel(t, r.status)}
          </a>
        ))}
      </section>
    );
  if (!token)
    return (
      <section className="panel narrow">
        {loadError ? <Notice>{loadError}</Notice> : <Loading />}
      </section>
    );
  const stages = ["Waiting", "Called", "In consultation", "Completed"],
    step = stages.indexOf(token.status);
  return (
    <section className="panel narrow">
      <div className="eyebrow">
        <Ticket size={16} />
        {t("LIVE TOKEN", "நேரடி டோக்கன்")}
      </div>
      <h1>{token.code}</h1>
      <p>
        {token.doctor} · {token.day}
      </p>
      <Notice>
        {loadError ||
          (!connected
            ? t("Reconnecting to live updates…", "மீண்டும் இணைக்கிறது…")
            : "")}
      </Notice>
      <span className={"statusTag state" + step}>
        {statusLabel(t, token.status)}
      </span>
      {alert && (
        <div className="turnAlert" role="alert">
          <BellRing />
          {alert === "called"
            ? t(
                "It’s your turn. Please proceed to the doctor.",
                "உங்கள் முறை. மருத்துவரை அணுகவும்.",
              )
            : t(
                "Three patients ahead. Please be ready.",
                "முன்னால் மூவர் உள்ளனர். தயாராக இருங்கள்.",
              )}
        </div>
      )}
      <div className="trackStats">
        {[
          [ListOrdered, t("Position", "இடம்"), token.position || "—"],
          [Users, t("Patients ahead", "முன்னால் உள்ளவர்கள்"), token.ahead],
          [
            Clock3,
            t("Est. wait", "காத்திருப்பு"),
            token.wait + " " + t("min", "நிமி"),
          ],
        ].map(([Icon, label, val]) => (
          <div key={label}>
            <Icon />
            <strong>{val}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <ArrivalPass token={token}/>
      {step===0 && !token.arrived && <><p>Current doctor delay: {token.delay || 0} min (included in the wait).</p>
      <Trip id="clinic" address={token.clinic?.address || ""} wait={token.wait} estimatedAt={token.estimatedAt}/></>}
      {step >= 0 && (
        <ol className="progressTrack">
          {stages.map((s, i) => (
            <li key={s} className={i <= step ? "done" : ""}>
              {statusLabel(t, s)}
            </li>
          ))}
        </ol>
      )}
      <div className="actions">
        {step >= 0 && step < 3 && (
          <button
            className="btn outline"
            onClick={async () => {
              try {
                if (!audio.current) audio.current = new AudioContext();
                await audio.current.resume();
                last.current = "";
                setSound(!sound);
              } catch {
                err(t("Sound unavailable", "ஒலி கிடைக்கவில்லை"));
              }
            }}
          >
            <Volume2 size={17} />
            {sound
              ? t("Mute sound", "ஒலியை நிறுத்து")
              : t("Enable sound", "ஒலியை இயக்கு")}
          </button>
        )}
        {[0, 1].includes(step) && (
          <button className="btn danger" onClick={() => setConfirm(true)}>
            {t("Cancel token", "டோக்கனை ரத்து செய்க")}
          </button>
        )}
      </div>
      {confirm && (
        <div className="confirm" role="group">
          <h3>{t("Leave this queue?", "வரிசையிலிருந்து வெளியேறவா?")}</h3>
          <p>
            {t(
              "Your place will be released to another patient.",
              "உங்கள் இடம் அடுத்த நோயாளிக்குக் கிடைக்கும்.",
            )}
          </p>
          {!cancelKey && (
            <Field
              label={t(
                "Cancellation key (last part of your private tracking link)",
                "ரகசிய இணைப்பின் கடைசி பகுதி",
              )}
            >
              <input value={key} onChange={(e) => setKey(e.target.value)} />
            </Field>
          )}
          <div className="actions">
            <button className="btn outline" onClick={() => setConfirm(false)}>
              {t("Keep token", "டோக்கனை வைத்திரு")}
            </button>
            <button className="btn danger" disabled={busy} onClick={cancel}>
              {t("Yes, leave queue", "ஆம், வெளியேறு")}
            </button>
          </div>
        </div>
      )}
      <Notice>{error}</Notice>
    </section>
  );
}

export function BookingStatus({ id }) {
  const t = useT(),
    [visit, error] = useLive(() => api("/appointments/" + id), [id]);
  useEffect(() => {
    if (visit?.token)
      dst("track/" + visit.token.secret + "/" + visit.token.cancelKey);
  }, [visit]);
  if (error) return <Notice>{error}</Notice>;
  if (!visit) return <Loading />;
  return (
    <section className="panel narrow">
      <div className="eyebrow">
        <CalendarCheck />
        {t("APPOINTMENT", "முன்பதிவு")}
      </div>
      <h1>{visit.reference}</h1>
      <p>
        {visit.doctor} · {visit.day} · {visit.slot}
      </p>
      <p>
        {visit.status === "Expired"
          ? t("This visit has expired.", "இந்த முன்பதிவு காலாவதியானது.")
          : t(
              "Save this private link. Your token will appear here automatically at check-in.",
              "இந்த தனிப்பட்ட இணைப்பைச் சேமியுங்கள். வருகை நேரத்தில் உங்கள் டோக்கன் தானாக இங்கே தோன்றும்.",
            )}
      </p>
    </section>
  );
}
