// Rechenkern: Getränke-Vorgaben, Alkoholmenge, Trinktag, Zahlformat. Kein DOM.

export const DEFAULT_DRINKS = [
  ['bier05', 'Bier', 500, 5],
  ['bier03', 'Bier', 300, 5],
  ['radler', 'Radler', 500, 2.5],
  ['wein', 'Wein', 200, 12],
  ['sekt', 'Sekt', 100, 11],
  ['schnaps', 'Schnaps', 20, 40],
  ['longdrink', 'Longdrink', 300, 8],
  ['alkoholfrei', 'Alkoholfrei', 500, 0],
].map(([id, name, ml, abv], order) => ({ id, name, ml, abv, order, hidden: false, builtin: true }));

export const gramsOf = ({ ml, abv }) => (ml * abv) / 100 * 0.789;

const pad = (n) => String(n).padStart(2, '0');
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Trinktag (YYYY-MM-DD, Ortszeit), der um `dayStartHour` Uhr beginnt. */
export function drinkDay(ts, dayStartHour = 5) {
  const d = new Date(ts);
  // Lokale Kalenderarithmetik statt ms-Subtraktion: robust bei Zeitumstellung.
  if (d.getHours() < dayStartHour) d.setDate(d.getDate() - 1);
  return isoDay(d);
}

const de = (n, digits = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });
export const formatLiters = (ml) => de(ml / 1000);
export const formatVolume = (ml) => (ml >= 100 ? `${de(ml / 1000, 2)} l` : `${de(ml / 10)} cl`);
export const formatNumber = de;

export function parseDecimal(text) {
  const s = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(s)) return null;
  return Number(s);
}

export const newId = () => crypto.randomUUID();

// Biersorten: typische Vol-%-Werte, vom Nutzer anpassbar.
export const DEFAULT_BEER_STYLES = [
  ['bier', 'Bier', 5], ['pils', 'Pils', 4.8], ['helles', 'Helles', 5], ['weizen', 'Weizen', 5.4], ['export', 'Export', 5.2],
  ['dunkel', 'Dunkel', 5], ['bock', 'Bock', 6.8], ['ipa', 'IPA', 6], ['alkoholfrei-bier', 'Alkoholfreies Bier', 0.5],
].map(([id, name, abv]) => ({ id, name, abv }));

export const BEER_DRINK_IDS = ['bier05', 'bier03'];
export const applyStyle = (drink, style) =>
  (style && BEER_DRINK_IDS.includes(drink.id) ? { ...drink, name: style.name, abv: style.abv } : drink);
export const currentStyle = (settings) =>
  settings.beerStyles.find((s) => s.id === settings.beerStyleId) ?? settings.beerStyles[0];
export const validStyle = (s) => s && typeof s.id === 'string' && typeof s.name === 'string' && s.name.trim() !== ''
  && Number.isFinite(s.abv) && s.abv >= 0 && s.abv <= 100;
