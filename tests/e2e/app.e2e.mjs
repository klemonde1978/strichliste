// End-to-End-Tests mit Playwright (Chromium). Aufruf: npm run e2e
import { createRequire } from 'node:module';
import { startServer } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const tests = [];
const t = (name, fn) => tests.push({ name, fn });
const NOW = new Date('2026-12-03T20:00:00+01:00'); // Donnerstag, 20:00 Berlin

async function expectText(page, id, expected, { contains = false, timeout = 3000 } = {}) {
  const loc = page.getByTestId(id).first();
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    last = (await loc.textContent({ timeout: 200 }).catch(() => null))?.replace(/\s+/g, ' ').trim();
    if (last != null && (contains ? last.includes(expected) : last === expected)) return;
    await page.waitForTimeout(50);
  }
  throw new Error(`${id}: erwartet ${contains ? 'enthält ' : ''}"${expected}", war "${last}"`);
}
async function expectAttr(page, id, attr, expected) {
  const v = await page.getByTestId(id).first().getAttribute(attr);
  if (v !== expected) throw new Error(`${id}[${attr}]: erwartet "${expected}", war "${v}"`);
}
const click = (page, id) => page.getByTestId(id).first().click();
const reloadApp = async (page) => { await page.reload(); await page.waitForSelector('body[data-ready="1"]'); };

// ---------- Task 4: Heute ----------
t('Heute: Zähler, Snackbar, Rückgängig, Speichern', async (page) => {
  await expectText(page, 'today-count', '0');
  await click(page, 'add-bier05');
  await expectText(page, 'today-count', '1');
  await expectText(page, 'snack', 'Bier 0,5 l eingetragen', { contains: true });
  await click(page, 'add-bier03');
  await expectText(page, 'today-count', '2');
  await expectText(page, 'today-volume', '0,8 l', { contains: true });
  await click(page, 'snack-undo');
  await expectText(page, 'today-count', '1');
  await reloadApp(page);
  await expectText(page, 'today-count', '1');
  await expectText(page, 'today-list', '20:00', { contains: true });
});

t('Navigation zwischen Screens', async (page) => {
  for (const id of ['verlauf', 'jahr', 'getraenke', 'heute']) {
    await click(page, `nav-${id}`);
    await page.waitForFunction((h) => location.hash === `#${h}`, id);
    await page.waitForSelector(`[data-testid="nav-${id}"][aria-current="page"]`);
  }
});

// ---------- Task 5: Anderes Getränk ----------
t('Picker: Wein eintragen', async (page) => {
  await click(page, 'open-picker');
  await click(page, 'pick-wein');
  await expectText(page, 'picker-submit', 'Wein 0,2 l eintragen');
  await click(page, 'picker-submit');
  await expectText(page, 'today-count', '1');
  await expectText(page, 'today-list', 'Wein 0,2 l', { contains: true });
});

t('Picker: Gestern Abend zählt nicht für heute', async (page) => {
  await click(page, 'open-picker');
  await click(page, 'pick-bier05');
  await click(page, 'when-yesterday');
  await click(page, 'picker-submit');
  await expectText(page, 'snack', 'eingetragen', { contains: true });
  await expectText(page, 'today-count', '0');
});

t('Picker: eigenes Getränk mit Komma-Eingabe', async (page) => {
  await click(page, 'open-picker');
  await click(page, 'new-drink');
  await page.getByTestId('new-drink-name').fill('Helles');
  await page.getByTestId('new-drink-amount').fill('0,33');
  await page.getByTestId('new-drink-unit').selectOption('l');
  await page.getByTestId('new-drink-abv').fill('4,9');
  await click(page, 'new-drink-save');
  await expectText(page, 'picker-submit', 'Helles 0,33 l eintragen');
  await click(page, 'picker-submit');
  await expectText(page, 'today-list', 'Helles 0,33 l', { contains: true });
  await click(page, 'open-picker');
  await expectText(page, 'picker', 'Helles', { contains: true });
});

t('Picker: ungültige Eingabe wird abgelehnt', async (page) => {
  await click(page, 'open-picker');
  const before = await page.locator('[data-testid^="pick-"]').count();
  await click(page, 'new-drink');
  await page.getByTestId('new-drink-name').fill('Test');
  await page.getByTestId('new-drink-amount').fill('500');
  await page.getByTestId('new-drink-abv').fill('abc');
  await click(page, 'new-drink-save');
  await expectText(page, 'form-error', 'Vol-%', { contains: true });
  await page.keyboard.press('Escape');
  await click(page, 'open-picker');
  if ((await page.locator('[data-testid^="pick-"]').count()) !== before) throw new Error('Getränk wurde trotzdem gespeichert');
});

