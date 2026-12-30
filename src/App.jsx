import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "@fontsource-variable/libre-franklin";
import "@fontsource-variable/rokkitt";
import "./styles.css";
import { loadCopy, fetchSheet, rememberSave, mergeSave } from "./lib/data.js";
import { todayISO, quarterOf, ago } from "./lib/dates.js";
import { Icon } from "./ui/parts.jsx";
import { DaySheet, PlayerSheet } from "./ui/player.jsx";
import { Intro, wantsIntro } from "./ui/intro.jsx";
import Race from "./screens/Race.jsx";
import Stats from "./screens/Stats.jsx";
import Days from "./screens/Days.jsx";
import Review from "./screens/Review.jsx";
import EnterScores from "./screens/EnterScores.jsx";
import Settings from "./screens/Settings.jsx";

const isAdmin = new URLSearchParams(window.location.search).get("mode") === "manage";
const TABS = [["race", "Race"], ["stats", "Stats"], ["days", "Days"], ["review", "Review"]];
const STALE = 5 * 60 * 1000;
// Preview only: ?bar=1 to 5 shows a glass version of the bottom bar
const BAR = new URLSearchParams(location.search).has("bar");
const current = () => ({ year: +todayISO().slice(0, 4), q: quarterOf(todayISO()) });

function useSettings() {
  const [settings, set] = useState(() => { let s = {}; try { s = JSON.parse(localStorage.getItem("whordle-settings")) || {}; } catch { /* first visit */ } return { me: null, theme: "auto", contrast: false, ...s }; });
  useEffect(() => {
    try { localStorage.setItem("whordle-settings", JSON.stringify(settings)); } catch { /* private window */ }
    const mq = matchMedia("(prefers-color-scheme: dark)"), root = document.documentElement;
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "auto" && mq.matches), bg = dark ? "#121213" : "#ffffff";
      root.dataset.theme = dark ? "dark" : "light"; root.style.background = bg;
      if (settings.contrast) root.dataset.contrast = "high"; else delete root.dataset.contrast;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
    };
    apply(); mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings]);
  return [settings, p => set(s => ({ ...s, ...p }))];
}

