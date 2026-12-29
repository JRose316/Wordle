import { useMemo, useRef, useState } from "react";
import { PLAYERS } from "../lib/config.js";
import { status, blocks, firstWords, bestWords, easiest, hardest, weekdays, list } from "../lib/score.js";
import { iso, fmtShort, fmtLong, monthName, pad2 } from "../lib/dates.js";
import { Chips, PeriodTabs, Rank, Word, Result, Tile, tone, useWidth } from "../ui/parts.jsx";
import { PlayerCard } from "../ui/player.jsx";
import { Empty } from "../ui/empty.jsx";

const EVERY = "Everyone";

function Year({ entries, year, months, sel, onOpen }) {
  const [ref, W] = useWidth(), [hit, setHit] = useState(null), hold = useRef(null), box = useRef(null);
  const by = useMemo(() => new Map(entries.filter(e => e.year === year).map(e => [e.date, e])), [entries, year]);
  const g = useMemo(() => {
    const css = getComputedStyle(document.documentElement), inset = s => parseFloat(css.getPropertyValue(s)) || 0;
    // The whole year fits between what stays put: quarters 45, names 61, bottom bar 60, plus its own title 46 and month letters 26
    const high = Math.min(window.innerHeight, 940) - inset("--top") - inset("--bottom") - 45 - 61 - 60 - 46 - 26;
    const row = Math.max(12, Math.min(20, Math.floor(high / 31))), size = row - 2;
    const col = Math.min(row + 7, Math.floor((W - 24 - 18 - size) / 11)), wide = 24 + col * 11 + 18 + size;
    return { row, size, col, wide, x: m => 24 + m * col + Math.floor(m / 3) * 6, y: d => 22 + (d - 1) * row };
  }, [W]);
  const find = ev => {
    const r = box.current.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
    let m = 0, best = 1e9;
    for (let i = 0; i < 12; i++) { const d = Math.abs(px - g.x(i) - g.size / 2); if (d < best) { best = d; m = i; } }
    const d = Math.round((py - 22 - g.size / 2) / g.row) + 1;
    return best < g.col && d >= 1 && d <= 31 ? by.get(iso(year, m + 1, d)) || null : null;
  };
  const tones = e => (e ? tone(e.guesses[sel]) : "none");
  const end = () => { hold.current = null; setHit(null); };
  return (
    <section className="block" ref={ref}>
      <div className="calhead" aria-live="off">{hit
        ? <div className="read"><Result g={hit.guesses[sel]} />{fmtLong(hit.date)}</div>
        : <><h2>{sel}’s {year}</h2><div className="key">{[["green", "1–3"], ["yellow", "4–5"], ["gray", "6"], ["dark", "X"]].map(([c, l]) => <span key={c}><i className={"c-" + c} />{l}</span>)}</div></>}
      </div>
      {W > 0 && <div className="cal" ref={box} role="img" aria-label={`${sel}: every day of ${year}, colored by result`} style={{ width: g.wide, height: 22 + 31 * g.row }}
        onPointerDown={ev => { hold.current = ev.pointerId; setHit(find(ev)); }}
        onPointerMove={ev => { if (hold.current === ev.pointerId) setHit(find(ev)); }}
        onPointerUp={ev => { if (hold.current !== ev.pointerId) return; const e = find(ev); end(); if (e) onOpen(e.date); }}
        onPointerCancel={end}>
        {[...Array(12)].map((_, m) => <span key={m} className={months.includes(m + 1) ? "on" : ""} style={{ left: g.x(m) - 4, width: g.size + 8, top: 0 }}>{monthName(m + 1)[0]}</span>)}
        {[1, 5, 10, 15, 20, 25, 30].map(d => <span key={d} style={{ left: 0, width: 17, top: g.y(d), lineHeight: g.size + "px", textAlign: "right" }}>{d}</span>)}
        {[...Array(12)].flatMap((_, m) => [...Array(new Date(year, m + 1, 0).getDate())].map((_, k) => {
          const date = year + "-" + pad2(m + 1) + "-" + pad2(k + 1);
          return <i key={date} className={"c-" + tones(by.get(date)) + (months.includes(m + 1) ? "" : " dim") + (hit?.date === date ? " sel" : "")} style={{ left: g.x(m), top: g.y(k + 1), width: g.size, height: g.size }} />;
        }))}
      </div>}
    </section>
  );
}

