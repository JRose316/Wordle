import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PLAYERS, QUARTERS, DAY_ASSIGN } from "../lib/config.js";
import { label, letterColors } from "../lib/score.js";
import { fmtDay, dayName } from "../lib/dates.js";

const PATHS = {
  race: <path d="M4 4v16h16M8 9l4 4 3-2 5 6" />, stats: <path d="M5 20v-7M12 20V4M19 20v-10" />,
  days: <><rect x="4" y="5" width="16" height="15" rx="1" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  review: <><rect x="7" y="4" width="10" height="16" rx="1" /><path d="M3 7v10M21 7v10" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  find: <><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></>,
  down: <path d="M7 10l5 5 5-5" />
};
export const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;

/* One color scale for results, everywhere */
export const tone = g => g == null ? "none" : g === "DNP" ? "dnp" : g === "-" ? "dark" : g <= 3 ? "green" : g <= 5 ? "yellow" : "gray";

export const Tile = ({ color, children, i }) => <span className={"tile " + color} style={i == null ? undefined : { "--i": i }}>{children}</span>;
export const Result = ({ g }) => <Tile color={tone(g)}>{g == null ? "" : g === "DNP" ? "–" : label(g)}</Tile>;
export function Word({ word, answer, flip = 0 }) {
  if (!word) return null;
  const colors = answer === true ? [...word].map(() => "green") : letterColors(word, answer);
  return <span className="word" role="img" aria-label={word}>{[...word].map((c, i) => <Tile key={i} color={colors[i]} i={i + flip}>{c}</Tile>)}</span>;
}
export const Names = ({ me }) => <div className="seven names">{PLAYERS.map(p => <span key={p} className={p === me ? "is-me" : ""}>{p}</span>)}</div>;
export const Results = ({ e }) => <div className="seven">{PLAYERS.map(p => <Result key={p} g={e.guesses[p]} />)}</div>;
export const Rank = ({ n, plain }) => <span className={"rank num" + (n <= 3 && !plain ? " m" + n : "")}>{n}</span>;
export const Arrow = ({ d }) => d === 0 ? null : <svg className="arrow" viewBox="0 0 11 9" aria-hidden="true"><path d={d > 0 ? "M0 9h11L5.500 0z" : "M0 0h11L5.500 9z"} fill={d > 0 ? "var(--up)" : "var(--down)"} /></svg>;

export function DayCard({ e, me, labels, avg, onOpen }) {
  return (
    <button className="day" onClick={() => onOpen(e.date)}>
      <header><b>{fmtDay(e.date)}</b><span className="sub">{!e.done ? "In progress · " : avg ? "Average " + e.avg.toFixed(2) + " · " : ""}{e.picker} picked</span></header>
      <div className="words">
        <div>{labels && <small>1st word</small>}{e.firstWord ? <Word word={e.firstWord} answer={e.answer} /> : <span className="sub">Not in yet</span>}</div>
        {e.answer && <div>{labels && <small>Answer</small>}<Word word={e.answer} answer={true} /></div>}
      </div>
      <div className="res"><Results e={e} /><Names me={me} /></div>
    </button>
  );
}

// The same card before a day has any scores
export function BlankDay({ date, me }) {
  const five = <span className="word">{[0, 1, 2, 3, 4].map(i => <Tile key={i} color="none" />)}</span>;
  return (
    <div className="day">
      <header><b>{fmtDay(date)}</b><span className="sub">{DAY_ASSIGN[dayName(date)]} picks</span></header>
      <div className="words"><div><small>1st word</small>{five}</div><div><small>Answer</small>{five}</div></div>
      <div className="res"><Results e={{ guesses: {} }} /><Names me={me} /></div>
    </div>
  );
}

export const Chips = ({ items, value, onChange, label: l }) => <div className={"chips" + (items.length > 7 ? " many" : "")} role="group" aria-label={l}>{items.map(n => <button key={n} aria-pressed={n === value} onClick={() => onChange(n)}>{n}</button>)}</div>;

