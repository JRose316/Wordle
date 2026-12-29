import { useLayoutEffect, useRef } from "react";
import { PLAYERS, QUARTERS } from "../lib/config.js";
import { board, leaders, status, streaks, rivalry, usesTiebreakers, firstWords, bestWords, easiest, hardest, list, label } from "../lib/score.js";
import { fmtShort, fmtLong, monthShort, iso, dayName, parts } from "../lib/dates.js";
import { Header, Rank, Word, Result, Results, Names } from "../ui/parts.jsx";
import { Empty } from "../ui/empty.jsx";

const s_ = (n, w) => n.toLocaleString("en-US") + " " + w + (n === 1 ? "" : "s");
// Big type sized to fill the card: the longest line sets the width, the card height sets the ceiling.
const fit = (lines, em, tall) => ({ "--f": `min(${tall}cqh, calc(100cqw / ${(Math.max(...lines.map(l => String(l).length)) * em).toFixed(2)}))` });
const Lines = ({ of }) => of.map((l, i) => <span key={i} style={{ display: "block", whiteSpace: "nowrap" }}>{l}</span>);

function Front({ rows, st, es, name, all }) {
  const top = leaders(rows), next = rows[top.length], third = rows[top.length + 1], last = es[es.length - 1];
  const gap = next ? next.behind : 0, [a, b] = top.map(r => r.name);
  let head, text;
  if (all) {
    head = top.length > 1 ? [a, "and " + b, "are level"] : [a, "has the", "most points"];
    text = `${s_(top[0].points, "point")}${gap ? `, ${gap} more than ${next.name}` : ""}. Each quarter is still its own competition.`;
  } else if (top.length > 2) { head = [top.length + " players", st.over ? "share" : "level at", st.over ? "the win" : top[0].points]; text = list(top.map(r => r.name)) + " all have " + s_(top[0].points, "point") + "."; }
  else if (top.length === 2) { head = [a, "and " + b, st.over ? "share it" : "are tied"]; text = `${s_(top[0].points, "point")} each. ${next.name} is next, ${gap} back.`; }
  else {
    head = gap ? [a, st.over ? "wins" : "leads", "by " + gap] : [a, st.over ? "wins on" : "leads on", "tiebreak"];
    const left = st.length - last.dayNum + (last.done ? 0 : 1);
    text = st.over ? `${next.name} finished second${third.rank === next.rank ? `, level with ${third.name}` : `. ${third.name} was third, ${third.behind} back`}.`
      : `${next.name} needs ${gap + 1} more points than ${a} in the last ${left === 1 ? "day" : left + " days"}. ${third.rank === next.rank ? third.name + " is level with " + next.name : third.name + " is third, " + third.behind + " back"}.`;
  }
  return (
    <article className="k-white paper"><div className="slab flag">The Whordle Record</div>
      <div className="rule"><span>{fmtLong(last.date)}, {last.year}</span><span>{name}</span></div>
      <h1 className="slab" style={fit(head, .5, 11.5)}><Lines of={head} /></h1><p className="say">{text}</p>
      <ol className="stand num end" style={{ "--n": all ? "46px" : "34px" }}>{rows.map(r => <li key={r.name}><Rank n={r.rank} plain={!r.games} />{r.name}<span /><b>{r.points.toLocaleString("en-US")}</b></li>)}</ol>
    </article>);
}

function Standings({ rows, st, all, year }) {
  return (
    <article className="k-black"><h2>{all ? "Total points for " + year : st.over ? "Final standings" : "Standings so far"}</h2>
      <ol className="stand tall num" style={{ "--n": all ? "54px" : "38px" }}>{rows.map((r, i) => <li key={r.name}><Rank n={r.rank} plain={!r.games} />{r.name}<small>{!i ? "" : r.points === rows[i - 1].points ? "Even" : rows[i - 1].points - r.points + " back"}</small><b>{r.points.toLocaleString("en-US")}</b></li>)}</ol>
      <p style={{ fontSize: 14, fontWeight: 600, opacity: .75, paddingTop: 10 }}>Each gap is to the place above</p>
    </article>);
}

function Genius({ rows }) {
  const by = [...rows].sort((a, b) => b.genius - a.genius), most = by[0].genius, top = by.filter(r => r.genius === most);
  const wide = Math.min(480, window.innerWidth) - 222, tall = window.innerHeight > 800 ? 54 : 40;
  let t = 17; while (t > 3 && Math.ceil(most / Math.floor(wide / (t + 2))) * (t + 2) > tall) t--;
  return (
    <article className="k-light"><h2>Most Geniuses</h2><div className="huge num" style={fit([most], .62, 19)}>{most}</div><p className="say">{list(top.map(r => r.name))} solved in three or fewer</p>
      <div className="grow" style={{ "--t": t + "px" }}>{by.map(r => <div key={r.name} className="gen num"><span>{r.name}</span><span>{Array.from({ length: r.genius }, (_, i) => <i key={i} />)}</span><b>{r.genius}</b></div>)}</div>
    </article>);
}

