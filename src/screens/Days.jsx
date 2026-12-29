import { useEffect, useRef, useState } from "react";
import { WEEK, DAY_ASSIGN } from "../lib/config.js";
import { easiest, hardest } from "../lib/score.js";
import { monthName, fmtShort } from "../lib/dates.js";
import { Icon, DayCard, Names, Results, Word } from "../ui/parts.jsx";

const TOP = 20;

const Grid = ({ e, ranked, onOpen }) => (
  <button className="gday" onClick={() => onOpen(e.date)}>
    <header><span>{ranked ? fmtShort(e.date) : e.day.slice(0, 3) + " " + e.dom}</span>{ranked && <span className="num">{e.avg.toFixed(2)}</span>}<span className="pair"><Word word={e.firstWord} answer={e.answer} /><Word word={e.answer} answer={true} /></span></header>
    <Results e={e} />
  </button>
);

export default function Days({ app }) {
  const { entries, me, openDay, days: v, setDays: set } = app;
  const [show, setShow] = useState(24), end = useRef(null);
  const ranked = v.filter === "Easiest" || v.filter === "Hardest", find = v.find.trim().toUpperCase();
  let es = v.filter === "Easiest" ? easiest(entries).slice(0, TOP) : v.filter === "Hardest" ? hardest(entries).slice(0, TOP) : [...entries].reverse().filter(e => v.filter === "All" || e.picker === v.filter);
  if (find) es = es.filter(e => e.firstWord.includes(find) || e.answer.includes(find));
  const groups = [];
  es.forEach((e, i) => {
    const k = ranked ? v.filter + " days" : monthName(e.month) + " " + e.year;
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) groups.push((g = { k, n: 0, es: [] }));
    g.n++; if (i < show) g.es.push(e);
  });
  useEffect(() => setShow(s => Math.min(s, 24)), [v.filter, find, v.grid]);
  useEffect(() => {
    if (show >= es.length || !end.current) return;
    const io = new IntersectionObserver(r => { if (r[0].isIntersecting) setShow(s => s + 24); }, { rootMargin: "1200px" });
    io.observe(end.current);
    return () => io.disconnect();
  }, [show, es.length]);
  return (
    <>
      <header className="dayhead"><h1 className="slab title">Days</h1><div style={{ display: "flex" }}>{[["cards", "Cards", false], ["grid", "Grid", true]].map(([i, l, g]) => <button key={i} className="icon" aria-label={l} aria-pressed={v.grid === g} onClick={() => set({ ...v, grid: g })}><span><Icon name={i} /></span></button>)}</div></header>
      <div className="findbar">
        <label className="find"><Icon name="find" /><input type="search" value={v.find} onChange={e => set({ ...v, find: e.target.value })} placeholder="Search by word" aria-label="Search by word" autoCapitalize="characters" autoCorrect="off" spellCheck="false" enterKeyHint="search" /></label>
        <div className="pickbox"><select className={"box" + (v.filter === "All" ? "" : " set")} aria-label="Which days to show" value={v.filter} onChange={e => set({ ...v, filter: e.target.value })}>
          <option value="All">All days</option><option>Easiest</option><option>Hardest</option>
          <optgroup label="Picked by">{WEEK.map(d => <option key={d}>{DAY_ASSIGN[d]}</option>)}</optgroup>
        </select><Icon name="down" /></div>
      </div>
      {app.note}
      <main className="page">
        {v.grid && es.length > 0 && <div className="pin"><Names me={me} head /></div>}
        {groups.filter(g => g.es.length).map(g => (
          <section key={g.k}><div className="mhead"><h2>{g.k}</h2><span>{ranked ? (find ? g.n + " found" : "Top " + g.n) : g.n + (g.n === 1 ? " day" : " days")}</span></div>
            {v.grid ? g.es.map(e => <Grid key={e.date} e={e} ranked={ranked} onOpen={openDay} />) : <div className="cards">{g.es.map(e => <DayCard key={e.date} e={e} me={me} avg={ranked} onOpen={openDay} />)}</div>}
          </section>))}
        {!es.length && <div className="msg" style={{ paddingTop: "12vh" }}><h2>No words match “{v.find.trim()}”</h2><button className="btn" onClick={() => set({ ...v, find: "", filter: "All" })}>Show all days</button></div>}
        <div ref={end} style={{ height: 1 }} />
      </main>
    </>
  );
}
