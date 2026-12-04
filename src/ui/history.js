// Screen „Verlauf“: Woche, Einträge pro Trinktag, bearbeiten.
import { formatLiters, isoDay } from '../drinks.js';
import { weekSummary, daySummary, dayLevel, drinkLabel } from '../stats.js';
import { html, mount, timeOf } from './dom.js';
import { icon } from './icons.js';
import { openPicker } from './picker.js';

let weekOffset = 0; // 0 = aktuelle Woche, -1 = Vorwoche …
const DAY = 24 * 3600 * 1000;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const pad = (n) => String(n).padStart(2, '0');
const localInput = (ts) => { const d = new Date(ts); return `${isoDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export async function render(root, ctx) {
  const today = ctx.today();
  const anchor = parse(today);
  anchor.setDate(anchor.getDate() + weekOffset * 7);
  const anyDay = isoDay(anchor);
  const first = parse(anyDay); first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  const entries = await ctx.store.listEntries(first.getTime() - DAY, first.getTime() + 9 * DAY);
  const h = ctx.settings.dayStartHour;
  const week = weekSummary(entries, anyDay, h, today);
  const n = week.total;
  const start = parse(week.days[0].day).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
  const label = weekOffset === 0 ? 'Diese Woche' : `Woche ab ${start}`;
  const days = week.days.filter((d) => d.count !== null).reverse().map((d) => ({ ...d, s: daySummary(entries, d.day, h) }));
  const title = (day) => {
    const t = parse(day).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '');
    return day === today ? `Heute · ${t}` : t;
  };

  mount(root, html`
    <header><h1 class="title">Verlauf</h1>
      <p class="subtitle" data-testid="week-summary">${label}: ${n} ${n === 1 ? 'Getränk' : 'Getränke'} · ${week.dryDays} ${week.dryDays === 1 ? 'Tag' : 'Tage'} ohne</p></header>
    <section class="card" style="padding:0" aria-label="Woche">
      <div class="head" style="padding:8px 8px 0">
        <button type="button" class="icon-btn plain" data-testid="week-prev" aria-label="Vorige Woche">${icon('left')}</button>
        <span class="muted" style="font-size:14px">${label}</span>
        <button type="button" class="icon-btn plain" data-testid="week-next" aria-label="Nächste Woche" ${weekOffset >= 0 ? 'disabled' : ''}>${icon('right')}</button>
      </div>
      <div class="week">${week.days.map((d) => html`
        <div class="week-day" data-testid="week-day-${d.day}"><span>${d.weekday}</span>
          <span class="dot ${d.count === null ? 'future' : 'l' + dayLevel(d.count)} ${d.day === today ? 'today' : ''}"
            aria-label="${d.count === null ? 'noch offen' : d.count + ' Getränke'}">${d.count ?? ''}</span>
          <span>${parse(d.day).getDate()}</span></div>`)}</div>
    </section>
    ${days.map((d) => html`
      <section data-testid="history-day-${d.day}">
        <div class="head" style="padding-bottom:4px"><h2 class="label">${title(d.day)}</h2>
          <span class="muted" style="font-size:13px">${d.s.count ? `${d.s.count} · ${formatLiters(d.s.ml)} l` : '0'}</span></div>
        <div class="list">${d.s.count ? d.s.entries.map((e) => html`
          <button type="button" class="row" data-testid="history-entry-${e.id}" data-id="${e.id}">
            <span class="row-main"><span class="row-time">${timeOf(e.ts)}</span>${drinkLabel(e)}</span>${icon('right', { size: 18, color: '#9A9C95' })}</button>`)
          : html`<p class="empty">Kein Getränk – alkoholfreier Tag</p>`}</div>
      </section>`)}
    <button type="button" class="fab" data-testid="history-add">${icon('plus', { size: 20 })}Nachtragen</button>`);

  root.querySelector('[data-testid="week-prev"]').onclick = () => { weekOffset--; ctx.refresh(); };
  root.querySelector('[data-testid="week-next"]').onclick = () => { if (weekOffset < 0) { weekOffset++; ctx.refresh(); } };
  root.querySelector('[data-testid="history-add"]').onclick = () => openPicker(ctx, { when: 'custom' });
  root.querySelectorAll('[data-id]').forEach((b) => {
    b.onclick = () => editEntry(ctx, entries.find((e) => e.id === b.dataset.id));
  });
}

async function editEntry(ctx, entry) {
  const drinks = await ctx.store.listDrinks();
  const options = drinks.some((d) => d.id === entry.drinkId) ? drinks : [{ id: entry.drinkId, name: entry.name, ml: entry.ml }, ...drinks];
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.dataset.testid = 'entry-dialog';
  dlg.setAttribute('aria-labelledby', 'entry-title');
  mount(dlg, html`<form class="sheet-inner" method="dialog" novalidate>
    <div class="grabber"></div>
    <div class="head"><h2 class="title" style="font-size:22px" id="entry-title">Eintrag bearbeiten</h2>
      <button type="button" class="icon-btn plain" data-act="close" aria-label="Schließen">${icon('close')}</button></div>
    <div class="field"><label for="entry-drink">Getränk</label>
      <select class="input" id="entry-drink" data-testid="entry-edit-drink">${options.map((d) => html`
        <option value="${d.id}" ${d.id === entry.drinkId ? 'selected' : ''}>${drinkLabel(d)}</option>`)}</select></div>
    <div class="field"><label for="entry-time">Zeit</label>
      <input class="input" type="datetime-local" id="entry-time" data-testid="entry-edit-time" value="${localInput(entry.ts)}"></div>
    <p class="form-error" data-testid="form-error" role="alert"></p>
    <div class="row2"><button type="button" class="btn danger" data-testid="entry-delete">Löschen</button>
      <button type="submit" class="btn primary" data-testid="entry-save">Speichern</button></div>
  </form>`);
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  const form = dlg.querySelector('form');
  dlg.querySelector('[data-act="close"]').onclick = () => dlg.close();
  dlg.querySelector('[data-testid="entry-delete"]').onclick = async () => {
    dlg.close();
    await ctx.store.deleteEntry(entry.id);
    ctx.showSnack(`${drinkLabel(entry)} gelöscht`, async () => { await ctx.store.restoreEntry(entry); await ctx.refresh(); });
    await ctx.refresh();
  };
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const v = form.querySelector('#entry-time').value;
    const ts = new Date(v).getTime();
    if (!v || !Number.isFinite(ts)) { form.querySelector('[data-testid="form-error"]').textContent = 'Bitte Datum und Uhrzeit angeben.'; return; }
    const id = form.querySelector('#entry-drink').value;
    const d = drinks.find((x) => x.id === id);
    const updated = d && id !== entry.drinkId ? { ...entry, ts, drinkId: d.id, name: d.name, ml: d.ml, abv: d.abv } : { ...entry, ts };
    dlg.close();
    await ctx.store.updateEntry(updated);
    await ctx.refresh();
  };
  dlg.showModal();
}
