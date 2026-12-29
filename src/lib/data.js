// Reads the published copy of the Google Sheet. Nothing here ever writes to the Sheet.
import { PLAYERS, DAY_ASSIGN, SHEET_CSV_URL } from "./config.js";
import { pad2, parts, dayName, quarterOf, quarterInfo, daysBetween } from "./dates.js";

const LEGACY_YEAR = 2026;
const CACHE = "whordle-sheet-copy";
const PENDING = "whordle-recent-saves";
const PENDING_FOR = 30 * 60 * 1000;

function splitCSVLine(line) {
  const out = []; let cur = "", inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function parseDate(raw, yearHint) {
  if (!raw) return null;
  let m;
  if ((m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return m[1] + "-" + pad2(m[2]) + "-" + pad2(m[3]);
  if ((m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + "-" + pad2(m[1]) + "-" + pad2(m[2]);
  if ((m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/))) return 2000 + +m[3] + "-" + pad2(m[1]) + "-" + pad2(m[2]);
  if ((m = raw.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/))) {
    const mo = MONTHS[m[1].toLowerCase().slice(0, 3)];
    if (mo) return (m[3] || yearHint || LEGACY_YEAR) + "-" + pad2(mo) + "-" + pad2(m[2]);
  }
  return null;
}

// Adds everything we work out from the date and the results.
// The day and picker always come from the date, never from the Sheet's own columns.
export function enrich(e) {
  const [year, month, dom] = parts(e.date);
  const day = dayName(e.date), quarter = quarterOf(e.date);
  const got = PLAYERS.filter(p => e.guesses[p] != null);
  const done = got.length === PLAYERS.length;
  return {
    ...e, year, month, dom, day, quarter, picker: DAY_ASSIGN[day],
    dayNum: daysBetween(quarterInfo(year, quarter).start, e.date) + 1,
    done, avg: done ? got.reduce((t, p) => t + (typeof e.guesses[p] === "number" ? e.guesses[p] : 7), 0) / got.length : null
  };
}

export function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  const head = splitCSVLine(lines[0] || "").map(h => h.toLowerCase().replace(/\s+/g, " "));
  const at = (...names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
  const col = { date: at("date"), year: at("year"), w: at("1st word", "first word"), a: at("answer"), g: at("green count", "greens"), y: at("yellow count", "yellows"), n: at("gray count", "grays") };
  const pcol = PLAYERS.map(p => at(p.toLowerCase()));
  if (col.date < 0 || pcol.some(i => i < 0)) throw new Error("That isn't the score sheet");
  const out = new Map();
  for (const line of lines.slice(1)) {
    const c = splitCSVLine(line), get = i => (i >= 0 ? c[i] || "" : "");
    const date = parseDate(get(col.date), parseInt(get(col.year)) || null);
    if (!date) continue;
    const guesses = {}; let any = false;
    PLAYERS.forEach((p, i) => {
      const v = get(pcol[i]).toUpperCase(), n = parseInt(v);
      guesses[p] = v === "X" || v === "-" ? "-" : v === "DNP" ? "DNP" : n >= 1 && n <= 6 ? n : null;
      if (guesses[p] != null) any = true;
    });
    const firstWord = get(col.w).toUpperCase(), answer = get(col.a).toUpperCase();
    if (!any && !firstWord && !answer) continue; // a day that hasn't happened yet
    const greens = parseInt(get(col.g)) || 0, yellows = parseInt(get(col.y)) || 0;
    out.set(date, enrich({ date, firstWord, answer, guesses, fw: { greens, yellows, grays: parseInt(get(col.n)) || 0, score: greens * 2 + yellows } }));
  }
  if (!out.size) throw new Error("The score sheet came back empty");
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// ── The last good copy, kept on this phone ──
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window or full */ } };

export function loadCopy() {
  const c = read(CACHE);
  if (!c) return null;
  try { return { at: c.at, entries: withRecentSaves(parseCSV(c.csv)) }; } catch { return null; }
}

export async function fetchSheet() {
  const res = await fetch(SHEET_CSV_URL, { cache: "no-store" });
  if (!res.ok) throw new Error("Sheet answered " + res.status);
  const csv = await res.text();
  const entries = parseCSV(csv);
  const at = Date.now();
  write(CACHE, { at, csv });
  return { at, entries: withRecentSaves(entries, true) };
}

// ── Scores saved from this phone in the last half hour ──
// Google's published copy can lag a few minutes behind a save. Until it catches up,
// lay the saved scores over it so a refresh never makes them disappear.
export function mergeSave(old, save) {
  const base = old || { date: save.date, firstWord: "", answer: "", guesses: {}, fw: { greens: 0, yellows: 0, grays: 0, score: 0 } };
  const guesses = {};
  PLAYERS.forEach(p => { guesses[p] = save.guesses[p] ?? base.guesses[p] ?? null; });
  return enrich({ date: save.date, firstWord: save.firstWord || base.firstWord, answer: save.answer || base.answer, guesses, fw: save.firstWord ? save.fw : base.fw });
}
const same = (a, b) => a && a.firstWord === b.firstWord && a.answer === b.answer && a.fw.score === b.fw.score && PLAYERS.every(p => a.guesses[p] === b.guesses[p]);

export function rememberSave(save) {
  const all = read(PENDING) || {}, prev = all[save.date]?.save;
  all[save.date] = { at: Date.now(), save: prev ? mergeSave(prev, save) : save };
  write(PENDING, all);
}
function withRecentSaves(entries, tidy) {
  const all = read(PENDING);
  if (!all) return entries;
  const map = new Map(entries.map(e => [e.date, e]));
  let changed = false;
  for (const [date, { at, save }] of Object.entries(all)) {
    const merged = mergeSave(map.get(date), save);
    if (Date.now() - at > PENDING_FOR || same(map.get(date), merged)) { delete all[date]; changed = true; continue; }
    map.set(date, merged);
  }
  if (tidy && changed) write(PENDING, all);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}
