const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const D = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const pad2 = n => String(n).padStart(2, "0");
export const iso = (y, m, d) => y + "-" + pad2(m) + "-" + pad2(d);
export const parts = s => s.split("-").map(Number);
const utc = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 864e5; };
export const daysBetween = (a, b) => Math.round(utc(b) - utc(a));
export const todayISO = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
export const dayName = s => D[new Date(utc(s) * 864e5).getUTCDay()];
export const monthName = m => M[m - 1];
export const monthShort = m => M[m - 1].slice(0, 3);
export const fmtShort = s => { const [, m, d] = parts(s); return monthShort(m) + " " + d; };            // Dec 27
export const fmtDay = s => dayName(s).slice(0, 3) + ", " + fmtShort(s);                                 // Sun, Dec 27
export const fmtLong = s => { const [, m, d] = parts(s); return dayName(s) + ", " + monthName(m) + " " + d; }; // Sunday, December 27
export const quarterOf = s => "Q" + Math.ceil(parts(s)[1] / 3);
export function quarterInfo(year, q) {
  const n = +q[1], first = n * 3 - 2, last = n * 3;
  const start = iso(year, first, 1);
  const end = iso(year, last, new Date(year, last, 0).getDate());
  return { start, end, length: daysBetween(start, end) + 1, months: [first, first + 1, last] };
}
export function ago(ms) {
  const min = Math.round((Date.now() - ms) / 6e4);
  if (min < 2) return "a moment ago";
  if (min < 60) return min + " minutes ago";
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? "an hour ago" : h + " hours ago";
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : d + " days ago";
}
