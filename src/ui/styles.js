// Biersorten: Auswahl am Bier-Knopf und Formular zum Anlegen/Bearbeiten.
import { currentStyle, formatNumber, parseDecimal, newId } from '../drinks.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';

export const styleLabel = (s) => `${s.name} · ${formatNumber(s.abv)} %`;

async function saveStyles(ctx, beerStyles, beerStyleId = ctx.settings.beerStyleId) {
  await ctx.store.saveSettings({ ...ctx.settings, beerStyles, beerStyleId });
  await ctx.reloadSettings();
  await ctx.refresh();
}

function sheet(id) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.dataset.testid = id;
  dlg.setAttribute('aria-labelledby', `${id}-title`);
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  return dlg;
}
const head = (id, title) => html`<div class="grabber"></div>
  <div class="head"><h2 class="title" style="font-size:22px" id="${id}-title">${title}</h2>
  <button type="button" class="icon-btn plain" data-act="close" aria-label="Schließen">${icon('close')}</button></div>`;

/** Formular für eine Sorte. Ohne `style`: neue Sorte, die danach ausgewählt ist. */
export function openStyleForm(ctx, style = null, dlg = sheet('style-sheet')) {
  mount(dlg, html`<form class="sheet-inner" method="dialog" novalidate>${head('style-sheet', style ? 'Sorte bearbeiten' : 'Neue Biersorte')}
    <div class="field"><label for="style-name">Name</label>
      <input class="input" id="style-name" data-testid="style-name" maxlength="30" autocomplete="off" value="${style?.name ?? ''}"></div>
    <div class="field"><label for="style-abv">Vol-%</label>
      <input class="input" id="style-abv" data-testid="style-abv" inputmode="decimal" autocomplete="off" value="${style ? formatNumber(style.abv, 2) : ''}"></div>
    <p class="form-error" data-testid="form-error" role="alert"></p>
    <button type="submit" class="btn primary" data-testid="style-save">Speichern</button></form>`);
  const form = dlg.querySelector('form');
  dlg.querySelector('[data-act="close"]').onclick = () => dlg.close();
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const name = form.querySelector('#style-name').value.trim();
    const abv = parseDecimal(form.querySelector('#style-abv').value);
    const err = !name ? 'Bitte einen Namen eingeben.' : abv == null || abv > 100 ? 'Vol-%: bitte eine Zahl zwischen 0 und 100.' : '';
    if (err) { form.querySelector('[data-testid="form-error"]').textContent = err; return; }
    const list = ctx.settings.beerStyles;
    dlg.close();
    if (style) await saveStyles(ctx, list.map((s) => (s.id === style.id ? { ...s, name, abv } : s)));
    else { const s = { id: newId(), name, abv }; await saveStyles(ctx, [...list, s], s.id); }
  };
  if (!dlg.open) dlg.showModal();
  form.querySelector('#style-name').focus();
  return dlg;
}

/** Sortenauswahl unter dem großen Bier-Knopf. */
export function openStylePicker(ctx) {
  const dlg = sheet('style-sheet');
  const cur = currentStyle(ctx.settings);
  mount(dlg, html`<div class="sheet-inner">${head('style-sheet', 'Welches Bier?')}
    <p class="muted" style="margin:0;font-size:14px">Gilt für beide Bier-Knöpfe, bis du wechselst.</p>
    <div class="choice-grid">${ctx.settings.beerStyles.map((s) => html`
      <button type="button" class="choice" data-testid="style-${s.id}" data-id="${s.id}" aria-pressed="${String(s.id === cur.id)}">
        <span style="font-weight:600;font-size:16px">${s.name}</span><small>${formatNumber(s.abv)} % Vol.</small></button>`)}</div>
    <button type="button" class="link" data-testid="style-new">${icon('plus', { size: 18 })}Neue Sorte anlegen</button></div>`);
  dlg.querySelector('[data-act="close"]').onclick = () => dlg.close();
  dlg.querySelectorAll('[data-id]').forEach((b) => {
    b.onclick = async () => { dlg.close(); await saveStyles(ctx, ctx.settings.beerStyles, b.dataset.id); };
  });
  dlg.querySelector('[data-testid="style-new"]').onclick = () => openStyleForm(ctx, null, dlg);
  dlg.showModal();
}

/** Liste der Sorten für den Screen „Getränke“. */
export function styleRows(ctx) {
  const cur = currentStyle(ctx.settings);
  return html`${ctx.settings.beerStyles.map((s) => html`
    <div class="row" data-testid="style-row-${s.id}">
      <span><span style="font-weight:600">${s.name}</span> <span class="row-side">${formatNumber(s.abv)} %${s.id === cur.id ? ' · aktuell' : ''}</span></span>
      <span style="display:flex;flex-shrink:0">
        <button type="button" class="icon-btn plain" data-testid="style-edit-${s.id}" data-style-edit="${s.id}" aria-label="${s.name} bearbeiten">${icon('edit', { size: 20 })}</button>
        <button type="button" class="icon-btn plain" data-testid="style-delete-${s.id}" data-style-delete="${s.id}" aria-label="${s.name} löschen" ${s.id === cur.id ? 'disabled' : ''}>${icon('close', { size: 20 })}</button>
      </span></div>`)}`;
}
export function wireStyleRows(root, ctx) {
  const find = (id) => ctx.settings.beerStyles.find((s) => s.id === id);
  root.querySelectorAll('[data-style-edit]').forEach((b) => { b.onclick = () => openStyleForm(ctx, find(b.dataset.styleEdit)); });
  root.querySelectorAll('[data-style-delete]').forEach((b) => {
    b.onclick = () => saveStyles(ctx, ctx.settings.beerStyles.filter((s) => s.id !== b.dataset.styleDelete));
  });
  root.querySelector('[data-testid="style-add"]').onclick = () => openStyleForm(ctx);
}
