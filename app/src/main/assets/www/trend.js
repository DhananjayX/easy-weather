// The temperature graph: each day, and this month next to the same month in earlier years.
// The first half is plain logic; the second half draws it.
import { getJson, temp } from './weather.js';

export const METRICS = { max: 'Max', min: 'Min', avg: 'Avg' };
const YEARS = 10, FIRST_DAYS = 5;   // so few days say little about a month
const mean = list => list.reduce((sum, n) => sum + n, 0) / list.length;
const inUnits = (c, units) => units === 'us' ? c * 9 / 5 + 32 : c;
export const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });

// Past days, then the forecast, as one list.
export function toPoints(past, days) {
  const today = days[0].date;
  const middle = d => d.avg ?? (d.max + d.min) / 2;
  return [
    ...past.filter(d => d.date < today && d.max != null && d.min != null).map(d => ({ ...d, avg: middle(d), kind: 'past' })),
    ...days.map(d => ({ date: d.date, max: d.max, min: d.min, avg: middle(d), kind: d.isToday ? 'today' : 'future' })),
  ].filter(d => d.max != null && d.min != null);
}

// The month to compare with: this one, or last month while this one has only just begun.
export function monthOf(today) {
  if (+today.slice(8) > FIRST_DAYS) return { ym: today.slice(0, 7), soFar: true };
  const last = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  last.setUTCDate(0);
  return { ym: last.toISOString().slice(0, 7), soFar: false };
}

// Bar colors by temperature in °F: each one is used below its limit, the last one for everything hotter.
const HEAT = [['ice', 33], ['cold', 44], ['mild', 53], ['fair', 61], ['warm', 70], ['hot', 86], ['red', 96], ['fire', Infinity]];
const heatOf = c => HEAT.find(([, limit]) => Math.round(inUnits(c, 'us')) < limit)[0];
export function heatKey(units) {
  const shown = f => units === 'us' ? f : Math.round((f - 32) * 5 / 9);
  return HEAT.map(([name, limit], i) => el('li', { class: name },
    i === 0 ? `${shown(32)}° or less` : limit === Infinity ? `${shown(HEAT[i - 1][1])}°+` : `${shown(HEAT[i - 1][1])}–${units === 'us' ? limit - 1 : shown(limit)}°`));
}

// Monday of the week a day is in.
export function mondayOf(date) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}

// The two weeks on the small graph: the whole week of the chosen day, with a few days on each side.
export function windowAround(points, date) {
  const monday = points.findIndex(p => p.date >= mondayOf(date));
  const from = Math.max(0, Math.min(monday - 3, points.length - 14));
  return points.slice(from, from + 14);
}

// Round temperatures for the dotted lines. The lowest one is where the bars start.
export function scaleFor(values) {
  const low = Math.min(...values), high = Math.max(...values);
  const step = [1, 2, 5, 10, 20, 50].find(s => (high - low) / s <= 3) ?? 100;
  let from = Math.floor(low / step) * step;
  if (low - from < step * .3) from -= step;   // so the lowest bar can still be seen
  const to = Math.max(from + step, Math.ceil(high / step) * step);
  return { from, to, lines: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step) };
}