t('Picker: Schließen ohne Eintrag', async (page) => {
  await click(page, 'open-picker');
  await page.waitForSelector('[data-testid="picker"][open]');
  await expectAttr(page, 'pick-bier05', 'aria-pressed', 'true');
  await expectAttr(page, 'pick-wein', 'aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-testid="picker"]', { state: 'hidden' });
  await click(page, 'open-picker');
  await click(page, 'picker-close');
  await page.waitForSelector('[data-testid="picker"]', { state: 'hidden' });
  await expectText(page, 'today-count', '0');
});

// ---------- Task 6: Verlauf ----------
async function seed(page, list) {
  // list: [[isoLocal, drinkId], ...] – direkt über die App-Datenbank eintragen
  await page.evaluate(async (items) => {
    const { openStore } = await import('./src/store.js');
    const s = await openStore();
    const drinks = await s.listDrinks({ includeHidden: true });
    for (const [when, id] of items) await s.addEntry(drinks.find((d) => d.id === id), new Date(when).getTime());
  }, list);
  await reloadApp(page);
}

t('Verlauf: Gestern-Abend-Eintrag und alkoholfreier Tag', async (page) => {
  await click(page, 'open-picker');
  await click(page, 'when-yesterday');
  await click(page, 'picker-submit');
  await click(page, 'nav-verlauf');
  await expectText(page, 'history-day-2026-12-02', '21:00', { contains: true });
  await expectText(page, 'history-day-2026-12-01', 'alkoholfreier Tag', { contains: true });
  await expectText(page, 'week-day-2026-12-02', '1', { contains: true });
  await expectText(page, 'week-summary', 'Diese Woche: 1 Getränk · 3 Tage ohne');
});

t('Verlauf: bearbeiten, löschen, rückgängig', async (page) => {
  await seed(page, [['2026-12-03T19:00', 'bier05']]);
  await click(page, 'nav-verlauf');
  await page.locator('[data-testid^="history-entry-"]').first().click();
  await page.getByTestId('entry-edit-time').fill('2026-12-03T18:15');
  await click(page, 'entry-save');
  await expectText(page, 'history-day-2026-12-03', '18:15', { contains: true });
  await page.locator('[data-testid^="history-entry-"]').first().click();
  await click(page, 'entry-delete');
  await expectText(page, 'history-day-2026-12-03', 'alkoholfreier Tag', { contains: true });
  await click(page, 'snack-undo');
  await expectText(page, 'history-day-2026-12-03', '18:15', { contains: true });
});

t('Verlauf: Wochen blättern', async (page) => {
  await click(page, 'nav-verlauf');
  await page.waitForSelector('[data-testid="week-next"][disabled]');
  await click(page, 'week-prev');
  await page.waitForSelector('[data-testid="week-day-2026-11-23"]');
  await click(page, 'week-next');
  await page.waitForSelector('[data-testid="week-day-2026-11-30"]');
});

t('Verlauf: Nachtragen öffnet Zeitwahl', async (page) => {
  await click(page, 'nav-verlauf');
  await click(page, 'history-add');
  await page.waitForSelector('[data-testid="when-input"]');
});

// ---------- Task 7: Jahr ----------
t('Jahr: Zahlen, Vorjahresvergleich, Blättern, leeres Jahr', async (page) => {
  await seed(page, [['2025-05-01T20:00', 'bier05'], ['2025-05-01T21:00', 'bier05'],
    ['2026-03-01T20:00', 'bier05'], ['2026-06-05T20:00', 'wein'], ['2026-12-01T20:00', 'bier03']]);
  await click(page, 'nav-jahr');
  await expectText(page, 'year-title', 'Jahr 2026');
  await expectText(page, 'year-count', '3');
  await expectText(page, 'year-change', '+50 % ggü. 2025');
  await expectText(page, 'kpi-drinking-days', '3', { contains: true });
  await expectText(page, 'kpi-dry-days', '334', { contains: true });
  await expectText(page, 'year-by-drink', 'Wein 0,2 l', { contains: true });
  await page.waitForSelector('[data-testid="year-next"][disabled]');
  const rows = await page.locator('[data-testid="year-calendar"] .cal-row').count();
  if (rows !== 12) throw new Error(`Kalender hat ${rows} Zeilen`);
  await click(page, 'year-prev');
  await expectText(page, 'year-title', 'Jahr 2025');
  await expectText(page, 'year-count', '2');
  await expectText(page, 'year-change', '—', { contains: true });
  await click(page, 'year-prev');
  await expectText(page, 'year-title', 'Jahr 2024');
  await expectText(page, 'kpi-dry-days', '366', { contains: true });
  if ((await page.content()).includes('NaN')) throw new Error('NaN auf der Seite');
  if ((await page.content()).includes('Infinity')) throw new Error('Infinity auf der Seite');
});

