// Screen „Heute“: schnell eintragen.
import { formatLiters, formatVolume, formatNumber, applyStyle, currentStyle, gramsOf } from '../drinks.js';
import { daySummary, drinkLabel } from '../stats.js';
import { html, mount, timeOf } from './dom.js';
import { icon } from './icons.js';
import { openPicker } from './picker.js';
import { addAndAnnounce } from './actions.js';
import { openStylePicker, styleLabel } from './styles.js';

const DAY = 24 * 3600 * 1000;

export async function render(root, ctx) {
  const day = ctx.today();
  const drinks = await ctx.store.listDrinks({ includeHidden: true });
  const style = currentStyle(ctx.settings);
  const big = applyStyle(drinks.find((d) => d.id === 'bier05'), style);
  const small = applyStyle(drinks.find((d) => d.id === 'bier03'), style);
  const recent = await ctx.store.listEntries(Date.now() - 2 * DAY);
  const s = daySummary(recent, day, ctx.settings.dayStartHour);
  const [y, m, d] = day.split('-').map(Number);
  const dateText = new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const tally = [...s.entries].reverse().map((e, i) => html`<span class="${[e.ml < 500 ? 'small' : '', (i + 1) % 5 === 0 ? 'gap' : ''].join(' ')}"></span>`);

  mount(root, html`
    <header class="head">
      <div><h1 class="title">Strichliste</h1><p class="subtitle">${dateText}</p></div>
      <a class="icon-btn" href="#jahr" aria-label="Jahresauswertung">${icon('chart')}</a>
    </header>

    <section class="card" aria-label="Heute">
      <div class="today-top">
        <div>
          <p class="label">Heute</p>
          <div><span class="big-num num" data-testid="today-count">${s.count}</span><span class="today-unit">${s.count === 1 ? 'Getränk' : 'Getränke'}</span></div>
        </div>
        <div class="today-meta" data-testid="today-volume">
          <span>${formatLiters(s.ml)} l</span>
          <span>${formatNumber(Math.round(s.grams), 0)} g Alkohol</span>
        </div>
      </div>
      <div class="tally" aria-hidden="true">${tally}</div>
    </section>

    <button type="button" class="btn-big" data-testid="add-bier05">${icon('beer', { size: 44, width: 1.8 })}<span>+ ${big.name} ${formatVolume(big.ml)}</span></button>
    <button type="button" class="style-chip" data-testid="style-button" aria-label="Biersorte ändern, aktuell ${styleLabel(style)}">
      <span>Sorte: <b>${styleLabel(style)}</b></span><span class="style-chip-act">ändern ${icon('down', { size: 16 })}</span></button>
    <div class="row2">
      <button type="button" class="btn outline" data-testid="add-bier03">+ ${small.name} ${formatVolume(small.ml)}</button>
      <button type="button" class="btn" data-testid="open-picker">${icon('plus', { size: 18 })}Anderes…</button>
    </div>

    <section>
      <h2 class="label">Heute eingetragen</h2>
      <div class="list" data-testid="today-list">
        ${s.entries.length ? s.entries.map((e) => html`
          <div class="row"><span class="row-main"><span class="row-time">${timeOf(e.ts)}</span>${drinkLabel(e)}</span>
          <span class="row-side">${Math.round(gramsOf(e))} g</span></div>`)
        : html`<p class="empty">Noch nichts eingetragen.</p>`}
      </div>
    </section>`);

  root.querySelector('[data-testid="add-bier05"]').onclick = () => addAndAnnounce(ctx, big);
  root.querySelector('[data-testid="add-bier03"]').onclick = () => addAndAnnounce(ctx, small);
  root.querySelector('[data-testid="open-picker"]').onclick = () => openPicker(ctx);
  root.querySelector('[data-testid="style-button"]').onclick = () => openStylePicker(ctx);
}
