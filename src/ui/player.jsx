import { PLAYERS, RATING_MAP, RESULTS } from "../lib/config.js";
import { board, streaks, points, label, isGenius } from "../lib/score.js";
import { fmtShort, fmtLong, todayISO } from "../lib/dates.js";
import { Sheet, Word, Result } from "./parts.jsx";

const ALL = "Everyone";

/* Modeled on Wordle's own Statistics pop-up */
export function PlayerCard({ name, entries, over }) {
  const all = name === ALL, rows = board(entries);
  const r = all ? rows.reduce((t, x) => {
    RESULTS.forEach(k => { t.dist[k] += x.dist[k]; });
    t.points += x.points; t.games += x.games; t.total += x.total; t.genius += x.genius;
    if (x.lastGenius && x.lastGenius > (t.lastGenius || "")) t.lastGenius = x.lastGenius;
    return t;
  }, { points: 0, games: 0, total: 0, genius: 0, lastGenius: null, dist: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, "-": 0, DNP: 0 } }) : rows.find(x => x.name === name);
  const played = r.games - r.dist.DNP, solved = played - r.dist["-"];
  const st = streaks(entries, name);
  const group = f => entries.map(e => PLAYERS.filter(p => f(e.guesses[p])).length); // how many of the seven, for each day
  const last = all ? null : [...entries].reverse().find(e => e.guesses[name] != null)?.guesses[name];
  const max = Math.max(1, ...RESULTS.map(k => r.dist[k]));
  const four = [
    [all ? entries.filter(e => e.done).length : played, all ? "Days played" : "Played"],
    [played ? Math.round(solved / played * 100) : 0, "Win %"],
    ...(all ? [
      [group(g => typeof g === "number").filter(n => n === PLAYERS.length).length, "Days\nall 7 solved"],
      [Math.max(0, ...group(isGenius)), "Most Geniuses\nin a day"]
    ] : [
      [st.current, over ? "Streak at the end" : "Current streak"],
      [st.best.days, "Max streak"]
    ])
  ];
  const facts = [["Average", r.games ? (r.total / r.games).toFixed(2) : "–"], ["Points", r.points.toLocaleString("en-US")], ["Genius", r.genius], ["Last Genius", !r.lastGenius ? "None yet" : r.lastGenius === todayISO() ? "Today" : fmtShort(r.lastGenius)]];
  return (
    <section>
      <div className={"four num" + (four.some(f => String(f[0]).length > 3) ? " big" : "")}>{four.map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      <div className="block" style={{ paddingTop: 22 }}>
        <h2>Guess distribution</h2>
        <ul className="dist num">{RESULTS.map(k => (
          <li key={k}><span>{label(k)}</span><i className={last === k ? "on" : ""} style={{ width: (r.dist[k] / max * 100) + "%" }}>{r.dist[k]}</i></li>
        ))}</ul>
        <div className="facts num">{facts.map(([l, v]) => <div key={l}><span>{l}</span><b>{v}</b></div>)}</div>
      </div>
    </section>
  );
}

export function PlayerSheet({ name, title, entries, over, onClose }) {
  return <Sheet onClose={onClose} label={name}><h1 className="slab title">{name}</h1><p className="sub" style={{ margin: "-8px 0 16px", fontWeight: 600 }}>{title}</p><PlayerCard name={name} entries={entries} over={over} /></Sheet>;
}

export function DaySheet({ e, me, onClose }) {
  return (
    <Sheet onClose={onClose} label={fmtLong(e.date)}>
      <h2 style={{ textAlign: "center" }}>{fmtLong(e.date)}</h2>
      <p className="sub" style={{ textAlign: "center", fontWeight: 600 }}>{e.picker} picked</p>
      <div className="reveal">
        <div className="flip"><small>1st word</small>{e.firstWord ? <Word word={e.firstWord} answer={e.answer} /> : <span className="sub">Not in yet</span>}</div>
        <div className="flip"><small>Answer</small>{e.answer ? <Word word={e.answer} answer={true} flip={5} /> : <span className="sub">Not in yet</span>}</div>
      </div>
      <h2 style={{ marginBottom: 10 }}>{e.done ? "Group average " + e.avg.toFixed(2) : "Still in progress"}</h2>
      <ul className="who num">{PLAYERS.map(p => {
        const g = e.guesses[p];
        return <li key={p} style={p === me ? { background: "var(--me)" } : undefined}><Result g={g} />{p}<span>{g == null ? "Not in yet" : RATING_MAP[g]}</span><b>{g == null ? "" : points(g)}</b></li>;
      })}</ul>
      {e.firstWord && <p className="sub" style={{ borderTop: "1px solid var(--line)", paddingTop: 12, fontSize: 15 }}>1st word points for {e.picker}: <b style={{ color: "var(--ink)" }}>{e.fw.score}</b></p>}
    </Sheet>
  );
}