// ---------- Task 8: Getränke & Einstellungen ----------
const pickOrder = (page) => page.locator('[data-testid^="pick-"]').evaluateAll((els) => els.map((e) => e.dataset.testid.slice(5)));

t('Einstellungen: ausblenden, sortieren, bearbeiten', async (page) => {
  await seed(page, [['2026-12-03T19:00', 'sekt']]);
  await click(page, 'nav-getraenke');
  await click(page, 'drink-hide-sekt');
  await click(page, 'drink-up-wein');
  await click(page, 'drink-edit-radler');
  await page.getByTestId('new-drink-abv').fill('3');
  await click(page, 'drink-save');
  await click(page, 'nav-heute');
  await click(page, 'open-picker');
  const order = await pickOrder(page);
  if (order.includes('sekt')) throw new Error('Sekt noch sichtbar');
  if (order.indexOf('wein') > order.indexOf('radler')) throw new Error('Reihenfolge falsch: ' + order.join(','));
  await expectText(page, 'pick-radler', '3 %', { contains: true });
  await page.keyboard.press('Escape');
  await click(page, 'nav-verlauf');
  await expectText(page, 'history-day-2026-12-03', 'Sekt', { contains: true });
});

t('Einstellungen: Trinktag-Grenze', async (page) => {
  await seed(page, [['2026-12-03T01:00', 'bier05']]);
  await click(page, 'nav-verlauf');
  await expectText(page, 'history-day-2026-12-02', '01:00', { contains: true });
  await click(page, 'nav-getraenke');
  await page.getByTestId('daystart-select').selectOption('0');
  await click(page, 'nav-verlauf');
  await expectText(page, 'history-day-2026-12-03', '01:00', { contains: true });
});

t('Einstellungen: Backup exportieren und wieder importieren, CSV', async (page) => {
  await seed(page, [['2026-12-03T19:00', 'bier05'], ['2026-12-02T19:00', 'wein']]);
  await click(page, 'nav-getraenke');
  const [dl] = await Promise.all([page.waitForEvent('download'), click(page, 'backup-export')]);
  if (dl.suggestedFilename() !== 'strichliste-backup-2026-12-03.json') throw new Error('Dateiname: ' + dl.suggestedFilename());
  const path = await dl.path();
  await page.getByTestId('backup-import').setInputFiles(path);
  await expectText(page, 'import-result', '0 neu, 2 schon vorhanden', { contains: true });
  const [csv] = await Promise.all([page.waitForEvent('download'), click(page, 'csv-export')]);
  if (csv.suggestedFilename() !== 'strichliste-export-2026-12-03.csv') throw new Error('CSV-Name: ' + csv.suggestedFilename());
});

