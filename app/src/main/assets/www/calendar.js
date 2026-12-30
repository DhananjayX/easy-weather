// The month calendar: every day colored by its high, from two years ago to the end of the long-range estimates.
// The first half is plain logic; the second half draws it.
import * as W from './weather.js';
import { el, heatOf, windMark, addMonths, mondayOf, monthName } from './trend.js';

const YEARS_BACK = 2;
const DAILY = { max: 'temperature_2m_max', min: 'temperature_2m_min', code: 'weather_code', mm: 'precipitation_sum', wind: 'wind_speed_10m_max', gust: 'wind_gusts_10m_max' };

// Measured weather from two years ago until yesterday. The newest days may still be missing; the forecast service fills those in.
export async function fetchHistory({ lat, lon, today }) {
  const q = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', daily: Object.values(DAILY).join(),
    start_date: addMonths(today, -12 * YEARS_BACK), end_date: dayBefore(today),
  });
  const { daily: d } = await W.getJson(`https://archive-api.open-meteo.com/v1/archive?${q}`);
  return d.time.map((date, i) => ({ date, ...Object.fromEntries(Object.entries(DAILY).map(([key, name]) => [key, d[name]?.[i]])) }));
}
const dayBefore = date => new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);

// All days by date. Each source fills in what the ones before it don't know. kind: past, forecast or estimate.
export function toCalendar({ history, past, days, months }) {
  const today = days[0].date, last = days.at(-1).date, end = addMonths(today, 4), all = new Map();
  const add = (list, kind) => { for (const d of list ?? []) {
    const known = Object.fromEntries(Object.entries(d).filter(([, value]) => value != null));
    all.set(d.date, { ...all.get(d.date), ...known, kind: d.isOutlook ? 'estimate' : kind });
  } };
  add(past?.filter(d => d.date < today), 'past');
  add(history?.filter(d => d.date < today), 'past');
  add(days, 'forecast');
  add(months?.filter(d => d.date > last && d.date < end), 'estimate');
  for (const [date, d] of all) if (d.max == null || d.min == null) all.delete(date);
  return all;
}
export const firstMonth = today => addMonths(today, -12 * YEARS_BACK).slice(0, 7);
export const lastMonth = all => [...all.keys()].reduce((a, b) => (a > b ? a : b)).slice(0, 7);
export const moveMonth = (ym, by) => addMonths(`${ym}-01`, by).slice(0, 7);

// ---- Drawing ----
const sky = d => (d.code != null ? W.describe(d.code) : d.isOutlook ? W.describeOutlook(d) : null);
const isWet = d => (d.mm != null ? d.mm >= 1 : d.code != null && W.wetKind({ code: d.code }) != null);

export function drawMonth({ all, ym, today, chosen, units, drawIcon, onPick }) {
  const first = `${ym}-01`, blanks = Math.round((Date.parse(first) - Date.parse(mondayOf(first))) / 864e5);
  const count = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate();
  const cell = date => {
    const d = all.get(date), day = String(+date.slice(8)), mark = date === today ? ' now' : '';
    if (!d) return el('span', { class: `cell empty${mark}` }, el('b', { class: 'num' }, day));
    const look = sky(d), wind = W.windLevel(d);
    return el('button', {
      type: 'button', class: `cell ${d.kind} ${heatOf(d.max)}${mark}`, 'data-date': date, 'aria-pressed': String(date === chosen), onclick: () => onPick(date),
      'aria-label': `${date === today ? 'Today, ' : ''}${W.dayName(date, 'long')}${look ? `, ${look[0]}` : ''}, high ${W.temp(d.max, units)}, low ${W.temp(d.min, units)}`,
    }, el('span', { class: 'cell-top' }, el('b', { class: 'num' }, day), look ? drawIcon(look[1]) : ''),
    el('span', { class: 'cell-high' }, W.temp(d.max, units)),
    el('span', { class: 'cell-low' }, W.temp(d.min, units), wind ? windMark(wind) : ''));
  };
  return el('div', { class: 'month-grid', role: 'group', 'aria-label': title(ym) },
    ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(name => el('span', { class: 'week-day', 'aria-hidden': 'true' }, name)),
    ...Array.from({ length: blanks }, () => el('span')),
    ...Array.from({ length: count }, (_, i) => cell(`${ym}-${String(i + 1).padStart(2, '0')}`)));
}
export const title = ym => `${monthName(ym).slice(0, 3)} ${ym.slice(0, 4)}`;

// "Average high 41° · low 29° · 8 wet days"
export function summary(all, ym, units) {
  const days = [...all.values()].filter(d => d.date.startsWith(ym));
  if (!days.length) return '';
  const mean = key => days.reduce((sum, d) => sum + d[key], 0) / days.length;
  const text = `Average high ${W.temp(mean('max'), units)} · low ${W.temp(mean('min'), units)}`;
  if (days.every(d => d.kind === 'estimate')) return `${text} · estimate`;
  const wet = days.filter(d => d.kind !== 'estimate' && isWet(d)).length;
  return `${text} · ${wet} wet ${wet === 1 ? 'day' : 'days'}`;
}

// The chosen day in words. onOpen shows its hours on the main page, for days that have a forecast.
export function detail(d, { today, units, drawIcon, onOpen }) {
  const look = sky(d), year = d.date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${d.date.slice(0, 4)}`;
  const facts = [`High ${W.temp(d.max, units)}`, `Low ${W.temp(d.min, units)}`,
    d.mm != null ? `Precip ${W.amount(d.mm, units)}` : d.rain != null ? `Rain ${W.percent(d.rain)}` : '',
    d.wind != null ? `Wind ${W.speed(d.wind, units)}` : ''].filter(Boolean);
  return [look ? drawIcon(look[1]) : '',
    el('span', { class: 'about-day' }, el('b', {}, `${W.dayName(d.date)} ${W.shortDate(d.date)}${year}`), ` ${look ? look[0] : d.kind === 'estimate' ? 'Long-range estimate' : ''}`, el('small', {}, facts.join(' · '))),
    onOpen ? el('button', { type: 'button', class: 'open-day', onclick: onOpen }, el('span', {}, 'Open')) : ''];
}
