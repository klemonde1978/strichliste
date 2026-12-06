import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('Service Worker cacht jede Datei unter src/', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = (dir) => readdirSync(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`./${dir}/${e.name}`]));
  for (const f of files('src')) assert.ok(sw.includes(`'${f}'`), `${f} fehlt in sw.js`);
});

test('SW räumt nur eigene Caches auf (andere Apps unter derselben Adresse bleiben)', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /k\.startsWith\('strichliste-'\) && k !== CACHE/);
});