t('Einstellungen: kaputtes Backup', async (page) => {
  await click(page, 'nav-getraenke');
  await page.getByTestId('backup-import').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{kaputt') });
  await expectText(page, 'import-result', 'kein gültiges', { contains: true });
});

// ---------- Task 9: PWA ----------
t('PWA: Manifest, iOS-Tags, Service Worker, offline', async (page, { context, base }) => {
  const m = await page.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
  if (m.name !== 'Strichliste' || m.display !== 'standalone' || m.start_url !== './#heute') throw new Error('Manifest: ' + JSON.stringify(m));
  const sizes = m.icons.map((i) => `${i.sizes}${i.purpose === 'maskable' ? 'm' : ''}`).sort().join(',');
  if (sizes !== '192x192,512x512,512x512m') throw new Error('Icons: ' + sizes);
  for (const i of m.icons) { const r = await page.request.get(new URL(i.src, base).href); if (!r.ok()) throw new Error('Icon fehlt: ' + i.src); }
  const apple = await page.getAttribute('link[rel="apple-touch-icon"]', 'href');
  if (!(await page.request.get(new URL(apple, base).href)).ok()) throw new Error('apple-touch-icon fehlt');
  if (!(await page.getAttribute('meta[name="viewport"]', 'content')).includes('viewport-fit=cover')) throw new Error('viewport-fit fehlt');
  if ((await page.getAttribute('meta[name="apple-mobile-web-app-title"]', 'content')) !== 'Strichliste') throw new Error('apple title fehlt');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await reloadApp(page);
  await click(page, 'add-bier05');
  await expectText(page, 'today-count', '1');
  await click(page, 'nav-jahr');
  await expectText(page, 'year-count', '1');
  await context.setOffline(false);
});

// ---------- Task 11: Biersorten ----------
t('Sorte: wählen, eintragen, bleibt gemerkt, Picker und Jahr', async (page) => {
  await expectText(page, 'style-button', 'Bier · 5 %', { contains: true });
  await click(page, 'style-button');
  await page.waitForSelector('[data-testid="style-sheet"][open]');
  await click(page, 'style-weizen');
  await expectText(page, 'add-bier05', '+ Weizen 0,5 l');
  await expectText(page, 'add-bier03', '+ Weizen 0,3 l');
  await expectText(page, 'style-button', 'Weizen · 5,4 %', { contains: true });
  await click(page, 'add-bier05');
  await expectText(page, 'today-list', 'Weizen 0,5 l', { contains: true });
  await expectText(page, 'today-volume', '21 g', { contains: true });
  await reloadApp(page);
  await expectText(page, 'add-bier05', '+ Weizen 0,5 l');
  await click(page, 'open-picker');
  await expectText(page, 'pick-bier05', 'Weizen', { contains: true });
  await page.keyboard.press('Escape');
  await click(page, 'nav-jahr');
  await expectText(page, 'year-by-drink', 'Weizen 0,5 l', { contains: true });
});

t('Sorte: neue Sorte anlegen, ungültige Vol-% abgelehnt', async (page) => {
  await click(page, 'style-button');
  await click(page, 'style-new');
  await page.getByTestId('style-name').fill('Kölsch');
  await page.getByTestId('style-abv').fill('viel');
  await click(page, 'style-save');
  await expectText(page, 'form-error', 'Vol-%', { contains: true });
  await page.getByTestId('style-abv').fill('4,8');
  await click(page, 'style-save');
  await expectText(page, 'add-bier03', '+ Kölsch 0,3 l');
  await expectText(page, 'style-button', 'Kölsch · 4,8 %', { contains: true });
});

t('Sorte: in Getränke bearbeiten und löschen', async (page) => {
  await click(page, 'nav-getraenke');
  await click(page, 'style-edit-pils');
  await page.getByTestId('style-abv').fill('5,1');
  await click(page, 'style-save');
  await expectText(page, 'style-row-pils', '5,1 %', { contains: true });
  await click(page, 'style-delete-ipa');
  await page.waitForSelector('[data-testid="style-row-ipa"]', { state: 'detached' });
  await page.waitForSelector('[data-testid="style-delete-bier"][disabled]');
});

// ---------- Task 10: Claude-Artifact ----------
t('Artifact: Backup über claude.use("downloads")', async (page) => {
  await page.evaluate(() => {
    window.__saved = [];
    window.claude = { use: async (n) => (n === 'downloads' ? { save: async (r) => { window.__saved.push(r); return { status: 'saved' }; } } : null) };
  });
  await click(page, 'nav-getraenke');
  await click(page, 'backup-export');
  await page.waitForFunction(() => window.__saved.length === 1);
  const r = await page.evaluate(() => ({ name: window.__saved[0].filename, ok: JSON.parse(window.__saved[0].data).app }));
  if (r.name !== 'strichliste-backup-2026-12-03.json' || r.ok !== 'strichliste') throw new Error(JSON.stringify(r));
  await expectText(page, 'import-result', 'gesichert', { contains: true });
});

// ---------- Runner ----------
const only = process.argv[2]?.split('|');
const server = await startServer(0);
const base = process.env.BASE_URL || `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
let failed = 0;
const run = tests.filter((x) => !only || only.some((o) => x.name.includes(o)));
for (const { name, fn } of run) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Berlin', locale: 'de-DE', acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  try {
    await page.clock.setFixedTime(NOW);
    await page.goto(base + (process.env.APP_PATH || '') + '#heute');
    await page.waitForSelector('body[data-ready="1"]', { timeout: 5000 });
    await fn(page, { context, base });
    if (errors.length) throw new Error('Konsolenfehler: ' + errors.join(' | '));
    console.log(`ok - ${name}`);
  } catch (e) {
    failed++;
    console.log(`not ok - ${name}\n    ${e.message.split('\n')[0]}`);
  }
  await context.close();
}
await browser.close();
server.close();
console.log(failed ? `# fail ${failed}` : `# pass ${run.length}`);
process.exit(failed ? 1 : 0);
