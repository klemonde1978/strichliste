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
    await page.waitForFunction((h) => location.hash === `#/${h}`, id);
    await page.waitForSelector(`[data-testid="nav-${id}"][aria-current="page"]`);
  }
});

// ---------- Runner ----------
const only = process.argv[2];
const server = await startServer(0);
const base = process.env.BASE_URL || `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
let failed = 0;
for (const { name, fn } of tests.filter((x) => !only || x.name.includes(only))) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Berlin', locale: 'de-DE', acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  try {
    await page.clock.setFixedTime(NOW);
    await page.goto(base + '#/heute');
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
console.log(failed ? `# fail ${failed}` : `# pass ${tests.length}`);
process.exit(failed ? 1 : 0);