export default function App() {
  const [data, setData] = useState(loadCopy);
  const [busy, setBusy] = useState(true), [failed, setFailed] = useState(false), [settled, setSettled] = useState(false);
  const [settings, change] = useSettings();
  const [tab, setTab] = useState("race"), [sel, setSel] = useState(settings.me), [sheet, setSheet] = useState(null);
  const [days, setDays] = useState({ filter: "All", find: "", month: null });
  const [period, setPeriod] = useState(() => ({ ...current(), all: false })), seen = useRef({}), now = useRef(current());
  const [intro, setIntro] = useState(wantsIntro);
  const [bar, setBar] = useState(+new URLSearchParams(location.search).get("bar") || 0);
  useLayoutEffect(() => { document.documentElement.dataset.bar = bar; }, [bar]);
  const card = useRef(0), scroll = useRef({}), running = useRef(false), fresh = useRef(0);

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true; setBusy(true);
    try { const d = await fetchSheet(); fresh.current = d.at; setData(d); setFailed(false); }
    catch { setFailed(true); }
    running.current = false; setBusy(false); setSettled(true);
  }, []);
  useEffect(() => {
    refresh();
    const back = () => {
      if (document.hidden) return;
      if (Date.now() - fresh.current > STALE) refresh();
      // Left open while a new quarter or year began: move on with it, unless you were looking at another one
      const was = now.current, is = current();
      if (was.year !== is.year || was.q !== is.q) { now.current = is; setPeriod(p => (p.year === was.year && p.q === was.q ? { ...p, ...is } : p)); }
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [refresh]);

  // Each tab remembers how far down you were
  const go = (t, p) => { scroll.current[tab] = window.scrollY; if (p) { setPeriod(p); card.current = 0; scroll.current[t] = 0; } if (t === tab) window.scrollTo(0, 0); setTab(t); };
  useLayoutEffect(() => { window.scrollTo(0, scroll.current[tab] || 0); }, [tab]);

  const onSave = save => {
    rememberSave(save);
    setData(d => { const map = new Map((d?.entries || []).map(e => [e.date, e])); map.set(save.date, mergeSave(map.get(save.date), save)); return { at: d?.at || Date.now(), entries: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)) }; });
  };

  const entries = data?.entries || [], thisYear = +todayISO().slice(0, 4), close = () => setSheet(null);
  // Next year joins the list in December, blank until its first scores
  const years = [...new Set([...entries.map(e => e.year), thisYear, ...(todayISO().slice(5, 7) === "12" ? [thisYear + 1] : [])])].sort();
  // Each year reopens on the quarter you last had there, or else its latest one with scores, or Q1
  const pickYear = year => {
    const has = [...new Set(entries.filter(e => e.year === year).map(e => e.quarter))].sort(), is = current();
    seen.current[period.year] = period.q;
    setPeriod({ ...period, year, q: seen.current[year] || has[has.length - 1] || (year === is.year ? is.q : "Q1") });
  };
  const app = {
    entries, period, setPeriod, pickYear, years, me: settings.me, sel, setSel, busy, refresh, go, card, days, setDays,
    openDay: date => setSheet({ day: date }), openPlayer: (name, es, over) => setSheet({ name, es, over }), openSettings: () => setSheet({ settings: true }),
    note: failed && data && <div className="note" role="alert"><p>Couldn’t get the latest scores. These are from {ago(data.at)}.</p><button className="btn" onClick={refresh} disabled={busy}>{busy ? "Trying..." : "Try again"}</button></div>
  };
  const Screen = { race: Race, stats: Stats, days: Days, review: Review }[tab];
  const day = sheet?.day && entries.find(e => e.date === sheet.day);
  return (
    <div className={"app" + (isAdmin ? " admin" : "") + (tab === "enter" ? " entering" : "")}>
      <div className="lid" />
      {intro && <Intro ready={!!data} onDone={() => setIntro(false)} />}
      {tab === "enter"
        ? settled ? <>{app.note}<EnterScores entries={entries} onSave={onSave} /></> : <div className="msg"><h2>Loading scores…</h2></div>
        : data ? <Screen app={app} />
          : failed && !busy ? <div className="msg" role="alert"><h1 className="slab title">WHORDLE</h1><p style={{ fontSize: 18, fontWeight: 700 }}>The scores didn’t load. Check your connection and try again.</p><button className="btn" onClick={refresh}>Try again</button></div>
            : <div className="msg"><h1 className="slab title">WHORDLE</h1><p className="sub">Loading scores…</p></div>}
      {BAR && <div className="trybar">{[0, 1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={bar === n} onClick={() => setBar(n)}>{n || "Now"}</button>)}</div>}
      <nav style={{ "--at": tab === "enter" ? 2 : TABS.findIndex(t => t[0] === tab) + (isAdmin && TABS.findIndex(t => t[0] === tab) > 1 ? 1 : 0), "--at4": TABS.findIndex(t => t[0] === tab), "--n": isAdmin ? 5 : 4 }} data-enter={tab === "enter" || undefined}><div><i className="lens" />{TABS.map(([k, l], i) => <Fragment key={k}>
        {isAdmin && i === 2 && <button className="plus" aria-label="Enter Scores" aria-current={tab === "enter" ? "page" : undefined} onClick={() => go("enter")}><span><Icon name="plus" /></span></button>}
        <button aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}><Icon name={k} />{l}</button>
      </Fragment>)}</div></nav>
      {day && <DaySheet key={sheet.day} e={day} me={settings.me} onClose={close} />}
      {sheet?.name && <PlayerSheet name={sheet.name} title={`${period.q} ${period.year}`} entries={sheet.es} over={sheet.over} onClose={close} />}
      {sheet?.settings && <Settings settings={settings} change={p => { change(p); if ("me" in p) setSel(p.me); }} onClose={close} />}
    </div>
  );
}
