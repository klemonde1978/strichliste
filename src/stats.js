// Auswertung: Tag, Woche, Jahr. Reine Funktionen, kein DOM.
import { gramsOf, drinkDay, isoDay, formatVolume } from './drinks.js';

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const wdIndex = (date) => (date.getDay() + 6) % 7; // Montag = 0
const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export const dayLevel = (c) => (c <= 0 ? 0 : c === 1 ? 1 : c === 2 ? 2 : c <= 4 ? 3 : 4);
export const drinkLabel = (e) => `${e.name} ${formatVolume(e.ml)}`;

function groupByDay(entries, dayStartHour) {
  const map = new Map();
  for (const e of entries) {
    const k = drinkDay(e.ts, dayStartHour);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  }
  return map;
}

const sum = (es, f) => es.reduce((a, e) => a + f(e), 0);

export function daySummary(entries, day, dayStartHour) {
  const es = entries.filter((e) => drinkDay(e.ts, dayStartHour) === day).sort((a, b) => b.ts - a.ts);
  return { count: es.length, ml: sum(es, (e) => e.ml), grams: sum(es, gramsOf), entries: es };
}

export function weekSummary(entries, anyDay, dayStartHour, today) {
  const map = groupByDay(entries, dayStartHour);
  const start = parseDay(anyDay);
  start.setDate(start.getDate() - wdIndex(start));
  const days = WEEKDAYS.map((weekday, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const day = isoDay(d);
    return { day, weekday, count: day > today ? null : (map.get(day) || []).length };
  });
  const past = days.filter((d) => d.count !== null);
  return { days, total: sum(past, (d) => d.count), dryDays: past.filter((d) => d.count === 0).length };
}

export function yearStats(entries, year, dayStartHour, today) {
  const map = groupByDay(entries, dayStartHour);
  const yearKey = String(year);
  const inYear = [...map.entries()].filter(([k]) => k.startsWith(yearKey + '-'));
  const es = inYear.flatMap(([, v]) => v);
  // Laufendes Jahr: Vorjahr nur bis zum gleichen Monat/Tag vergleichen.
  const prevEnd = today.startsWith(yearKey + '-') ? year - 1 + today.slice(4) : `${year - 1}-12-31`;
  const prevCount = [...map.entries()]
    .filter(([k]) => k.startsWith(year - 1 + '-') && k <= prevEnd)
    .reduce((a, [, v]) => a + v.length, 0);

  const perMonth = Array(12).fill(0);
  const perWeekday = Array(7).fill(0);
  const calendar = Array.from({ length: 12 }, (_, month) => ({ month, days: [] }));
  let countedDays = 0, drinkingDays = 0, streak = 0, longestDryStreak = 0;

  for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = new Date(year, d.getMonth(), d.getDate() + 1)) {
    const day = isoDay(d);
    const count = (map.get(day) || []).length;
    const future = day > today;
    calendar[d.getMonth()].days.push({ day, count, level: dayLevel(count), future });
    perMonth[d.getMonth()] += count;
    perWeekday[wdIndex(d)] += count;
    if (future) continue;
    countedDays++;
    if (count > 0) { drinkingDays++; streak = 0; } else { streak++; longestDryStreak = Math.max(longestDryStreak, streak); }
  }

  const byDrinkMap = new Map();
  for (const e of es) byDrinkMap.set(drinkLabel(e), (byDrinkMap.get(drinkLabel(e)) || 0) + 1);
  const byDrink = [...byDrinkMap].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

  const count = es.length;
  const maxWd = Math.max(...perWeekday);
  return {
    count,
    ml: sum(es, (e) => e.ml),
    grams: sum(es, gramsOf),
    drinkingDays,
    dryDays: countedDays - drinkingDays,
    longestDryStreak,
    avgPerWeek: countedDays ? Math.round((count / (countedDays / 7)) * 10) / 10 : 0,
    strongestWeekday: count ? WEEKDAYS[perWeekday.indexOf(maxWd)] : null,
    perMonth,
    perWeekday,
    byDrink,
    calendar,
    changeVsPrevYear: prevCount ? Math.round(((count - prevCount) / prevCount) * 100) : null,
  };
}
