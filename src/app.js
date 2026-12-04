// Start, Router, Snackbar.
import { openStore } from './store.js';
import { drinkDay } from './drinks.js';
import { $$, mount, html } from './ui/dom.js';
import { icon } from './ui/icons.js';
import * as today from './ui/today.js';
import * as history from './ui/history.js';
import * as year from './ui/year.js';
import * as settings from './ui/settings.js';

const routes = { heute: today, verlauf: history, jahr: year, getraenke: settings };

const root = document.getElementById('app');
let snackTimer;

function showSnack(text, undo, label = 'Rückgängig') {
  const el = document.getElementById('snack');
  const btn = document.getElementById('snack-undo');
  document.getElementById('snack-text').textContent = text;
  btn.textContent = label;
  btn.hidden = !undo;
  btn.onclick = undo ? async () => { el.hidden = true; await undo(); } : null;
  el.hidden = false;
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => { el.hidden = true; }, 5000);
}

async function start() {
  const store = await openStore();
  const ctx = {
    store,
    settings: await store.getSettings(),
    today: () => drinkDay(Date.now(), ctx.settings.dayStartHour),
    navigate: (hash) => { location.hash = hash; },
    showSnack,
    refresh: () => render(),
    async reloadSettings() { ctx.settings = await store.getSettings(); },
  };

  $$(document, '[data-icon]').forEach((el) => { el.innerHTML = String(icon(el.dataset.icon)); });

  async function render() {
    const name = (location.hash.match(/^#\/?(\w+)/) || [])[1]; // #heute (alt: #/heute)
    const route = routes[name] ? name : 'heute';
    $$(document, '.tabbar a').forEach((a) => (a.dataset.route === route ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    await routes[route].render(root, ctx);
    document.body.dataset.ready = '1';
  }
  setupOffline();
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  await render();
}

function setupOffline() {
  navigator.storage?.persist?.().catch(() => {});
  if (!('serviceWorker' in navigator) || window.STRICHLISTE_EMBEDDED) return; // eingebettet (Claude-Link): kein Offline-Modus
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showSnack('Neue Version verfügbar', () => location.reload(), 'Neu laden');
  });
  navigator.serviceWorker.register('sw.js').catch(() => {}); // z. B. in eingebetteten Vorschauen nicht verfügbar
}

start().catch((e) => {
  mount(root, html`<h1 class="title">Fehler</h1><p>${e.message}</p><p class="muted">Bitte die Seite neu laden. Im privaten Modus funktioniert der Speicher evtl. nicht.</p>`);
  console.error(e);
});
