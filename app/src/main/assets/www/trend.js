// The temperature graph: each day, and this month next to the same month in earlier years.
// The first half is plain logic; the second half draws it.
import { getJson, temp, wetKind, windLevel } from './weather.js';

export const METRICS = { max: 'Max', min: 'Min', avg: 'Avg' };
const YEARS = 10, FIRST_DAYS = 5;   // so few days say little about a month
const mean = list => list.reduce((sum, n) => sum + n, 0) / list.length;
const inUnits = (c, units) => units === 'us' ? c * 9 / 5 + 32 : c;
export const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });

export const addMonths = (date, n) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);

// Past days, then the forecast. This week and two weeks on each side are single days; everything else is weeks.
export function toPoints(past, days, months) {
  const today = days[0].date, last = days.at(-1).date, end = addMonths(today, 4);
  const fromMonday = n => new Date(Date.parse(mondayOf(today)) + n * 864e5).toISOString().slice(0, 10);
  const daysFrom = fromMonday(-14), weeksFrom = fromMonday(21);
  const middle = d => d.avg ?? (d.max + d.min) / 2, known = d => d.max != null && d.min != null;
  const all = [
    ...past.filter(d => d.date < today).map(d => ({ ...d, kind: 'past' })),
    ...days.map(d => ({ ...d, wet: d.code >= 95 ? 'storm' : wetKind(d), windy: windLevel(d), kind: d.isToday ? 'today' : 'future' })),
    ...(months ?? []).filter(d => d.date > last && d.date < end).map(d => ({ ...d, kind: 'future' })),
  ].filter(known).map(d => ({ date: d.date, max: d.max, min: d.min, avg: middle(d), kind: d.kind, wet: d.wet, windy: d.windy }));
  return [
    ...toWeeks(all.filter(d => d.date < daysFrom)),
    ...all.filter(d => d.date >= daysFrom && d.date < weeksFrom),
    ...toWeeks(all.filter(d => d.date >= weeksFrom)),
  ];
}
// A week that crosses into another month is split, so every bar belongs to one month.
function toWeeks(days) {
  const weeks = {};
  for (const d of days) (weeks[d.date.slice(0, 7) + mondayOf(d.date)] ??= []).push(d);
  return Object.values(weeks).map(week => ({
    date: week[0].date, end: week.at(-1).date, kind: week[0].kind,
    ...Object.fromEntries(Object.keys(METRICS).map(key => [key, mean(week.map(d => d[key]))])),
  }));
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
export const heatOf = c => HEAT.find(([, limit]) => Math.round(inUnits(c, 'us')) < limit)[0];

// Monday of the week a day is in.
export function mondayOf(date) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}