// ---- Earlier years ----
// One request brings the same month of every year (many at once get refused).
// Earlier years never change, so later only the current month is asked for, once a day.
export async function fetchYears({ lat, lon, today }, store) {
  const { ym, soFar } = monthOf(today), year = +ym.slice(0, 4), month = ym.slice(4);
  const key = `${(+lat).toFixed(1)},${(+lon).toFixed(1)},${ym}`;
  const saved = store.get('years', {}), { [key]: entry, ...others } = saved;
  if (entry?.on === today) return entry;
  const lastDay = y => `${y}${month}-${new Date(Date.UTC(y, +month.slice(1), 0)).getUTCDate()}`;
  const yesterday = `${ym}-${String(+today.slice(8) - 1).padStart(2, '0')}`;
  const wanted = entry ? [year] : Array.from({ length: YEARS + 1 }, (_, i) => year - YEARS + i);
  const each = value => wanted.map(value).join(',');
  const q = new URLSearchParams({
    latitude: each(() => lat), longitude: each(() => lon), timezone: 'auto',
    start_date: each(y => `${y}${month}-01`), end_date: each(y => (y === year && soFar ? yesterday : lastDay(y))),
    daily: 'temperature_2m_max,temperature_2m_min,temperature_2m_mean',
  });
  const answer = [await getJson(`https://archive-api.open-meteo.com/v1/archive?${q}`)].flat();
  const months = answer.map(({ daily: d }, i) => ({ year: wanted[i], max: d.temperature_2m_max, min: d.temperature_2m_min, avg: d.temperature_2m_mean }));
  const result = { now: months.pop(), past: entry?.past ?? months, on: today };
  store.set('years', Object.fromEntries([...Object.entries(others).slice(-7), [key, result]]));
  return result;
}

// The same days of the month in every year, so an unfinished month is compared fairly.
export function compareYears({ past, now }, metric) {
  const missing = now[metric].findIndex(v => v == null), days = missing < 0 ? now[metric].length : missing;
  if (!days) return null;
  const average = y => mean(y[metric].slice(0, days).filter(v => v != null));
  const years = [...past, now].map(y => ({ year: y.year, value: average(y) }));
  return years.every(y => Number.isFinite(y.value)) ? years : null;
}

// ---- Drawing ----
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v != null) node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

// Bars with labeled dotted lines behind them.
// items: { value, label, kind, chosen, month, week }. Bars are grouped by month; swipe makes the graph scroll.
export function chart(items, { units, values = false, swipe = false }) {
  const { from, to, lines } = scaleFor(items.map(i => inUnits(i.value, units)));
  const percent = n => `${100 * (n - from) / (to - from)}%`;
  // Set from code because the page's security rules block style attributes.
  const place = (node, name, value) => { node.style.setProperty(name, value); return node; };
  const bar = item => place(el('span', { class: ['column', item.kind, item.chosen && 'chosen', item.week].filter(Boolean).join(' ') },
    el('span', { class: 'plot' }, el('i', { class: heatOf(item.value) }),
      values || item.chosen ? el('b', {}, temp(item.value, units)) : ''),
    el('span', { class: 'axis' }, el('span', { class: 'number' }, item.label))), '--size', percent(inUnits(item.value, units)));
  const months = [...new Set(items.map(i => i.month))].map(ym => {
    const days = items.filter(i => i.month === ym), name = ym && monthName(ym).slice(0, swipe ? undefined : 3);
    return place(el('span', { class: 'month' },
      ym ? el('span', { class: `month-pill${+ym.slice(5) % 2 ? ' odd' : ''}` },
        el('span', {}, swipe || days.length > 4 ? `${name} ${ym.slice(0, 4)}` : days.length > 1 ? name : '')) : '',
      el('span', { class: 'columns' }, ...days.map(bar))), '--days', days.length);
  });
  return el('span', { class: `chart${swipe ? ' swipe' : ''}${items[0].month ? ' with-months' : ''}` },
    el('span', { class: 'lines' }, ...lines.map(n => place(el('span', { class: 'line' }, el('span', {}, `${n}°`)), '--at', percent(n)))),
    el('span', { class: 'scroll', ...(swipe ? { tabindex: 0, role: 'region', 'aria-label': 'Temperature by day' } : {}) }, ...months));
}

export function metricPicker(metric, onPick) {
  return el('div', { class: 'metrics', role: 'group', 'aria-label': 'Temperature to compare' }, ...Object.entries(METRICS).map(([key, name]) =>
    el('button', { type: 'button', 'data-metric': key, 'aria-pressed': String(key === metric), onclick: () => onPick(key) }, el('span', {}, name))));
}