function Streak({ es, st, all, year }) {
  const each = PLAYERS.map(p => ({ p, ...streaks(es, p) })), most = Math.max(...each.map(x => x.best.days)), top = each.filter(x => x.best.days === most), w = top[0], b = w.best;
  const live = !st.over && w.current === most, by = new Map(es.map(e => [e.date, e])), on = d => d >= b.start && d <= b.end && typeof by.get(d)?.guesses[w.p] === "number";
  let grid;
  if (all) grid = <div className="strip end num">{QUARTERS.flatMap((_, q) => [1, 2, 3].map(k => q * 3 + k)).map(m => [<span key={m}>{monthShort(m)}</span>, ...Array.from({ length: 31 }, (_, d) => { const x = iso(year, m, d + 1), real = d < new Date(year, m, 0).getDate(); return real ? <em key={x} className={on(x) ? "on" : ""} /> : <span key={x} />; })])}</div>;
  else {
    const lead = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].indexOf(dayName(st.start)), dates = [...Array(lead).fill(null)];
    st.months.forEach(m => { for (let d = 1; d <= new Date(year, m, 0).getDate(); d++) dates.push(iso(year, m, d)); });
    while (dates.length % 7) dates.push(null);
    grid = <div className="weeks end num"><span />{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i}>{d}</span>)}
      {Array.from({ length: dates.length / 7 }, (_, r) => { const wk = dates.slice(r * 7, r * 7 + 7), first = wk.find(d => d && parts(d)[2] === 1); return [<span key={"m" + r}>{first ? monthShort(parts(first)[1]) : ""}</span>, ...wk.map((d, i) => { if (!d) return <span key={r + "-" + i} />; const g = by.get(d)?.guesses[w.p]; return <em key={d} className={on(d) ? "on" : ""}>{g == null ? "" : g === "DNP" ? "–" : label(g)}</em>; })]; })}</div>;
  }
  const big = s_(b.days, "day");
  return (
    <article className="k-green"><h2>Longest streak</h2><div className="huge num" style={fit([big], .56, 15)}>{big}</div>
      <p className="say">{top.length > 1 ? (top.length > 3 ? top.length + " players" : list(top.map(x => x.p))) + " did it. " + w.p + "’s ran " : w.p + ", "}{b.start && fmtShort(b.start) + " to " + fmtShort(b.end)}{live ? ", and still going" : ""}</p>{grid}
    </article>);
}

function First({ es }) {
  const e = bestWords(es)[0], picks = firstWords(es), top = picks.filter(r => r.rank === 1);
  if (!e) return null;
  return (
    <article className="k-yellow"><h2>Best 1st word</h2>
      <div className="hero" style={{ marginTop: 14 }}><Word word={e.firstWord} answer={e.answer} /><small>{e.picker}, {fmtShort(e.date)}, worth {s_(e.fw.score, "point")}</small><div className="pairs" style={{ "--s": "min(34px, 6cqh, 9.2cqw)", "--g": "3px", marginTop: 6 }}><small>The answer was</small><Word word={e.answer} answer={true} /></div></div>
      <div style={{ marginTop: "auto", paddingTop: 16 }}><h2>Best {top.length > 1 ? "pickers" : "picker"}</h2><div className="huge" style={{ ...fit([list(top.map(r => r.name))], .6, 12.5), marginTop: 6 }}>{list(top.map(r => r.name))}</div></div>
      <ol className="stand num" style={{ marginTop: 14 }}>{picks.map(r => <li key={r.name}><Rank n={r.rank} />{r.name}<small>{r.greens} green, {r.yellows} yellow</small><b>{r.score}</b></li>)}</ol>
    </article>);
}

function Words({ es, me }) {
  const a = easiest(es)[0], b = hardest(es)[0];
  if (!a) return null;
  return (
    <article className="k-white"><div className="grow" style={{ marginTop: 0, justifyContent: "space-between" }}>{[["Easiest word", a], ["Hardest word", b]].map(([t, e]) => (
      <div key={t} className="hero airy" style={{ "--cap": "9cqh" }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}><div><h2>{t}</h2><small>{fmtShort(e.date)}, {e.picker} picked</small></div><div className="avgs num"><b>{e.avg.toFixed(2)}</b><span>average guesses</span></div></div>
        <Word word={e.answer} answer={true} />
        <div className="pairs" style={{ "--s": "min(30px, 4.6cqh)", "--g": "3px" }}><small>1st word</small><Word word={e.firstWord} answer={e.answer} /></div>
        <div className="onwhite" style={{ "--s": "min(34px, 5.8cqh)", display: "grid", gap: 5, margin: "2px -8px 0" }}><Results e={e} /><Names me={me} /></div></div>))}</div>
    </article>);
}

