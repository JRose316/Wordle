import { PLAYERS, SCORE_MAP, WEEK, DAY_ASSIGN } from "./config.js";
import { quarterInfo, todayISO, daysBetween, monthShort, fmtShort } from "./dates.js";

export const points = g => SCORE_MAP[g] ?? 0;
export const asGuesses = g => (typeof g === "number" ? g : 7); // X and DNP count as 7
export const isGenius = g => typeof g === "number" && g <= 3;
export const label = g => (g === "-" ? "X" : g === "DNP" ? "DNP" : String(g));

// Wordle's own letter rules: greens first, then yellows while unmatched copies remain.
export function letterColors(word, answer) {
  if (!answer || answer.length !== word.length) return [...word].map(() => "open");
  const left = {}, out = Array(word.length).fill("gray");
  [...word].forEach((c, i) => { if (c === answer[i]) out[i] = "green"; else left[answer[i]] = (left[answer[i]] || 0) + 1; });
  [...word].forEach((c, i) => { if (out[i] !== "green" && left[c] > 0) { out[i] = "yellow"; left[c]--; } });
  return out;
}

export const usesTiebreakers = (year, q) => year === 2026 && q === "Q1";

export function board(entries, tiebreak) {
  const rows = PLAYERS.map(name => {
    const r = { name, points: 0, games: 0, total: 0, dist: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, "-": 0, DNP: 0 }, lastGenius: null };
    entries.forEach(e => {
      const g = e.guesses[name];
      if (g == null) return;
      r.points += points(g); r.games++; r.total += asGuesses(g); r.dist[g]++;
      if (isGenius(g)) r.lastGenius = e.date;
    });
    r.avg = r.games ? r.total / r.games : 0;
    r.genius = r.dist[1] + r.dist[2] + r.dist[3];
    return r;
  });
  rows.sort((a, b) => b.points - a.points || (tiebreak ? a.avg - b.avg || b.genius - a.genius || b.games - a.games : 0));
  rows.forEach((r, i) => {
    r.rank = !tiebreak && i && rows[i - 1].points === r.points ? rows[i - 1].rank : i + 1;
    r.behind = rows[0].points - r.points;
  });
  return rows;
}
// Before a quarter has any scores: the day to show, and when it starts if that's still ahead
export function blank(year, q) {
  const { start, end } = quarterInfo(year, q), today = todayISO();
  return { date: today > start && today <= end ? today : start, ahead: today < start, start };
}
export const leaders = rows => rows.filter(r => r.rank === 1);

export function streaks(entries, name) {
  let cur = 0, start = null; const best = { days: 0, start: null, end: null };
  entries.forEach(e => {
    const g = e.guesses[name];
    if (g == null) return;
    if (typeof g !== "number") { cur = 0; return; }
    if (!cur) start = e.date;
    if (++cur > best.days) Object.assign(best, { days: cur, start, end: e.date });
  });
  return { current: cur, best };
}

export function firstWords(entries) {
  const by = {};
  entries.forEach(e => {
    const r = (by[e.picker] ??= { name: e.picker, greens: 0, yellows: 0, grays: 0, score: 0, count: 0 });
    if (!e.firstWord) return;
    r.greens += e.fw.greens; r.yellows += e.fw.yellows; r.grays += e.fw.grays; r.score += e.fw.score; r.count++;
  });
  const rows = PLAYERS.map(p => by[p]).filter(r => r && r.count).sort((a, b) => b.score - a.score);
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].score === r.score ? rows[i - 1].rank : i + 1; });
  return rows;
}
export const bestWords = entries => entries.filter(e => e.firstWord && e.answer).sort((a, b) => b.fw.score - a.fw.score || b.fw.greens - a.fw.greens);

export const easiest = entries => entries.filter(e => e.done).sort((a, b) => a.avg - b.avg);
export const hardest = entries => entries.filter(e => e.done).sort((a, b) => b.avg - a.avg);

// The group's average for each weekday, or one player's own when a name is given.
export function weekdays(entries, name) {
  return WEEK.map(day => {
    const v = entries.filter(e => e.day === day && (name ? e.guesses[name] != null : e.done)).map(e => (name ? asGuesses(e.guesses[name]) : e.avg));
    return { day, picker: DAY_ASSIGN[day], avg: v.length ? v.reduce((t, x) => t + x, 0) / v.length : null };
  });
}

// Weeks run from the first day of the quarter. A whole year is shown by month.
export function blocks(entries, byMonth) {
  const map = new Map();
  entries.forEach(e => {
    const k = byMonth ? e.month : Math.floor((e.dayNum - 1) / 7);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  });
  return [...map].map(([k, es]) => {
    const pts = PLAYERS.map(p => es.some(e => e.guesses[p] != null) ? es.reduce((t, e) => t + (e.guesses[p] == null ? 0 : points(e.guesses[p])), 0) : null);
    return { key: k, label: byMonth ? monthShort(k) : fmtShort(es[0].date), pts, top: Math.max(...pts.filter(v => v != null)) };
  });
}

// Points behind the leader after every day of the quarter.
export function race(entries) {
  const sum = PLAYERS.map(() => 0);
  return entries.map(e => {
    PLAYERS.forEach((p, i) => { if (e.guesses[p] != null) sum[i] += points(e.guesses[p]); });
    const top = Math.max(...sum);
    return { date: e.date, dayNum: e.dayNum, behind: sum.map(v => top - v), points: [...sum] };
  });
}

// A quarter is over once its last day has all seven scores, once the next quarter has any, or a few days after it ends
export function status(year, q, entries, everything = entries) {
  const info = quarterInfo(year, q), today = todayISO();
  const complete = entries.filter(e => e.done).length;
  const last = entries[entries.length - 1];
  const later = everything.some(e => e.date > info.end && Object.values(e.guesses).some(g => g != null));
  const over = Boolean((last && last.date === info.end && last.done) || later || daysBetween(info.end, today) > 3);
  return { ...info, complete, left: Math.max(0, info.length - complete), over, started: today >= info.start, current: today >= info.start && today <= info.end };
}

export function rivalry(rows, entries) {
  let best = null;
  for (let i = 1; i < rows.length; i++) {
    const gap = rows[i - 1].points - rows[i].points;
    if (!best || gap < best.gap) best = { a: rows[i - 1], b: rows[i], gap };
  }
  if (!best) return null;
  let a = 0, b = 0, even = 0;
  entries.forEach(e => {
    const x = e.guesses[best.a.name], y = e.guesses[best.b.name];
    if (x == null || y == null) return;
    const d = points(x) - points(y);
    if (d > 0) a++; else if (d < 0) b++; else even++;
  });
  return { ...best, aWins: a, bWins: b, even };
}
export const list = a => (a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
