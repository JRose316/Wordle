import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PLAYERS } from "../lib/config.js";
import { board, leaders, race, status, usesTiebreakers, points, list } from "../lib/score.js";
import { fmtLong, monthShort, daysBetween, iso, quarterInfo, quarterOf, todayISO } from "../lib/dates.js";
import { Icon, DayCard, PeriodTabs, Rank, Chips, Arrow, useWidth } from "../ui/parts.jsx";
import { Empty } from "../ui/empty.jsx";

const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

export function headline(rows, { over, left, name }) {
  const top = leaders(rows), next = rows.filter(r => r.rank === (rows[top.length]?.rank)), gap = next.length ? next[0].behind : 0;
  const tail = left ? ", " + plural(left, "day") + " left" : "";
  const names = a => (a.length > 3 ? a.length + " players" : list(a.map(r => r.name)));
  if (top.length > 1) return { big: "Tied", text: over ? `${names(top)} share the ${name} win with ${top[0].points} points` : `${names(top)} are level on ${plural(top[0].points, "point")}${tail}` };
  if (!gap) return { big: "Tied", text: `${top[0].name} ${over ? "won" : "is ahead"} on the tiebreaker${over ? "" : tail}` };
  const pt = gap === 1 ? "point." : "points.";
  return { big: gap, text: over ? `${pt} ${top[0].name} won ${name} over ${names(next)}` : `${pt} ${top[0].name} leads ${names(next)}${left ? " with " + plural(left, "day") + " left" : ""}` };
}

