// Erzeugt die App-Icons (PNG) aus einer SVG mit Playwright. Aufruf: node tools/make-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const glass = (scale) => `<g transform="translate(256 256) scale(${scale}) translate(-12 -12.5)" fill="none" stroke="#17181A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
  <path d="M5 8h10v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" fill="#FFFFFF"/><path d="M15 11h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2"/>
  <path d="M5 8a2.5 2.5 0 0 1 2.5-4 3 3 0 0 1 5 0A2.5 2.5 0 0 1 15 8" fill="#FFFFFF"/>
  <path d="M8 12v6M11 12v6" stroke-width="1.2"/></g>`;
const svg = (round, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${round}" fill="#F2B01E"/>${glass(scale)}</svg>`;
const out = [['icon-192.png', 192, svg(96, 15)], ['icon-512.png', 512, svg(96, 15)], ['maskable-512.png', 512, svg(0, 11)], ['apple-touch-icon.png', 180, svg(0, 14)]];
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, s] of out) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0;background:transparent">${s.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
  await p.screenshot({ path: new URL(`../icons/${name}`, import.meta.url).pathname, omitBackground: true });
}
await b.close();
