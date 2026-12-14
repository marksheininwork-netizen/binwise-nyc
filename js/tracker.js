// "My week": a private log of what you sorted, kept only in this browser.
import { BINS } from './bins.js?v=2';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function lastSevenDays(entries, now = Date.now()) {
  const from = startOfDay(now) - 6 * DAY_MS;
  return entries.filter((e) => e.at >= from && e.at <= now);
}

// Diversion rate = share of what you threw away that stayed out of the landfill.
// This is the same measure NYC uses to track its zero waste goal.
export function summarize(entries) {
  const byBin = { mgpc: 0, paper: 0, compost: 0, trash: 0, special: 0 };
  let kg = 0;
  let divertedKg = 0;
  for (const e of entries) {
    byBin[e.bin] = (byBin[e.bin] || 0) + 1;
    kg += e.kg;
    if (BINS[e.bin]?.diverted) divertedKg += e.kg;
  }
  const count = entries.length;
  const divertedCount = count - byBin.trash;
  return {
    count,
    byBin,
    kg: round(kg),
    divertedKg: round(divertedKg),
    rate: count ? Math.round((divertedCount / count) * 100) : 0,
  };
}

// Days in a row (ending today or yesterday) with at least one sorted item.
export function streak(entries, now = Date.now()) {
  const days = new Set(entries.map((e) => startOfDay(e.at)));
  let day = startOfDay(now);
  if (!days.has(day)) day -= DAY_MS;
  let n = 0;
  while (days.has(day)) {
    n += 1;
    day -= DAY_MS;
  }
  return n;
}

export function perDay(entries, now = Date.now()) {
  const today = startOfDay(now);
  const out = [];
  for (let k = 6; k >= 0; k--) {
    const day = today - k * DAY_MS;
    const dayEntries = entries.filter((e) => startOfDay(e.at) === day);
    const diverted = dayEntries.filter((e) => e.bin !== 'trash').length;
    out.push({ day, total: dayEntries.length, diverted, trash: dayEntries.length - diverted });
  }
  return out;
}

function round(n) {
  return Math.round(n * 100) / 100;
}
