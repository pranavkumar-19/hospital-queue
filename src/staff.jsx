import {ReceptionTools} from "./reception";
import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  LogOut,
  UserRound,
  ChartColumn,
  Stethoscope,
} from "lucide-react";
import {
  api,
  useLive,
  useT,
  Field,
  Submit,
  Notice,
  Loading,
  update,
  statusLabel,
} from "./shared";
import { Patient } from "./patient";

export function Staff({ docs, day }) {
  const t = useT(),
    [session, setSession] = useState(null),
    [error, err] = useState(""),
    [busy, setBusy] = useState(false);
  async function login(e) {
    e.preventDefault();
    setBusy(true);
    err("");
    try {
      setSession(
        await api("/login", {
          method: "POST",
          body: Object.fromEntries(new FormData(e.currentTarget)),
        }),
      );
    } catch (e) {
      err(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (session)
    return <Dashboard day={day} {...{ docs, session }} logout={() => setSession(null)} />;
  return (
    <section className="panel narrow">
      <div className="eyebrow">
        <ShieldCheck size={18} />
        QueueLess
      </div>
      <h1>{t("Staff portal", "ஊழியர் தளம்")}</h1>
      <p>
        {t(
          "Sign in to manage outpatient consultations.",
          "வெளிநோயாளர் ஆலோசனைகளை நிர்வகிக்க உள்நுழைக.",
        )}
      </p>
      <form onSubmit={login}>
        <Field label={t("Username", "பயனர் பெயர்")}>
          <input name="username" autoComplete="username" required />
        </Field>
        <Field label={t("Password", "கடவுச்சொல்")}>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Notice>{error}</Notice>
        <Submit busy={busy}>{t("Sign in", "உள்நுழைக")}</Submit>
      </form>
    </section>
  );
}
function Dashboard({ docs, session, logout, day }) {
  const t = useT(),
    { jwt, role } = session,
    [id, setId] = useState(session.doctor || docs[0]?.id || ""),
    [tab, setTab] = useState("queue"),
    [error, err] = useState(""),
    [busy, setBusy] = useState(false),
    [flag, setFlag] = useState(0);
  useEffect(() => {
    if (!id && docs[0]) setId(docs[0].id);
  }, [docs, id]);
  const [rows, loadError] = useLive(
    () =>
      id ? api("/staff/queues?doctor=" + id, { jwt }) : Promise.resolve([]),
    [id, jwt],
  );
  const isDesk = role !== "doctor",
    isCare = role !== "reception";
  const tabs = [
    ["queue", t("Queue", "வரிசை")],
    ...(isDesk ? [["walk", t("Walk-in", "நேரடி வருகை")]] : []),
    ...(role === "admin"
      ? [
          ["doctors", t("Doctors", "மருத்துவர்கள்")],
          ["analytics", t("Analytics", "புள்ளிவிவரம்")],
        ]
      : []),
  ];
  async function act(path, body, method = "PATCH") {
    setBusy(true);
    err("");
    try {
      await api("/staff/" + path, { method, body, jwt });
      setFlag(0);
      update();
    } catch (e) {
      err(e.message);
    } finally {
      setBusy(false);
    }
  }
  const current = rows?.find((r) => r.status !== "Waiting");
  return (
    <section className="panel">
      <div className="sectionHead">
        <div>
          <div className="eyebrow">
            <ShieldCheck size={17} />
            {role}
          </div>
          <h1>{t("Staff workspace", "ஊழியர் பணியிடம்")}</h1>
        </div>
        <button className="btn outline" onClick={logout}>
          <LogOut size={16} />
          {t("Sign out", "வெளியேறு")}
        </button>
      </div>
      <div className="tabs">
        {tabs.map(([k, v]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              setTab(k);
              err("");
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <Notice>{error || loadError}</Notice>
      {tab === "walk" ? (
        <Patient
          mode="walk"
          id={id}
          docs={docs}
          jwt={jwt}
          onDone={() => setTab("queue")}
        />
      ) : tab === "doctors" ? (
        <Doctors {...{ docs, jwt }} />
      ) : tab === "analytics" ? (
        <Analytics jwt={jwt} />
      ) : (
        <>
          <Field label={t("Doctor’s queue", "மருத்துவரின் வரிசை")}>
            <select
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setFlag(0);
              }}
            >
              {docs
                .filter((d) => role !== "doctor" || d.id === session.doctor)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.department}
                  </option>
                ))}
            </select>
          </Field>
          {id && <ReceptionTools key={id} {...{id,jwt,isDesk,day}}/>}
          <div className="currentBox">
            <div className="eyebrow">
              <Stethoscope size={16} />
              {t("CURRENT PATIENT", "தற்போதைய நோயாளி")}
            </div>
            <h3>
              {current
                ? current.code + " · " + current.name
                : t("No current patient", "தற்போது நோயாளி இல்லை")}
            </h3>
            <div className="actions">
              {isCare && !current && (
                <button
                  className="btn primary"
                  disabled={busy || !rows?.length}
                  onClick={() => act("doctors/" + id + "/call", {}, "POST")}
                >
                  {t("Call next", "அடுத்தவரை அழைக்க")}
                </button>
              )}
              {isCare && current?.status === "Called" && (
                <>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() =>
                      act("tokens/" + current.id, { action: "start" })
                    }
                  >
                    {t("Start consultation", "ஆலோசனையைத் தொடங்கு")}
                  </button>
                  <button
                    className="btn outline"
                    disabled={busy}
                    onClick={() =>
                      act("tokens/" + current.id, { action: "skip" })
                    }
                  >
                    {t("Skip / No-show", "வரவில்லை")}
                  </button>
                </>
              )}
              {isCare && current?.status === "In consultation" && (
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    act("tokens/" + current.id, { action: "complete" })
                  }
                >
                  {t("Mark complete", "முடிக்கவும்")}
                </button>
              )}
            </div>
          </div>
          {!rows ? (
            <Loading />
          ) : !rows.length ? (
            <p>{t("This queue is empty.", "வரிசை காலியாக உள்ளது.")}</p>
          ) : (
            rows.map((r) => (
              <div className="queueRow" key={r.id}>
                <div>
                  <strong>
                    {r.code} · {r.name}
                  </strong>
                  <p>
                    {statusLabel(t, r.status)} · {r.age} · {r.reason}{" "}
                    {r.arrived && " · Arrived"} {r.slot && " · " + r.slot}
                  </p>
                  {!!r.priority && (
                    <span className="statusTag emergency">
                      {t("Emergency", "அவசரம்")}
                    </span>
                  )}
                </div>
                <div className="actions">
                  {isDesk &&
                    r.status === "Waiting" &&
                    ["up", "down"].map((a, i) => (
                      <button
                        disabled={busy}
                        key={a}
                        onClick={() => act("tokens/" + r.id, { action: a })}
                      >
                        {i ? t("Move down", "கீழே") : t("Move up", "மேலே")}
                      </button>
                    ))}
                  {r.status === "Waiting" && !r.priority && (
                    <button disabled={busy} onClick={() => setFlag(r.id)}>
                      {t("Flag emergency", "அவசரம் குறி")}
                    </button>
                  )}
                  {isDesk && r.status !== "In consultation" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            t("Cancel this token?", "டோக்கனை ரத்து செய்யவா?"),
                          )
                        )
                          act("tokens/" + r.id, { action: "cancel" });
                      }}
                    >
                      {t("Cancel", "ரத்து")}
                    </button>
                  )}
                </div>
                {flag === r.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("tokens/" + r.id, {
                        action: "emergency",
                        note: new FormData(e.currentTarget).get("note"),
                      });
                    }}
                  >
                    <Field
                      label={t(
                        "Reason for priority (audit note)",
                        "முன்னுரிமைக்கான காரணம்",
                      )}
                    >
                      <input
                        name="note"
                        minLength="3"
                        maxLength="180"
                        required
                      />
                    </Field>
                    <Submit busy={busy}>
                      {t("Confirm priority", "முன்னுரிமையை உறுதிசெய்")}
                    </Submit>
                  </form>
                )}
              </div>
            ))
          )}
        </>
      )}
    </section>
  );
}
function Doctors({ docs, jwt }) {
  const t = useT(),
    [id, setId] = useState(""),
    [err, setErr] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const d = docs.find((d) => String(d.id) === id) || {};
  async function save(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setBusy(true);
    const form = e.currentTarget;
    try {
      await api("/staff/doctors" + (id ? "/" + id : ""), {
        method: id ? "PATCH" : "POST",
        body: Object.fromEntries(new FormData(form)),
        jwt,
      });
      update();
      setMsg(t("Doctor saved", "சேமிக்கப்பட்டது"));
      if (!id) form.reset();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Field label={t("Manage doctors", "மருத்துவர் நிர்வாகம்")}>
        <select
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            setMsg("");
            setErr("");
          }}
        >
          <option value="">{t("Add doctor", "மருத்துவரைச் சேர்க்க")}</option>
          {docs.map((d) => (
            <option value={d.id} key={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </Field>
      <form key={id} onSubmit={save}>
        <div className="formGrid">
          {[
            ["name", t("Name", "பெயர்")],
            ["department", t("Department", "துறை")],
            ["avg", t("Minutes per consultation", "ஆலோசனை நேரம்")],
            ["daily_limit", t("Daily limit", "தினசரி வரம்பு")],
            ...(!id ? [["prefix", t("Token prefix", "டோக்கன் குறியீடு")]] : []),
          ].map(([name, label]) => (
            <Field key={name} label={label}>
              <input
                name={name}
                type={["avg", "daily_limit"].includes(name) ? "number" : "text"}
                defaultValue={d[name]}
                required
              />
            </Field>
          ))}
          <Field label={t("Availability", "நிலை")}>
            <select name="available" defaultValue={d.available ?? 1}>
              <option value="1">{t("Available", "உள்ளார்")}</option>
              <option value="0">{t("Unavailable", "இல்லை")}</option>
            </select>
          </Field>
        </div>
        <Notice>{err}</Notice>
        <p role="status">{msg}</p>
        <Submit busy={busy}>{t("Save doctor", "சேமி")}</Submit>
      </form>
    </>
  );
}
function Bars({ title, values, labels }) {
  const max = Math.max(1, ...values);
  return (
    <section className="chart">
      <h3>{title}</h3>
      {values.map((v, i) => (
        <div className="barRow" key={labels[i]}>
          <span>{labels[i]}</span>
          <div>
            <i style={{ width: (100 * v) / max + "%" }} />
          </div>
          <b>{v}</b>
        </div>
      ))}
    </section>
  );
}
function Analytics({ jwt }) {
  const t = useT(),
    [data, error] = useLive(() => api("/staff/analytics", { jwt }), [jwt]);
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Loading />;
  const { week, hours } = data,
    active = hours.map((n, i) => ({ n, i })).filter((x) => x.n);
  return (
    <>
      <h2>{t("Last 7 days", "கடந்த 7 நாட்கள்")}</h2>
      <div className="directory">
        <Bars
          title={t("Patients served per day", "தினசரி நோயாளிகள்")}
          values={week.map((x) => x.served)}
          labels={week.map((x) => x.day.slice(5))}
        />
        <Bars
          title={t(
            "Average wait (minutes)",
            "சராசரி காத்திருப்பு (நிமிடங்கள்)",
          )}
          values={week.map((x) => x.wait)}
          labels={week.map((x) => x.day.slice(5))}
        />
        <Bars
          title={t("Arrivals by hour", "மணிநேர வருகைகள்")}
          values={active.map((x) => x.n)}
          labels={active.map((x) => String(x.i).padStart(2, "0") + ":00")}
        />
      </div>
    </>
  );
}
