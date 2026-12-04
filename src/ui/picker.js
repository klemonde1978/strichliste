// Sheet „Anderes Getränk“ inkl. Formular für eigene Getränke und Nachtragen.
import { formatVolume, formatNumber, gramsOf, parseDecimal, newId, isoDay, applyStyle, currentStyle } from '../drinks.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';
import { addAndAnnounce } from './actions.js';

const UNITS = { ml: 1, cl: 10, l: 1000 };
const pad = (n) => String(n).padStart(2, '0');
const localInput = (d) => `${isoDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const meta = (d) => `${formatVolume(d.ml)} · ${formatNumber(d.abv)} % · ${Math.round(gramsOf(d))} g`;

/** Formularfelder für ein Getränk (auch für „Getränke verwalten“). */
export function drinkFields(drink = {}) {
  const unit = drink.ml >= 100 ? 'l' : drink.ml ? 'cl' : 'ml';
  const amount = drink.ml ? formatNumber(drink.ml / UNITS[unit], 3).replace(/\./g, '') : '';
  return html`
    <div class="field"><label for="df-name">Name</label>
      <input class="input" id="df-name" data-testid="new-drink-name" maxlength="30" autocomplete="off" value="${drink.name ?? ''}"></div>
    <div class="field"><label for="df-amount">Menge</label>
      <div class="input-row">
        <input class="input" id="df-amount" data-testid="new-drink-amount" inputmode="decimal" autocomplete="off" value="${amount}">
        <select class="input" style="width: 96px" aria-label="Einheit" data-testid="new-drink-unit" id="df-unit">
          ${Object.keys(UNITS).map((u) => html`<option value="${u}" ${u === (drink.ml ? unit : 'ml') ? 'selected' : ''}>${u}</option>`)}
        </select>
      </div></div>
    <div class="field"><label for="df-abv">Vol-%</label>
      <input class="input" id="df-abv" data-testid="new-drink-abv" inputmode="decimal" autocomplete="off" value="${drink.abv != null ? formatNumber(drink.abv, 2) : ''}"></div>
    <p class="form-error" data-testid="form-error" role="alert"></p>`;
}

/** Liest und prüft das Formular. Gibt {name, ml, abv} oder {error} zurück. */
export function readDrinkFields(root) {
  const name = root.querySelector('#df-name').value.trim();
  const amount = parseDecimal(root.querySelector('#df-amount').value);
  const abv = parseDecimal(root.querySelector('#df-abv').value);
  if (!name) return { error: 'Bitte einen Namen eingeben.' };
  const ml = amount == null ? null : Math.round(amount * UNITS[root.querySelector('#df-unit').value]);
  if (ml == null || ml < 1 || ml > 5000) return { error: 'Menge: bitte eine Zahl zwischen 1 ml und 5 l.' };
  if (abv == null || abv > 100) return { error: 'Vol-%: bitte eine Zahl zwischen 0 und 100.' };
  return { name, ml, abv };
}

function yesterdayEvening(ctx) {
  const [y, m, d] = ctx.today().split('-').map(Number);
  return new Date(y, m - 1, d - 1, 21, 0).getTime();
}

export function openPicker(ctx, { when = 'now' } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.dataset.testid = 'picker';
  dlg.setAttribute('aria-labelledby', 'picker-title');
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  const state = { sel: 'bier05', when, custom: localInput(new Date()), mode: 'pick' };

  async function draw() {
    const style = currentStyle(ctx.settings);
    const drinks = (await ctx.store.listDrinks()).map((d) => applyStyle(d, style));
    if (!drinks.some((d) => d.id === state.sel)) state.sel = drinks[0]?.id;
    const cur = drinks.find((d) => d.id === state.sel);
    const head = (title) => html`
      <div class="grabber"></div>
      <div class="head"><h2 class="title" style="font-size:22px" id="picker-title">${title}</h2>
        <button type="button" class="icon-btn plain" data-testid="picker-close" aria-label="Schließen">${icon('close')}</button></div>`;

    if (state.mode === 'new') {
      mount(dlg, html`<form class="sheet-inner" method="dialog" novalidate>${head('Eigenes Getränk')}
        ${drinkFields()}
        <div class="row2"><button type="button" class="btn" data-act="back">Zurück</button>
        <button type="submit" class="btn primary" data-testid="new-drink-save">Speichern</button></div></form>`);
    } else {
      mount(dlg, html`<form class="sheet-inner" method="dialog" novalidate>${head('Getränk wählen')}
        <div class="choice-grid">${drinks.map((d) => html`
          <button type="button" class="choice" data-testid="pick-${d.id}" data-id="${d.id}" aria-pressed="${String(d.id === state.sel)}">
            <span style="font-weight:600;font-size:16px">${d.name}</span><small>${meta(d)}</small></button>`)}</div>
        <button type="button" class="link" data-testid="new-drink">${icon('plus', { size: 18 })}Eigenes Getränk anlegen</button>
        <div class="field"><p class="label">Wann?</p>
          <div class="chips">
            ${[['now', 'Jetzt'], ['yesterday', 'Gestern Abend'], ['custom', 'Zeit wählen …']].map(([k, l]) =>
              html`<button type="button" class="chip" data-testid="when-${k}" data-when="${k}" aria-pressed="${String(state.when === k)}">${l}</button>`)}
          </div>
          ${state.when === 'custom' ? html`<label class="sr-only" for="when-input">Datum und Uhrzeit</label>
            <input class="input" type="datetime-local" id="when-input" data-testid="when-input" value="${state.custom}" max="${localInput(new Date())}">` : ''}
        </div>
        <p class="form-error" data-testid="form-error" role="alert"></p>
        <button type="submit" class="btn primary" data-testid="picker-submit">${cur ? `${cur.name} ${formatVolume(cur.ml)} eintragen` : 'Eintragen'}</button>
      </form>`);
    }
    wire(drinks);
  }

  function wire(drinks) {
    const form = dlg.querySelector('form');
    const error = (msg) => { form.querySelector('[data-testid="form-error"]').textContent = msg; };
    dlg.querySelector('[data-testid="picker-close"]').onclick = () => dlg.close();
    if (state.mode === 'new') {
      form.querySelector('[data-act="back"]').onclick = () => { state.mode = 'pick'; draw(); };
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        const r = readDrinkFields(form);
        if (r.error) return error(r.error);
        const all = await ctx.store.listDrinks({ includeHidden: true });
        const d = { id: newId(), ...r, order: Math.max(-1, ...all.map((x) => x.order)) + 1, hidden: false, builtin: false };
        await ctx.store.saveDrink(d);
        Object.assign(state, { sel: d.id, mode: 'pick' });
        draw();
      };
      form.querySelector('#df-name').focus();
      return;
    }
    form.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { state.sel = b.dataset.id; draw(); }; });
    form.querySelectorAll('[data-when]').forEach((b) => { b.onclick = () => { state.when = b.dataset.when; draw(); }; });
    form.querySelector('[data-testid="new-drink"]').onclick = () => { state.mode = 'new'; draw(); };
    const input = form.querySelector('#when-input');
    if (input) input.onchange = () => { state.custom = input.value; };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const drink = drinks.find((d) => d.id === state.sel);
      if (!drink) return error('Bitte ein Getränk wählen.');
      let ts = Date.now();
      if (state.when === 'yesterday') ts = yesterdayEvening(ctx);
      if (state.when === 'custom') {
        ts = new Date(input.value).getTime();
        if (!input.value || !Number.isFinite(ts)) return error('Bitte Datum und Uhrzeit angeben.');
        if (ts > Date.now()) return error('Die Zeit liegt in der Zukunft.');
      }
      dlg.close();
      await addAndAnnounce(ctx, drink, ts);
    };
  }

  draw().then(() => dlg.showModal());
  return dlg;
}