/* The same header on all four tabs: the title and its two buttons scroll away, the year and quarters stay pinned */
export function Header({ app, ...tabs }) {
  return (
    <>
      <header className="mast">
        <button className="icon" aria-label="Settings" onClick={app.openSettings}><Icon name="settings" /></button>
        <h1 className="slab">WHORDLE</h1>
        <button className={"icon" + (app.busy ? " spin" : "")} aria-label="Refresh scores" onClick={app.refresh} disabled={app.busy}><Icon name="refresh" /></button>
      </header>
      <PeriodTabs period={app.period} setPeriod={app.setPeriod} pickYear={app.pickYear} years={app.years} {...tabs} />
    </>
  );
}

// off: nothing is picked, because what's on screen isn't limited to one quarter
function PeriodTabs({ period, setPeriod, pickYear, years, allowAll, off, children }) {
  const { year, q, all } = period, whole = allowAll && all;
  return (
    <div className="tabs" role="group" aria-label="Quarter">
      <span className="year">{year}{years.length > 1 && <><Icon name="down" />
        <select aria-label="Year" value={year} onChange={e => pickYear(+e.target.value)}>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></>}
      </span>
      {QUARTERS.map(x => <button key={x} className="tab" aria-pressed={!off && !whole && q === x} onClick={() => setPeriod(p => ({ ...p, q: x, all: false }))}>{x}</button>)}
      {allowAll && <button className="tab" aria-pressed={!off && !!whole} onClick={() => setPeriod(p => ({ ...p, all: true }))}>All year</button>}
      {children}
    </div>
  );
}

export function useWidth() {
  const ref = useRef(null), [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    setW(el.clientWidth); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/* Slides up from the bottom, follows your finger, closes on a swipe down, a tap outside, or a tap on the bar */
export function Sheet({ onClose, label: l, children }) {
  const dlg = useRef(null), body = useRef(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = dlg.current, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!d.open) d.showModal();
    document.documentElement.classList.add("locked");
    let y0 = null, dy = 0, t0 = 0, fromBar = false, moved = false;
    const down = e => { const t = e.touches[0]; y0 = t.clientY; dy = 0; t0 = Date.now(); moved = false; fromBar = !!e.target.closest(".grab"); };
    const move = e => {
      if (y0 == null) return;
      const n = e.touches[0].clientY - y0;
      if (!moved && !fromBar && (body.current.scrollTop > 0 || n < 0)) { y0 = null; return; }
      if (!moved && Math.abs(n) < 6) return;
      moved = true; dy = Math.max(0, n); e.preventDefault();
      d.style.animation = "none"; d.style.transition = "none"; d.style.transform = `translateY(${dy}px)`;
    };
    const up = () => {
      if (y0 == null) return; y0 = null;
      if (!moved) return;
      d.style.transition = still ? "none" : "transform .2s ease-out";
      if (dy > 110 || (dy > 30 && dy / (Date.now() - t0) > .5)) { d.style.transform = "translateY(100%)"; setTimeout(() => close.current(), still ? 0 : 190); }
      else d.style.transform = "";
    };
    d.addEventListener("touchstart", down, { passive: true }); d.addEventListener("touchmove", move, { passive: false });
    d.addEventListener("touchend", up); d.addEventListener("touchcancel", up);
    return () => {
      d.removeEventListener("touchstart", down); d.removeEventListener("touchmove", move); d.removeEventListener("touchend", up); d.removeEventListener("touchcancel", up);
      document.documentElement.classList.remove("locked"); if (d.open) d.close();
    };
  }, []);
  return (
    <dialog ref={dlg} aria-label={l} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === dlg.current) onClose(); }}>
      <button className="grab" aria-label="Close" onClick={onClose}><i /></button>
      <div className="sheet" ref={body}>{children}</div>
    </dialog>
  );
}