function Chart({ data, full, info, sel, onPick }) {
  const [ref, W] = useWidth();
  const H = 240, L = 26, R = 66, T = 10, B = 22, last = data[data.length - 1];
  const days = Math.max(7, full[full.length - 1].dayNum);
  const worst = Math.max(10, ...full.flatMap(d => d.behind));
  const step = [5, 10, 20, 25, 50, 100].find(s => worst / s <= 4) || 200, top = Math.max(worst, step * 2);
  const X = d => L + (W - L - R) * (d - 1) / (days - 1), Y = v => T + (H - T - B) * v / top;
  const ends = PLAYERS.map((n, i) => ({ n, i, y: Y(last.behind[i]) })).sort((a, b) => a.y - b.y);
  const low = H - B + 2;
  ends.forEach((e, k) => { e.l = k ? Math.max(e.y, ends[k - 1].l + 15) : e.y; });
  if (ends[6].l > low) for (let k = 6; k >= 0; k--) ends[k].l = Math.min(ends[k].l, k === 6 ? low : ends[k + 1].l - 15);
  const line = i => data.map((d, k) => (k ? "L" : "M") + X(d.dayNum).toFixed(1) + " " + Y(d.behind[i]).toFixed(1)).join("");
  const me = PLAYERS.indexOf(sel), ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
  const months = info.months.map(m => ({ m, d: daysBetween(info.start, iso(+info.start.slice(0, 4), m, 1)) + 1 })).filter(x => x.d <= days - 3 || x.d === 1);
  return (
    <div ref={ref} style={{ minHeight: H }}>{W > 0 && (
      <svg className="plot" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Points behind first place for each player. ${sel} is ${last.behind[me]} behind.`}>
        {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={v ? "var(--line)" : "var(--ink)"} strokeWidth={v ? 1 : 2} /><text x={L - 7} y={Y(v) + 4} textAnchor="end" fontSize="12" fill="var(--sub)">{v}</text></g>)}
        {months.map(({ m, d }) => <text key={m} x={X(d)} y={H - 4} fontSize="12" fill="var(--sub)">{monthShort(m)}</text>)}
        {PLAYERS.map((n, i) => i !== me && <path key={n} d={line(i)} fill="none" stroke="var(--bar)" strokeWidth="1.5" strokeLinejoin="round" />)}
        <path d={line(me)} fill="none" stroke="var(--green)" strokeWidth="4" strokeLinejoin="round" />
        <circle cx={X(last.dayNum)} cy={Y(last.behind[me])} r="6" fill="var(--green)" stroke="var(--bg)" strokeWidth="2" />
        {ends.map(e => <text key={e.n} x={X(last.dayNum) + 11} y={e.l + 4} fontSize="13" fontWeight={e.i === me ? 800 : 500} fill={e.i === me ? "var(--ink)" : "var(--sub)"} onClick={() => onPick(e.n)} stroke="var(--bg)" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round" style={{ cursor: "pointer" }}>{e.n}</text>)}
      </svg>)}
    </div>
  );
}

// The highlighted player at the same day number in every quarter, newest first. The quarter on screen is the green one.
function SamePoint({ entries, year, q, cut, sel }) {
  const today = todayISO(), nowKey = today.slice(0, 4) + quarterOf(today), key = year + q, all = new Map();
  entries.forEach(e => {
    if (e.guesses[sel] == null) return;
    const k = e.year + e.quarter;
    if (!all.has(k)) all.set(k, { k, label: e.quarter + (e.year === year ? "" : " " + e.year), length: quarterInfo(e.year, e.quarter).length, days: [] });
    all.get(k).days.push(e);
  });
  const mine = all.get(key), upTo = mine?.days.filter(e => !cut || e.date <= cut);
  if (!upTo?.length || all.size < 2) return null;
  const day = upTo[upTo.length - 1].dayNum;
  const rows = [...all.values()].reverse().map(r => {
    const last = r.days[r.days.length - 1].dayNum;
    return { ...r, v: r.days.reduce((t, e) => t + (e.dayNum <= day ? points(e.guesses[sel]) : 0), 0), last, short: r.k === nowKey && last < Math.min(day, r.length) };
  });
  const here = rows.find(r => r.k === key), now = here.v, max = Math.max(1, ...rows.map(r => r.v));
  const fair = rows.filter(r => !r.short), place = fair.filter(r => r.v > now).length + 1, level = fair.filter(r => r.v === now).length > 1;
  const rank = place === 1 ? "best" : place === fair.length ? "lowest" : ["2nd", "3rd"][place - 2] ? ["2nd", "3rd"][place - 2] + " best" : place + "th best";
  return (
    <section className="block">
      <h2>{sel} on day {day} of every quarter</h2>
      <p className="sub" style={{ fontSize: 15, margin: "-4px 0 6px" }}>{plural(now, "point")} in {here.label}{fair.length > 1 ? `, ${level ? "tied for " : ""}${rank} of ${fair.length} quarters` : ""}</p>
      <ul className="versus num">
        {rows.map(r => { const on = r === here, d = now - r.v; return (
          <li key={r.k}><b>{r.label}</b><span className="t"><i className={"fill" + (on ? " on" : "")} style={{ width: Math.max(0, r.v) / max * 100 + "%" }} /></span><b>{r.v}</b>
            <span className="d">{on ? <b>{r.k === nowKey ? "This quarter" : "Selected"}</b> : r.short ? `Day ${r.last} so far` : <><Arrow d={d} />{d === 0 ? "Even" : Math.abs(d) + (d > 0 ? " ahead" : " behind")}</>}</span></li>); })}
      </ul>
    </section>
  );
}

export default function Race({ app }) {
  const { entries, period, setPeriod, years, me, openDay, openPlayer, go, refresh, busy } = app;
  const { year, q } = period, key = year + q;
  const [slid, setSlid] = useState(null);
  useEffect(() => setSlid(null), [key]);
  // Keep the slider exactly where it is on screen while everything above it changes
  const slider = useRef(null), held = useRef(null);
  const slide = i => { held.current = slider.current.getBoundingClientRect().top; setSlid({ key, i }); };
  useLayoutEffect(() => {
    const top = held.current; held.current = null;
    if (top == null) return;
    const hold = () => { const d = slider.current ? slider.current.getBoundingClientRect().top - top : 0; if (Math.abs(d) > .5) window.scrollBy(0, d); };
    hold(); const f = requestAnimationFrame(hold);
    return () => cancelAnimationFrame(f);
  }, [slid]);
  const all = entries.filter(e => e.year === year && e.quarter === q);
  const at = slid && slid.key === key ? Math.min(slid.i, all.length - 1) : all.length - 1;
  const moved = at < all.length - 1, now = all.slice(0, at + 1), last = now[at];
  const st = status(year, q, all);
  const rows = now.length ? board(now, usesTiebreakers(year, q)) : [];
  const sel = app.sel && app.sel !== "Everyone" ? app.sel : rows[0]?.name;
  const max = Math.max(1, ...rows.map(r => r.points));
  const head = last && headline(rows, { over: st.over && !moved, left: st.length - last.dayNum + (last.done ? 0 : 1), name: q });
  return (
    <>
      <header className="mast">
        <button className="icon" aria-label="Settings" onClick={app.openSettings}><Icon name="settings" /></button>
        <h1 className="slab">WHORDLE</h1>
        <button className={"icon" + (busy ? " spin" : "")} aria-label="Refresh scores" onClick={refresh} disabled={busy}><Icon name="refresh" /></button>
      </header>
      <PeriodTabs period={period} setPeriod={setPeriod} years={years}>
        {moved && <button className="reset" onClick={() => setSlid(null)}><span>{st.over ? "Final day" : "Back to today"}</span></button>}
      </PeriodTabs>
      {app.note}
      {!last ? <Empty app={app} period={period} /> : (
        <main className="page" style={{ paddingTop: 12 }}>
          <DayCard e={last} me={me} labels onOpen={openDay} />
          <div className="lead"><b className={"num" + (typeof head.big === "string" ? " txt" : "")}>{head.big}</b><p>{head.text}</p></div>
          <ol>{rows.map(r => (
            <li key={r.name}><button className={"rowb num" + (r.name === me ? " is-me" : "")} onClick={() => openPlayer(r.name, now, st.over && !moved)}>
              <Rank n={r.rank} plain={!r.games} /><span className="nm">{r.name}</span><span className="fill" style={{ width: Math.max(0, r.points) / max * 100 + "%" }} /><span className="pt">{r.points}</span><span className="bh">{r.behind ? "−" + r.behind : ""}</span>
            </button></li>))}</ol>
          {all.length > 1 && <section className="block">
            <h2>Points behind first place</h2>
            <Chart data={race(now)} full={race(all)} info={st} sel={sel} onPick={app.setSel} />
            <div style={{ height: 10 }} />
            <Chips items={PLAYERS} value={sel} onChange={app.setSel} label="Highlight a player" />
            <div className="slide"><label htmlFor="slide">Race on {fmtLong(last.date)}</label>
              <input id="slide" ref={slider} type="range" min="0" max={all.length - 1} value={at} aria-valuetext={fmtLong(last.date)} onChange={e => slide(+e.target.value)} /></div>
          </section>}
          <SamePoint entries={entries} year={year} q={q} cut={last.date} sel={sel} />
        </main>
      )}
    </>
  );
}
