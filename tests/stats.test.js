import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayLevel, daySummary, weekSummary, yearStats } from '../src/stats.js';

let n = 0;
const BIER = { drinkId: 'bier05', name: 'Bier', ml: 500, abv: 5 };
const WEIN = { drinkId: 'wein', name: 'Wein', ml: 200, abv: 12 };
const e = (y, m, d, h = 20, mi = 0, drink = BIER) => ({ id: `e${n++}`, ts: new Date(y, m - 1, d, h, mi).getTime(), ...drink });

test('dayLevel', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(dayLevel), [0, 1, 2, 3, 3, 4, 4]);
});

test('Silvesternacht 01:30 zählt im alten Jahr', () => {
  const es = [e(2027, 1, 1, 1, 30)];
  assert.equal(yearStats(es, 2026, 5, '2027-01-05').count, 1);
  assert.equal(yearStats(es, 2027, 5, '2027-01-05').count, 0);
});

test('laufendes Jahr zählt Tage nur bis heute', () => {
  const s = yearStats([e(2026, 3, 1), e(2026, 3, 1, 22), e(2026, 6, 5)], 2026, 5, '2026-12-03');
  assert.equal(s.count, 3);
  assert.equal(s.drinkingDays, 2);
  assert.equal(s.dryDays, 335);
  assert.equal(s.ml, 1500);
});

test('leeres vergangenes Jahr: keine NaN', () => {
  const s = yearStats([], 2025, 5, '2026-12-03');
  assert.equal(s.count, 0);
  assert.equal(s.dryDays, 365);
  assert.equal(s.avgPerWeek, 0);
  assert.equal(s.strongestWeekday, null);
  assert.equal(s.changeVsPrevYear, null);
  assert.equal(s.longestDryStreak, 365);
});

test('Schaltjahr 2028 hat 366 Tage', () => {
  assert.equal(yearStats([], 2028, 5, '2029-01-01').dryDays, 366);
});

test('Veränderung zum Vorjahr', () => {
  const prev = Array.from({ length: 10 }, () => e(2025, 5, 1));
  const cur = Array.from({ length: 12 }, () => e(2026, 5, 1));
  assert.equal(yearStats([...prev, ...cur], 2026, 5, '2026-12-03').changeVsPrevYear, 20);
});

test('längste Pause', () => {
  const s = yearStats([e(2026, 1, 1), e(2026, 1, 20)], 2026, 5, '2026-01-25');
  assert.equal(s.longestDryStreak, 18);
});

test('perMonth, perWeekday, strongestWeekday, byDrink', () => {
  const es = [e(2026, 12, 4, 23), e(2026, 12, 4, 23, 30), e(2026, 3, 2, 20, 0, WEIN)];
  const s = yearStats(es, 2026, 5, '2026-12-31');
  assert.equal(s.perMonth.reduce((a, b) => a + b, 0), s.count);
  assert.equal(s.perMonth[11], 2);
  assert.equal(s.perWeekday[4], 2); // Fr 04.12.2026
  assert.equal(s.perWeekday[0], 1); // Mo 02.03.2026
  assert.equal(s.strongestWeekday, 'Fr');
  assert.deepEqual(s.byDrink, [{ name: 'Bier 0,5 l', count: 2 }, { name: 'Wein 0,2 l', count: 1 }]);
});

test('Kalender: 12 Monate, Februar 28 Tage, Zukunft markiert', () => {
  const s = yearStats([e(2026, 12, 3)], 2026, 5, '2026-12-03');
  assert.equal(s.calendar.length, 12);
  assert.equal(s.calendar[1].days.length, 28);
  const dec = s.calendar[11].days;
  assert.equal(dec[2].count, 1);
  assert.equal(dec[2].level, 1);
  assert.equal(dec[2].future, false);
  assert.equal(dec[3].future, true);
});

test('Zeitumstellung: Nacht bleibt ein Trinktag, März hat 31 Tage', () => {
  const s = yearStats([e(2026, 3, 28, 22), e(2026, 3, 29, 3, 30)], 2026, 5, '2026-12-31');
  assert.equal(s.calendar[2].days.length, 31);
  assert.equal(s.calendar[2].days[27].count, 2);
  assert.equal(s.drinkingDays, 1);
});

test('daySummary: neueste zuerst, Summen', () => {
  const es = [e(2026, 12, 3, 20), e(2026, 12, 3, 22), e(2026, 12, 4, 1), e(2026, 12, 2, 20)];
  const s = daySummary(es, '2026-12-03', 5);
  assert.equal(s.count, 3);
  assert.equal(s.ml, 1500);
  assert.equal(new Date(s.entries[0].ts).getHours(), 1);
  assert.ok(s.grams > 59 && s.grams < 60);
});

test('weekSummary: Mo–So, Zukunft null, Tage ohne', () => {
  const w = weekSummary([e(2026, 12, 1), e(2026, 12, 3), e(2026, 12, 3)], '2026-12-03', 5, '2026-12-03');
  assert.deepEqual(w.days.map((d) => d.weekday), ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
  assert.equal(w.days[0].day, '2026-11-30');
  assert.deepEqual(w.days.map((d) => d.count), [0, 1, 0, 2, null, null, null]);
  assert.equal(w.total, 3);
  assert.equal(w.dryDays, 2);
});

test('Vorjahresvergleich im laufenden Jahr: gleicher Zeitraum', () => {
  const es = [e(2025, 1, 10), e(2025, 11, 30), e(2026, 1, 5)];
  assert.equal(yearStats(es, 2026, 5, '2026-06-01').changeVsPrevYear, 0);
});