function Rivals({ rows, es }) {
  const r = rivalry(rows, es), sum = Math.max(1, r.aWins + r.bWins), a = r.a.name, b = r.b.name;
  const lastDays = es.filter(e => e.guesses[a] != null && e.guesses[b] != null).slice(-6), n = lastDays.length, big = r.gap ? s_(r.gap, "point") : "Even";
  return (
    <article className="k-gray rival"><h2>Closest rivalry</h2><div className="huge num" style={fit([big], .57, 15)}>{big}</div><p className="say">{r.gap ? `is all that separates ${a} and ${b}` : `${a} and ${b} have the same score`}</p>
      <div className="grow num"><div className="beat"><p style={{ fontSize: 17, fontWeight: 700, marginBottom: 14 }}>Days each beat the other</p><div className="duel"><div><b>{r.aWins}</b>{a}</div><div><b>{r.bWins}</b>{b}</div></div>
        <div className="duo" style={{ marginTop: 16 }} aria-hidden="true"><i style={{ width: r.aWins / sum * 100 + "%", background: "#fff" }} /><i style={{ flex: 1, background: "#ffffff66" }} /></div><p style={{ fontSize: 15, fontWeight: 600, marginTop: 8 }}>Same result on {s_(r.even, "day")}</p></div>
        {n > 0 && <div><p style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>Their last {n === 1 ? "day" : n + " days"}</p><div style={{ display: "grid", gridTemplateColumns: `72px repeat(${n}, 1fr)`, gap: "6px 0", alignItems: "center", justifyItems: "center", fontSize: 15, fontWeight: 700, "--s": "clamp(26px, 8.4cqw, 32px)" }}>
          {[a, b].map(p => [<span key={p} style={{ justifySelf: "start" }}>{p}</span>, ...lastDays.map(e => <Result key={p + e.date} g={e.guesses[p]} />)])}
          <span />{lastDays.map(e => <span key={e.date} className="when">{+e.date.slice(5, 7)}/{+e.date.slice(8)}</span>)}</div></div>}</div>
    </article>);
}

function Winners({ entries, year }) {
  const qs = QUARTERS.map(q => { const es = entries.filter(e => e.year === year && e.quarter === q); if (!es.length) return { q }; const rows = board(es, usesTiebreakers(year, q)), top = leaders(rows); return { q, top, next: rows[top.length], over: status(year, q, es).over }; });
  return (
    <article className="k-green wins"><h2>{year}, quarter by quarter</h2><div className="grow">{qs.map(({ q, top, next, over }) => (
      <div key={q} style={{ borderTop: "1px solid #ffffff55", paddingTop: 10 }}><p style={{ fontSize: 17, fontWeight: 700 }}>{q}{top ? over ? (top.length > 1 ? " winners" : " winner") : " so far" : ""}</p>
        <div className="huge" style={{ ...fit([top ? list(top.map(r => r.name)) : "Not yet", "Michelle"], .6, 11.5), margin: "4px 0 2px" }}>{top ? list(top.map(r => r.name)) : "Not yet"}</div>
        {top && <p style={{ fontSize: 16, fontWeight: 600 }}>{s_(top[0].points, "point")}{next?.behind ? `, ${over ? "won" : "ahead"} by ${next.behind}` : ""}</p>}</div>))}</div>
    </article>);
}

export default function Review({ app }) {
  const { period, me, entries } = app, { year, q, all } = period, reel = useRef(null);
  const es = entries.filter(e => e.year === year && (all || e.quarter === q)), st = status(year, all ? "Q4" : q, es.filter(e => e.quarter === (all ? "Q4" : q)));
  // Leaving and coming back keeps you on the same card
  useLayoutEffect(() => { const el = reel.current; if (el) { const c = el.children[app.card.current]; if (c) el.scrollLeft = c.offsetLeft - 16; } }, [year, q, all, !es.length]);
  const p = { rows: es.length ? board(es, !all && usesTiebreakers(year, q)) : [], st, es, all, year, me, entries, name: all ? String(year) : q };
  return (
    <>
      <Header app={app} allowAll />
      {app.note}
      {!es.length ? <Empty app={app} period={period} /> : (
        <main className="reel" ref={reel} style={{ position: "relative" }} tabIndex={0} aria-label="Review cards" onScroll={ev => { const el = ev.currentTarget, w = el.children[0].offsetWidth + 10; app.card.current = Math.round(el.scrollLeft / w); }}>
          <Front {...p} /><Standings {...p} /><Genius {...p} /><Streak {...p} /><First {...p} /><Words {...p} /><Rivals {...p} />{all && <Winners {...p} />}
        </main>)}
    </>
  );
}