// Round temperatures for the dotted lines. The lowest one is where the bars start.
export function scaleFor(values) {
  const low = Math.min(...values), high = Math.max(...values);
  const step = [1, 2, 5, 10, 20, 50].find(s => (high - low) / s <= 3) ?? 100;
  let from = Math.floor(low / step) * step;
  const to = Math.max(from + step, Math.ceil(high / step) * step);
  if (low - from < (to - from) * .18) from -= step;   // so the lowest bar can be seen and has room for a cloud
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

// A small cloud for the foot of a bar. White with a dark edge, so it shows on every bar color.
const DROPS = { rain: 'M7 17l-1.5 4M12.5 17l-1.5 4M18 17l-1.5 4', snow: 'M6 19h.01M12 21h.01M18 19h.01', storm: 'M13 14l-3.500 4.500h4L11 23' };
function cloud(kind) {
  const node = el('span', { class: `cloud ${kind}`, role: 'img', 'aria-label': `Chance of ${kind}` });
  node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="halo" d="${DROPS[kind]}"/><path class="drops" d="${DROPS[kind]}"/><path fill="#fff" stroke="#34495a" stroke-width="1.8" d="M6.5 14a4.3 4.3 0 0 1 .3-8.6 5.8 5.8 0 0 1 10.9 1.200A3.8 3.8 0 0 1 18 14z"/></svg>`;  // constants only
  return node;
}

// Curls of wind on a yellow spot, or a red one when it is strong.
export function windMark(level) {
  const node = el('span', { class: `wind ${level}`, role: 'img', 'aria-label': level === 'strong' ? 'Strong wind' : 'Windy' });
  node.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 9h10a3 3 0 1 0-3-3M4 13.500h14a3 3 0 1 1-3 3M4 18h6"/></svg>';  // constants only
  return node;
}

// Bars with labeled dotted lines behind them.
// items: { value, label, kind, chosen, month, part, week, weekly, wet, windy, storm, pick, below }. Bars are grouped by month, or by part of the day; swipe makes the graph scroll.
export function chart(items, { units, values = false, swipe = false, label = 'Temperature by day', span = 0 }) {
  // span (in °C) is the least the scale covers, so a change of one degree doesn't look like a big one.
  const shown = items.map(i => i.value), { from, to, lines } = scaleFor([...shown, Math.max(...shown) - span].map(c => inUnits(c, units)));
  const percent = n => `${100 * (n - from) / (to - from)}%`;
  // Set from code because the page's security rules block style attributes.
  const place = (node, name, value) => { node.style.setProperty(name, value); return node; };
  const bar = item => place(el('span', { class: ['column', item.kind, item.chosen && 'chosen', item.pick && 'selectable', item.storm && 'stormy', item.week].filter(Boolean).join(' ') },
    el('span', { class: 'plot' }, el('i', { class: heatOf(item.value) }), item.wet ? cloud(item.wet) : '', item.windy ? windMark(item.windy) : '',
      swipe && item.kind === 'today' ? el('span', { class: 'here', 'aria-hidden': 'true' }) : '',
      values || item.chosen ? el('b', {}, temp(item.value, units)) : ''),
    el('span', { class: 'axis' }, el('span', { class: 'number' }, item.label)), ...(item.below ?? [])), '--size', percent(inUnits(item.value, units)));
  const grouped = items[0].month || items[0].part;
  const months = items[0].part ? [...new Set(items.map(i => i.part))].map((part, n) => {
    const hours = items.filter(i => i.part === part);
    return el('span', { class: 'month' },
      el('span', { class: `month-pill${n % 2 ? ' odd' : ''}` }, el('span', {}, hours.length > 1 ? part : '')),
      el('span', { class: 'columns' }, ...hours.map(bar)));
  }) : [...new Set(items.map(i => i.month))].map(ym => {
    const days = items.filter(i => i.month === ym), name = ym && monthName(ym);
    const room = days.reduce((sum, d) => sum + (d.weekly ? 2 : 1), 0);   // a week's bar is about twice as wide
    return place(el('span', { class: 'month' },
      ym ? el('span', { class: `month-pill${+ym.slice(5) % 2 ? ' odd' : ''}` },
        el('span', {}, room > 1 ? name.slice(0, 3) + (room > 5 ? ` ${ym.slice(0, 4)}` : '') : '')) : '',
      el('span', { class: 'columns' }, ...days.map(bar))), '--days', days.length);
  });
  const scroll = el('span', { class: 'scroll', ...(swipe ? { tabindex: 0, role: 'region', 'aria-label': label } : {}) }, ...months);
  if (swipe) {
    scroll.addEventListener('scroll', () => centerNames(scroll), { passive: true });
    new ResizeObserver(() => centerNames(scroll)).observe(scroll);   // also runs once when first shown
  }
  return el('span', { class: `chart${swipe ? ' swipe' : ''}${grouped ? ' with-months' : ''}` },
    el('span', { class: 'lines' }, ...lines.map(n => place(el('span', { class: 'line' }, el('span', {}, `${n}°`)), '--at', percent(n)))),
    scroll);
}

// Keeps each month's name in the middle of the part of the month that can be seen.
function centerNames(scroll) {
  // Offsets, unlike getBoundingClientRect, stay right while the window is still growing.
  const from = scroll.scrollLeft, to = from + scroll.clientWidth;
  const moves = [...scroll.querySelectorAll('.month-pill')].map(pill => {
    const name = pill.firstElementChild, left = pill.offsetLeft, width = pill.offsetWidth, right = left + width;
    const middle = (Math.max(left, from) + Math.min(right, to)) / 2, room = Math.max(0, (width - name.offsetWidth) / 2);
    return [name, Math.max(-room, Math.min(room, middle - (left + right) / 2))];
  });
  for (const [name, by] of moves) name.style.transform = `translateX(${by}px)`;
}

export function metricPicker(metric, onPick) {
  return el('div', { class: 'metrics', role: 'group', 'aria-label': 'Temperature to compare' }, ...Object.entries(METRICS).map(([key, name]) =>
    el('button', { type: 'button', 'data-metric': key, 'aria-pressed': String(key === metric), onclick: () => onPick(key) }, el('span', {}, name))));
}
