import { useEffect, useRef, useState } from "react";
import { WEEK, DAY_ASSIGN } from "../lib/config.js";
import { easiest, hardest, blank } from "../lib/score.js";
import { monthName, fmtLong, pad2, quarterInfo } from "../lib/dates.js";
import { Icon, BlankDay, DayCard, Header } from "../ui/parts.jsx";

const TOP = 20;

export default function Days({ app }) {
  const { me, openDay, days: v, setDays: set, period } = app, { year, q, all } = period;
  const [show, setShow] = useState(24), end = useRef(null);
  const ranked = v.filter === "Easiest" || v.filter === "Hardest", find = v.find.trim().toUpperCase();
  // The header's quarter (or whole year) sets which days are here. A search looks through every day there is.
  const inPeriod = app.entries.filter(e => e.year === year && (all || e.quarter === q)), entries = find ? app.entries : inPeriod;
  let es = v.filter === "Easiest" ? easiest(entries).slice(0, TOP) : v.filter === "Hardest" ? hardest(entries).slice(0, TOP) : [...entries].reverse().filter(e => v.filter === "All" || e.picker === v.filter);
  // One month at a time. Easiest and Hardest rank the whole quarter or year.
  const none = !entries.length, first = blank(year, all ? "Q1" : q);
  const months = none ? (all ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : quarterInfo(year, q).months).map(m => year + "-" + pad2(m)) : [...new Set(entries.map(e => e.date.slice(0, 7)))].reverse();
  const month = months.includes(v.month) ? v.month : none ? first.date.slice(0, 7) : months[0];
  const named = m => monthName(+m.slice(5)) + " " + m.slice(0, 4), oneMonth = none || (!ranked && !find);
  if (oneMonth) es = es.filter(e => e.date.startsWith(month));
  if (find) es = es.filter(e => e.firstWord.includes(find) || e.answer.includes(find));
  const groups = [];
  es.forEach((e, i) => {
    const k = ranked ? v.filter + " days" : named(e.date.slice(0, 7));
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) groups.push((g = { k, n: 0, es: [] }));
    g.n++; if (i < show) g.es.push(e);
  });
  if (oneMonth && month && !groups.length) groups.push({ k: named(month), n: 0, es: [] });
  useEffect(() => setShow(s => Math.min(s, 24)), [v.filter, find, year, q, all]);
  useEffect(() => {
    if (show >= es.length || !end.current) return;
    const io = new IntersectionObserver(r => { if (r[0].isIntersecting) setShow(s => s + 24); }, { rootMargin: "1200px" });
    io.observe(end.current);
    return () => io.disconnect();
  }, [show, es.length]);
  const pick = p => { if (find) set({ ...v, find: "" }); app.setPeriod(p); window.scrollTo(0, Math.min(window.scrollY, 50)); };
  return (
    <>
      <Header app={app} allowAll off={!!find} setPeriod={pick} />
      <div className="findbar">
        <label className="find"><Icon name="find" /><input type="search" value={v.find} onChange={e => set({ ...v, find: e.target.value })} placeholder="Search by word" aria-label="Search by word" autoCapitalize="characters" autoCorrect="off" spellCheck="false" enterKeyHint="search" /></label>
        <div className="pickbox"><select className={"box" + (v.filter === "All" ? "" : " set")} aria-label="Which days to show" value={v.filter} onChange={e => set({ ...v, filter: e.target.value })}>
          <option value="All">All days</option><option>Easiest</option><option>Hardest</option>
          <optgroup label="Picked by">{WEEK.map(d => <option key={d}>{DAY_ASSIGN[d]}</option>)}</optgroup>
        </select><Icon name="down" /></div>
      </div>
      {app.note}
      <main className="page">
        {groups.filter(g => g.es.length || oneMonth).map(g => (
          <section key={g.k}><div className="mhead">{oneMonth
            ? <div className="monthpick"><h2>{g.k}</h2><Icon name="down" /><select aria-label="Month" value={month} onChange={e => set({ ...v, month: e.target.value })}>{months.map(m => <option key={m} value={m}>{named(m)}</option>)}</select></div>
            : <h2>{g.k}</h2>}<span>{ranked && !none ? (find ? g.n + " found" : "Top " + g.n) : g.n + (g.n === 1 ? " day" : " days")}</span></div>
            <div className="cards">{g.es.map(e => <DayCard key={e.date} e={e} me={me} avg={ranked} onOpen={openDay} />)}</div>
          </section>))}
        {none ? <><BlankDay date={first.date.startsWith(month) ? first.date : month + "-01"} me={me} /><p className="sub" style={{ fontSize: 16, padding: "14px 0" }}>{first.ahead ? `${all ? "" : q + " "}${year} starts ${fmtLong(first.start)}.` : "No scores yet."}</p></>
          : oneMonth && !es.length && <p className="sub" style={{ fontSize: 17, padding: "10px 0" }}>{v.filter} hasn’t picked a word this month yet.</p>}
        {!oneMonth && !es.length && <div className="msg" style={{ paddingTop: "12vh" }}><h2>No words match “{v.find.trim()}”</h2><button className="btn" onClick={() => set({ ...v, find: "", filter: "All" })}>Show all days</button></div>}
        <div ref={end} style={{ height: 1 }} />
      </main>
    </>
  );
}
