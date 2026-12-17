import {Directory} from "./directory";
import "./features.css";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Stethoscope,
  Ticket,
  ScanLine,
  CalendarDays,
  ShieldCheck,
  Languages,
  Radio,
  Users,
  Clock3,
  Search,
  ChevronDown,
  HeartPulse,
  Menu,
  X,
  CirclePlus,
  CalendarCheck2,
  LayoutGrid,
} from "lucide-react";
import {
  Locale,
  useT,
  origin,
  api,
  useLive,
  update,
  Notice,
  Loading,
  departments,
} from "./shared";
import { Patient, Tracker, BookingStatus } from "./patient";
import { Staff } from "./staff";
import "./style.css";

function Brand() {
  return (
    <a href="#home" className="brand" aria-label="QueueLess home">
      <span className="brandMark">
        <Activity strokeWidth={3} />
      </span>
      Queue<span>Less</span>
    </a>
  );
}
function Header({ route, tamil, setTamil }) {
  const t = useT(),
    [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [route]);
  const links = [
    ["home", t("Overview", "முகப்பு")],
    ["book", t("Appointments", "முன்பதிவு")],
    ["track", t("Track token", "டோக்கன் நிலை")],
  ];
  return (
    <header>
      <div className="wrap top">
        <Brand />
        <nav className={menu ? "visible" : ""} aria-label="Main">
          {links.map(([url, label]) => (
            <a
              className={route === url ? "current" : ""}
              key={url}
              href={"#" + url}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="tools">
          <button className="language" onClick={() => setTamil(!tamil)}>
            <Languages size={18} />
            {t("தமிழ்", "English")}
          </button>
          <a className="stafflink" href="#staff">
            <ShieldCheck size={17} />
            {t("Staff portal", "ஊழியர் தளம்")}
          </a>
          <button
            className="mobilemenu"
            aria-label={t("Menu", "பட்டி")}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
function Home({ data, error, connected }) {
  const t = useT(),
    [search, setSearch] = useState(""),
    [dept, setDept] = useState("");
  const docs = data?.doctors || [],
    filtered = docs.filter(
      (d) =>
        (!dept || dept === d.department) &&
        (d.name + " " + d.department + " " + (departments[d.department] || ""))
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
  const choices = [...new Set(docs.map((d) => d.department))];
  return (
    <>
      <section className="hero">
        <div className="heroText">
          <div className="eyebrow">
            <span className="rule" />
            {t("OUTPATIENT CARE", "வெளிநோயாளர் சேவை")}
          </div>
          <h1>
            {t("Your turn,", "உங்கள் முறை,")}
            <br />
            <em>{t("without the wait.", "காத்திருப்பு குறையும்.")}</em>
          </h1>
          <p>
            {t(
              "Join a doctor’s queue online and follow your token in real time. Plan your visit with a clearer idea of when you’ll be seen.",
              "மருத்துவரின் வரிசையில் இணையுங்கள். உங்கள் டோக்கன் நிலையையும் காத்திருக்கும் நேரத்தையும் உடனுக்குடன் அறியுங்கள்.",
            )}
          </p>
          <div className="actions">
            <a href="#join" className="btn primary">
              <Ticket size={19} />
              {t("Join Queue", "வரிசையில் சேர")}
            </a>
            <a href="#track" className="btn outline">
              <ScanLine size={19} />
              {t("Track My Token", "என் டோக்கன் நிலை")}
            </a>
          </div>
        </div>
        <div className="heroArt">
          <div className="artHalo" />
          <img src={import.meta.env.BASE_URL + "clinic.svg"} alt="" />
          <span className="artLabel">
            <HeartPulse size={16} />
            {t("Outpatient department", "வெளிநோயாளர் பிரிவு")}
          </span>
        </div>
      </section>
      <Directory/>
      <div className="sectionHead">
        <div>
          <div className="eyebrow">
            <span className="rule" />
            {t("LIVE DIRECTORY", "நேரடி பட்டியல்")}
          </div>
          <h2>{t(data?.clinic?.name || "Participating clinic", "மருத்துவரைத் தேடுக")}</h2>
        </div>
        <span className={"live " + (connected ? "" : "offline")}>
          <i />
          {connected
            ? t("Live updates", "நேரடி புதுப்பிப்புகள்")
            : t("Connecting", "இணைக்கிறது")}
        </span>
      </div>
      <div className="filters">
        <label className="search">
          <Search size={19} />
          <input
            aria-label={t("Search doctors", "மருத்துவரைத் தேடுக")}
            placeholder={t(
              "Search doctor or department",
              "மருத்துவர் அல்லது துறை",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="selectWrap">
          <LayoutGrid size={16} />
          <select
            aria-label={t("Department", "துறை")}
            value={dept}
            onChange={(e) => setDept(e.target.value)}
          >
            <option value="">{t("All departments", "அனைத்து துறைகள்")}</option>
            {choices.map((d) => (
              <option key={d} value={d}>
                {t(d, departments[d] || d)}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
      </div>
      <Notice>{error}</Notice>
      {!data ? (
        <Loading />
      ) : (
        <div className="directory">
          {filtered.map((d) => (
            <article className="doctorCard" key={d.id}>
              <div className="doctorTop">
                <img
                  src={import.meta.env.BASE_URL + "doctor" + [2, 1, 4, 3][(d.id - 1) % 4] + ".svg"}
                  alt=""
                />
                <div>
                  <span className="dept">
                    {t(d.department, departments[d.department] || d.department)}
                  </span>
                  <h3>{d.name}</h3>
                </div>
                <span className={"badge " + (d.open ? "" : "closed")}>
                  <i />
                  {d.open
                    ? t("Available", "உள்ளார்")
                    : t("Closed", "மூடப்பட்டது")}
                </span>
              </div>
              <div className="stats">
                <div>
                  <Users />
                  <span>
                    {t("In queue", "வரிசையில்")}
                    <strong>
                      {d.length}{" "}
                      <small>
                        {t(d.length === 1 ? "patient" : "patients", "பேர்")}
                      </small>
                    </strong>
                  </span>
                </div>
                <div>
                  <Clock3 />
                  <span>
                    {t("Estimated wait", "காத்திருப்பு")}
                    <strong>
                      {d.wait} <small>{t("min", "நிமி")}</small>
                    </strong>
                  </span>
                </div>
              </div>
              <div className="cardActions">
                <a className="textBtn" href={"#book/" + d.id}>
                  <CalendarDays size={16} />
                  {t("Book visit", "முன்பதிவு")}
                </a>
                {d.open && (
                  <a className="joinBtn" href={"#join/" + d.id}>
                    <CirclePlus size={16} />
                    {t("Join queue", "வரிசையில் சேர")}
                  </a>
                )}
              </div>
            </article>
          ))}
          {!filtered.length && (
            <p>
              {t("No doctors match your search.", "மருத்துவர் கிடைக்கவில்லை.")}
            </p>
          )}
        </div>
      )}
    </>
  );
}
function App() {
  const [hash, setHash] = useState(location.hash.slice(1) || "home"),
    [tamil, setTamil] = useState(false),
    [connected, setConnected] = useState(false);
  useEffect(() => {
    const fn = () => {
      setHash(location.hash.slice(1) || "home");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  useEffect(() => {
    document.documentElement.lang = tamil ? "ta" : "en";
  }, [tamil]);
  useEffect(() => {
    const stream = new EventSource(origin + "/api/events");
    stream.addEventListener("ready", () => {
      setConnected(true);
      update();
    });
    stream.onmessage = update;
    stream.onerror = () => setConnected(false);
    return () => stream.close();
  }, []);
  const [data, error] = useLive(() => api("/doctors"), [], 60000),
    [route, id, key] = hash.split("/");
  return (
    <Locale.Provider value={tamil}>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main").focus();
        }}
      >
        {tamil ? "உள்ளடக்கம்" : "Skip to content"}
      </a>
      <Header {...{ route, tamil, setTamil }} />
      <main id="content" tabIndex="-1" className="wrap">
        {route === "home" ? (
          <Home {...{ data, error, connected }} />
        ) : route === "join" || route === "book" ? (
          <Patient
            key={route + id}
            mode={route}
            clinic={data?.clinic} docs={data?.doctors || []}
            day={data?.day}
            id={id}
          />
        ) : route === "booking" ? (
          <BookingStatus id={id} />
        ) : route === "track" ? (
          <Tracker
            key={id || "search"}
            id={id}
            cancelKey={key}
            connected={connected}
          />
        ) : route === "staff" ? (
          <Staff day={data?.day} docs={data?.doctors || []} />
        ) : (
          <a href="#home">QueueLess · Home</a>
        )}
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <span>
            Sri Eshwar College of Engineering · Design Thinking &amp; Innovation
          </span>
        </div>
      </footer>
    </Locale.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