const Words = ({ title, rows, right, onOpen }) => !rows.length ? null : (
  <section className="block"><h2>{title}</h2>{rows.map(e => (
    <button key={e.date} className="wrow num" onClick={() => onOpen(e.date)}><span>{fmtShort(e.date)}</span><span className="pair"><Word word={e.firstWord} answer={e.answer} /><Word word={e.answer} answer={true} /></span><b>{right(e)}</b></button>))}
  </section>
);

export default function Stats({ app }) {
  const { period, setPeriod, years, me, openDay } = app, { year, q, all } = period;
  const es = app.entries.filter(e => e.year === year && (all || e.quarter === q));
  const st = status(year, all ? "Q4" : q, es), sel = app.sel || me || EVERY;
  // Best and worst go by the two decimals on screen, so days that look tied are called out together.
  const days = weekdays(es, sel === EVERY ? null : sel).map(d => ({ ...d, avg: d.avg == null ? null : d.avg.toFixed(2) }));
  const known = days.filter(d => d.avg != null).map(d => +d.avg), low = Math.min(...known), high = Math.max(...known), differ = low < high;
  const mark = d => (!differ || d.avg == null ? "" : +d.avg === low ? " on" : +d.avg === high ? " worst" : "");
  const table = blocks(es, all), picks = firstWords(es);
  return (
    <>
      <PeriodTabs period={period} setPeriod={setPeriod} years={years} allowAll />
      {app.note}
      {!es.length ? <Empty app={app} period={period} /> : (
        <main className="page">
          {/* The names stay pinned only while this wrapper is on screen. Everything after it is about the whole group. */}
          <div>
            <div className="pinned"><Chips items={[EVERY, ...PLAYERS]} value={sel} onChange={app.setSel} label="Player" /></div>
            <h1 className="slab title" style={{ margin: "20px 0 14px" }}>Statistics</h1>
            <PlayerCard name={sel} entries={es} over={st.over} />
            {sel !== EVERY && <Year entries={app.entries} year={year} months={all ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : st.months} sel={sel} onOpen={openDay} />}
            {known.length > 0 && <section className="block">
              <h2>{sel}’s average by weekday</h2>
              {differ && <p className="bw num">{[["green", "Best", low], ["yellow", "Worst", high]].map(([c, l, v]) => <span key={l}><i className={"c-" + c} />{l}: {list(days.filter(d => d.avg != null && +d.avg === v).map(d => d.day))}, {v.toFixed(2)}</span>)}</p>}
              <ul className="wk num">{days.map(d => <li key={d.day}><div><b>{d.day}</b><small>{d.picker} picks</small></div><i className={"fill" + mark(d)} style={{ width: d.avg == null ? 0 : d.avg / high * 100 + "%" }} /><span className="v">{d.avg ?? "–"}</span></li>)}</ul>
            </section>}
          </div>
          <section className="block">
            <h2>{all ? "Points each month" : "Points each week"}</h2>
            <table className="pts"><thead><tr><th scope="col">{all ? "Month" : "Week of"}</th>{PLAYERS.map(p => <th key={p} scope="col" className={p === me ? "is-me" : ""}><span>{p}</span></th>)}</tr></thead>
              <tbody>{[...table].reverse().map(b => <tr key={b.key}><th scope="row">{b.label}</th>{b.pts.map((v, i) => <td key={i}>{v == null ? "" : v === b.top ? <Tile color="green">{v}</Tile> : v}</td>)}</tr>)}</tbody></table>
          </section>
          {picks.length > 0 && <section className="block">
            <h2>1st word points by picker</h2>
            <ol className="pick num">{picks.map(r => <li key={r.name} style={r.name === me ? { background: "var(--me)" } : undefined}><Rank n={r.rank} />{r.name}<span className="gy"><span><i className="c-green" />{r.greens}<span className="vh">green</span></span><span><i className="c-yellow" />{r.yellows}<span className="vh">yellow</span></span></span><b>{r.score}</b></li>)}</ol>
          </section>}
          <Words title="Best 1st words" rows={bestWords(es).slice(0, 5)} right={e => e.fw.score} onOpen={openDay} />
          <Words title="Easiest days" rows={easiest(es).slice(0, 10)} right={e => e.avg.toFixed(2)} onOpen={openDay} />
          <Words title="Hardest days" rows={hardest(es).slice(0, 10)} right={e => e.avg.toFixed(2)} onOpen={openDay} />
        </main>
      )}
    </>
  );
}
