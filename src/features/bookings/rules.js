import { CLINIC, PRACTITIONERS, TREATMENTS, HOURS, PRICES } from '../../config.js';

// ---------- time helpers (clinic local time) ----------

function londonNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC.timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
}
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const weekday = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const addDays = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
const treatment = (name) => TREATMENTS.find((t) => t.name === name);
const prac = (id) => PRACTITIONERS.find((p) => p.id === id);
const money = (p) => `£${(p / 100).toFixed(p % 100 ? 2 : 0)}`;

function bookable(date) {
  const today = londonNow().date;
  return isDate(date) && date >= today && date <= addDays(today, CLINIC.daysAhead) && !!HOURS[weekday(date)];
}


export { londonNow, toMin, toTime, weekday, addDays, isDate, treatment, prac, money, bookable };
