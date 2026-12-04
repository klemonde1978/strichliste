// Speicher auf dem Gerät (IndexedDB): Einträge, Getränke, Einstellungen, Backup.
import { DEFAULT_DRINKS, DEFAULT_BEER_STYLES, validStyle, newId, drinkDay, isoDay, gramsOf } from './drinks.js';

const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = tx.onabort = () => rej(tx.error); });

const DEFAULT_SETTINGS = { dayStartHour: 5, beerStyleId: 'bier', beerStyles: DEFAULT_BEER_STYLES };
const BAD = 'Das ist kein gültiges Strichliste-Backup.';

function validEntry(e) {
  return e && typeof e.id === 'string' && Number.isFinite(e.ts) && typeof e.name === 'string'
    && Number.isFinite(e.ml) && e.ml > 0 && Number.isFinite(e.abv) && e.abv >= 0 && e.abv <= 100;
}
function validDrink(d) {
  return d && typeof d.id === 'string' && typeof d.name === 'string' && Number.isFinite(d.ml) && Number.isFinite(d.abv);
}

export async function openStore(name = 'strichliste') {
  const open = indexedDB.open(name, 1);
  open.onupgradeneeded = () => {
    const db = open.result;
    db.createObjectStore('entries', { keyPath: 'id' }).createIndex('ts', 'ts');
    db.createObjectStore('drinks', { keyPath: 'id' });
    db.createObjectStore('settings');
    const tx = open.transaction;
    for (const d of DEFAULT_DRINKS) tx.objectStore('drinks').put(d);
    tx.objectStore('settings').put(DEFAULT_SETTINGS, 'settings');
  };
  const db = await req(open);

  const run = async (stores, mode, fn) => {
    const tx = db.transaction(stores, mode);
    const finished = done(tx); // Listener vor dem ersten await anhängen
    const out = await fn(tx);
    await finished;
    return out;
  };
  const all = (store) => run([store], 'readonly', (tx) => req(tx.objectStore(store).getAll()));
  const put = (store, value, key) => run([store], 'readwrite', (tx) => { tx.objectStore(store).put(value, key); });

  const api = {
    async addEntry(drink, ts = Date.now()) {
      const e = { id: newId(), ts, drinkId: drink.id, name: drink.name, ml: drink.ml, abv: drink.abv };
      await put('entries', e);
      return e;
    },
    updateEntry: (e) => put('entries', e),
    restoreEntry: (e) => put('entries', e),
    deleteEntry: (id) => run(['entries'], 'readwrite', (tx) => { tx.objectStore('entries').delete(id); }),
    async listEntries(fromTs, toTs) {
      const range = fromTs === undefined ? undefined : IDBKeyRange.bound(fromTs, toTs ?? Number.MAX_SAFE_INTEGER);
      return run(['entries'], 'readonly', (tx) => req(tx.objectStore('entries').index('ts').getAll(range)));
    },
    async listDrinks({ includeHidden = false } = {}) {
      const ds = (await all('drinks')).sort((a, b) => a.order - b.order);
      return includeHidden ? ds : ds.filter((d) => !d.hidden);
    },
    saveDrink: (d) => put('drinks', d),
    async getSettings() {
      const s = await run(['settings'], 'readonly', (tx) => req(tx.objectStore('settings').get('settings')));
      return { ...DEFAULT_SETTINGS, ...s };
    },
    saveSettings: (s) => put('settings', s, 'settings'),

    async exportJSON() {
      return JSON.stringify({
        app: 'strichliste', version: 1, exportedAt: new Date().toISOString(),
        drinks: await api.listDrinks({ includeHidden: true }), entries: await api.listEntries(), settings: await api.getSettings(),
      });
    },
    async importJSON(text) {
      let data;
      try { data = JSON.parse(text); } catch { throw new Error(BAD); }
      if (!data || data.app !== 'strichliste' || data.version !== 1 || !Array.isArray(data.entries) || !Array.isArray(data.drinks)
        || !data.entries.every(validEntry) || !data.drinks.every(validDrink)) throw new Error(BAD);
      const have = new Set((await api.listEntries()).map((e) => e.id));
      const haveDrinks = new Set((await api.listDrinks({ includeHidden: true })).map((d) => d.id));
      const fresh = data.entries.filter((e) => !have.has(e.id));
      const settings = await api.getSettings();
      const h = data.settings?.dayStartHour;
      if (Number.isInteger(h) && h >= 0 && h <= 8) settings.dayStartHour = h;
      const styles = Array.isArray(data.settings?.beerStyles) ? data.settings.beerStyles.filter(validStyle) : [];
      const known = new Set(settings.beerStyles.map((x) => x.id));
      settings.beerStyles = [...settings.beerStyles, ...styles.filter((x) => !known.has(x.id))];
      if (settings.beerStyles.some((x) => x.id === data.settings?.beerStyleId)) settings.beerStyleId = data.settings.beerStyleId;
      await run(['entries', 'drinks', 'settings'], 'readwrite', (tx) => {
        for (const e of fresh) tx.objectStore('entries').put(e);
        for (const d of data.drinks) if (!haveDrinks.has(d.id)) tx.objectStore('drinks').put(d);
        tx.objectStore('settings').put(settings, 'settings');
      });
      return { added: fresh.length, skipped: data.entries.length - fresh.length };
    },
    async exportCSV() {
      const { dayStartHour } = await api.getSettings();
      const pad = (n) => String(n).padStart(2, '0');
      const esc = (s) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
      const rows = (await api.listEntries()).map((e) => {
        const d = new Date(e.ts);
        return [isoDay(d), `${pad(d.getHours())}:${pad(d.getMinutes())}`, drinkDay(e.ts, dayStartHour), esc(e.name), e.ml,
          String(e.abv).replace('.', ','), (Math.round(gramsOf(e) * 10) / 10).toString().replace('.', ',')].join(';');
      });
      return ['Datum;Uhrzeit;Trinktag;Getränk;ml;Vol-%;Gramm', ...rows].join('\n') + '\n';
    },
  };
  return api;
}
