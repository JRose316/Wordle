import { board, leaders, status, usesTiebreakers, list } from "../lib/score.js";
import { DAY_ASSIGN } from "../lib/config.js";
import { quarterInfo, todayISO, dayName, fmtLong } from "../lib/dates.js";

export function Empty({ app, period }) {
  const { year, q, all } = period, info = quarterInfo(year, all ? "Q1" : q), today = todayISO();
  const name = all ? String(year) : q + " " + year, picker = DAY_ASSIGN[dayName(info.start)];
  const prior = [...app.entries].reverse().find(e => e.date < info.start);
  let last = null;
  if (prior) {
    const es = app.entries.filter(e => e.year === prior.year && e.quarter === prior.quarter), rows = board(es, usesTiebreakers(prior.year, prior.quarter));
    const top = leaders(rows), next = rows[top.length], over = status(prior.year, prior.quarter, es, app.entries).over;
    last = { q: prior.quarter, year: prior.year, text: `${list(top.map(r => r.name))} ${top.length > 1 ? (over ? "shared" : "are tied in") : over ? "won" : top.length === 1 ? "leads" : ""} ${prior.quarter}`, by: top.length === 1 && next && next.behind ? `by ${next.behind} point${next.behind === 1 ? "" : "s"}` : `with ${top[0].points} points` };
  }
  return (
    <main className="page" style={{ paddingTop: 34, display: "grid", gap: 30, textAlign: "center", justifyItems: "center" }}>
      <div className="word" style={{ "--s": "52px", "--g": "5px" }} aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <span key={i} className="tile open" />)}</div>
      <div style={{ display: "grid", gap: 10 }}>
        <h1 className="slab" style={{ fontSize: 58 }}>{today < info.start ? name + " is next" : name + " is on"}</h1>
        <p style={{ fontSize: 19, fontWeight: 700 }}>{today < info.start ? "It starts " + fmtLong(info.start) + "." : "No scores in yet."}<br />{picker} picks {today <= info.start ? "first" : "on day one"}.</p>
      </div>
      {last && <div style={{ width: "100%", borderTop: "1px solid var(--line)", paddingTop: 26, display: "grid", gap: 14, justifyItems: "center" }}>
        <p style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15 }}>{last.text}<br />{last.by}</p>
        <button className="btn" onClick={() => app.go("review", { year: last.year, q: last.q, all: false })}>See the {last.q} Review</button>
      </div>}
    </main>
  );
}
