import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DRINKS, gramsOf, drinkDay, formatLiters, formatVolume, parseDecimal, newId } from '../src/drinks.js';

const t = (...a) => new Date(...a).getTime();

test('gramsOf: 0,5 l Bier 5 % ≈ 19,725 g', () => {
  assert.equal(Math.round(gramsOf({ ml: 500, abv: 5 }) * 1000) / 1000, 19.725);
});
test('gramsOf: alkoholfrei = 0', () => assert.equal(gramsOf({ ml: 500, abv: 0 }), 0));

test('drinkDay: 1:30 Neujahr zählt zum 31.12. Vorjahr', () => assert.equal(drinkDay(t(2027, 0, 1, 1, 30)), '2026-12-31'));
test('drinkDay: 05:00 beginnt den neuen Tag', () => assert.equal(drinkDay(t(2026, 11, 3, 5, 0)), '2026-12-03'));
test('drinkDay: 04:59 gehört zum Vortag', () => assert.equal(drinkDay(t(2026, 11, 3, 4, 59)), '2026-12-02'));
test('drinkDay: Sommerzeit-Umstellung', () => assert.equal(drinkDay(t(2026, 2, 29, 3, 30)), '2026-03-28'));
test('drinkDay: Winterzeit-Umstellung', () => assert.equal(drinkDay(t(2026, 9, 25, 2, 30)), '2026-10-24'));
test('drinkDay: Grenze 0 = Kalendertag', () => assert.equal(drinkDay(t(2026, 11, 3, 1, 0), 0), '2026-12-03'));

test('formatLiters / formatVolume', () => {
  assert.equal(formatLiters(1300), '1,3');
  assert.equal(formatVolume(500), '0,5 l');
  assert.equal(formatVolume(20), '2 cl');
});

test('parseDecimal', () => {
  assert.equal(parseDecimal('4,9'), 4.9);
  assert.equal(parseDecimal('0.33'), 0.33);
  assert.equal(parseDecimal('abc'), null);
  assert.equal(parseDecimal(''), null);
  assert.equal(parseDecimal('4,9x'), null);
});

test('DEFAULT_DRINKS', () => {
  assert.equal(DEFAULT_DRINKS.length, 8);
  assert.deepEqual([DEFAULT_DRINKS[0].id, DEFAULT_DRINKS[0].ml, DEFAULT_DRINKS[0].abv], ['bier05', 500, 5]);
  assert.ok(DEFAULT_DRINKS.every((d) => d.builtin && !d.hidden));
});

test('newId liefert eindeutige Strings', () => assert.notEqual(newId(), newId()));

import { DEFAULT_BEER_STYLES, applyStyle, currentStyle } from '../src/drinks.js';

test('Biersorten: Vorgaben und applyStyle', () => {
  assert.equal(DEFAULT_BEER_STYLES[0].id, 'bier');
  assert.equal(DEFAULT_BEER_STYLES[0].abv, 5);
  const weizen = DEFAULT_BEER_STYLES.find((s) => s.id === 'weizen');
  assert.equal(weizen.abv, 5.4);
  const bier05 = DEFAULT_DRINKS[0];
  const wein = DEFAULT_DRINKS.find((d) => d.id === 'wein');
  assert.deepEqual([applyStyle(bier05, weizen).name, applyStyle(bier05, weizen).abv, applyStyle(bier05, weizen).ml], ['Weizen', 5.4, 500]);
  assert.equal(applyStyle(wein, weizen), wein);
  assert.equal(currentStyle({ beerStyleId: 'weizen', beerStyles: DEFAULT_BEER_STYLES }).name, 'Weizen');
  assert.equal(currentStyle({ beerStyleId: 'weg', beerStyles: DEFAULT_BEER_STYLES }).id, 'bier');
});
