// Screen „Jahr“: Jahresauswertung.
import { formatNumber } from '../drinks.js';
import { yearStats, WEEKDAYS } from '../stats.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';

let shownYear = null;
const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const DRINK_COLORS = ['var(--h3)', 'var(--h2)', 'var(--h4)', 'var(--faint)', 'var(--h1)', 'var(--muted)'];
const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;
const weight = (g) => (g >= 1000 ? `${formatNumber(g / 1000)} kg` : `${Math.round(g)} g`);

export async function render(root, ctx) {
  const today = ctx.today();
  const currentYear = Number(today.slice(0, 4));
  shownYear ??= currentYear;
  if (shownYear > currentYear) shownYear = currentYear;
  const year = shownYear;
  const entries = await ctx.store.listEntries(new Date(year - 1, 0, 1).getTime(), new Date(year + 1, 0, 2).getTime());
  const s = yearStats(entries, year, ctx.settings.dayStartHour, today);
  const isCurrent = year === currentYear;
  const [, tm, td] = today.split('-').map(Number);
  const period = isCurrent ? `1. Jan – ${td}. ${MONTHS[tm - 1]}` : 'ganzes Jahr';
  const change = s.changeVsPrevYear == null ? '— kein Vorjahr' : `${s.changeVsPrevYear > 0 ? '+' : ''}${s.changeVsPrevYear} % ggü. ${year - 1}`;
  const top = s.byDrink[0];
  const maxMonth = Math.max(1, ...s.perMonth);
  const maxWd = Math.max(1, ...s.perWeekday);
  const kpis = [
    ['kpi-liters', `${formatNumber(s.ml / 1000)} l`, 'getrunken'],
    ['kpi-grams', weight(s.grams), 'reiner Alkohol'],
    ['kpi-drinking-days', formatNumber(s.drinkingDays), 'Tage mit Getränk'],
    ['kpi-dry-days', formatNumber(s.dryDays), 'Tage ohne'],
    ['kpi-longest-pause', plural(s.longestDryStreak, 'Tag', 'Tage'), 'längste Pause'],
    ['kpi-strongest-weekday', s.strongestWeekday ?? '—', 'stärkster Wochentag'],
  ];

  mount(root, html`
    <header class="head">
      <button type="button" class="icon-btn plain" data-testid="year-prev" aria-label="Vorjahr">${icon('left')}</button>
      <div style="text-align:center"><h1 class="title" style="font-size:24px" data-testid="year-title">Jahr ${year}</h1>
        <p class="subtitle" style="font-size:12px">${period}</p></div>
      <button type="button" class="icon-btn plain" data-testid="year-next" aria-label="Nächstes Jahr" ${isCurrent ? 'disabled' : ''}>${icon('right')}</button>
    </header>

    <section class="card dark">
      <p class="label" style="color:#C9CAC3">Getränke gesamt</p>
      <div class="head"><span class="big-num num" data-testid="year-count">${s.count}</span>
        <span class="badge ${s.changeVsPrevYear == null ? 'none' : ''}" data-testid="year-change">${change}</span></div>
      <p style="margin:6px 0 0;font-size:14px;color:#C9CAC3">Ø ${formatNumber(s.avgPerWeek)} pro Woche${top ? ` · davon ${top.count} × ${top.name}` : ''}</p>
    </section>

    <div class="kpis">${kpis.map(([id, v, l]) => html`<div class="kpi" data-testid="${id}"><b>${v}</b><span>${l}</span></div>`)}</div>

    <h2 class="h2">Kalender</h2>
    <section class="card" style="padding:14px 12px">
      <div class="cal" data-testid="year-calendar" role="img" aria-label="Kalender ${year}: Getränke pro Tag">
        ${s.calendar.map((m) => html`<div class="cal-row"><span>${MONTHS[m.month]}</span><div class="cal-cells">
          ${m.days.map((d) => html`<i class="${d.future ? 'future' : 'l' + d.level}" title="${Number(d.day.slice(8))}. ${MONTHS[m.month]}: ${d.future ? '–' : plural(d.count, 'Getränk', 'Getränke')}"></i>`)}
        </div></div>`)}
      </div>
      <div class="legend" aria-hidden="true"><span>0</span>${[0, 1, 2, 3, 4].map((l) => html`<i class="l${l}"></i>`)}<span>5+ Getränke</span></div>
    </section>

    <h2 class="h2">Pro Monat</h2>
    <section class="card bars" data-testid="year-months" style="padding:16px 12px 12px">
      ${s.perMonth.map((v, i) => html`<div class="bar-col" title="${MONTHS[i]}: ${v}"><span class="num">${v}</span>
        <div style="height:${Math.round((v / maxMonth) * 110)}px"></div><span>${MONTHS[i][0]}</span></div>`)}
    </section>

    <h2 class="h2">Nach Wochentag</h2>
    <section class="card" data-testid="year-weekdays" style="display:flex;flex-direction:column;gap:8px">
      ${s.perWeekday.map((v, i) => html`<div class="hbar"><span>${WEEKDAYS[i]}</span>
        <div class="track"><div class="${v === maxWd && v > 0 ? 'top' : ''}" style="width:${Math.round((v / maxWd) * 100)}%"></div></div><span>${v}</span></div>`)}
    </section>

    <h2 class="h2">Nach Getränk</h2>
    <section class="card" data-testid="year-by-drink" style="display:flex;flex-direction:column;gap:10px">
      ${s.byDrink.length ? html`
        <div class="stack" aria-hidden="true">${s.byDrink.map((d, i) => html`<div style="flex:${d.count} 1 0;background:${DRINK_COLORS[i % DRINK_COLORS.length]}"></div>`)}</div>
        ${s.byDrink.map((d, i) => html`<div class="head" style="font-size:14px"><span><span class="swatch" style="background:${DRINK_COLORS[i % DRINK_COLORS.length]}"></span> ${d.name}</span><span class="num">${d.count} ×</span></div>`)}`
      : html`<p class="muted" style="margin:0">Noch keine Getränke in diesem Jahr.</p>`}
    </section>`);

  root.querySelector('[data-testid="year-prev"]').onclick = () => { shownYear--; ctx.refresh(); };
  root.querySelector('[data-testid="year-next"]').onclick = () => { if (shownYear < currentYear) { shownYear++; ctx.refresh(); } };
}
