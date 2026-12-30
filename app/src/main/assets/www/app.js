import * as W from './weather.js';
import * as T from './trend.js';
import * as C from './calendar.js';
import * as World from './world.js';
import { makeGlobe } from './globe.js';
import { setUpInstall } from './install.js';
import { setUpShare } from './share.js';

const { el } = T;
const $ = id => document.getElementById(id);
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem('ew.' + key)) ?? fallback; } catch { return fallback; } },
  // Browsers inside apps like Gmail may block saving. The app must still work, just without remembering.
  set(key, value) { try { localStorage.setItem('ew.' + key, JSON.stringify(value)); } catch { /* not saved */ } },
};
const GPS = { id: 'gps', name: 'Current location', detail: '' };
const STALE_MS = 15 * 60 * 1000;

let units = store.get('units', 'us');
let cities = store.get('cities', []);
let cache = store.get('cache', {});   // place id -> { raw, at }
let place = store.get('place', GPS);
let recent = store.get('recent', cities.slice(-2).reverse());   // the last places looked at, newest first
let favs = store.get('favs', []);     // ids of up to two saved places
let selectedDate = null;              // null means "today"
let request = 0;
let metric = T.METRICS[store.get('metric', 'max')] ? store.get('metric', 'max') : 'max';
let asList = store.get('view', 'graph') === 'list';   // how the hours are shown
let nightOpen = false;                // whether the list shows every hour of the night
let trend = null;                     // what the graph shows now; null without past days
const forecastShown = setUpInstall(store);

const CLOUD = '<path fill="#9fb2c4" d="M14 36a8 8 0 0 1 1-16 11 11 0 0 1 21-1 8.5 8.5 0 0 1-1 17z"/>';
const SUN = '<circle cx="24" cy="24" r="9" fill="#f5a623"/><path stroke="#f5a623" stroke-width="3" stroke-linecap="round" d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M10.6 37.4l3.5-3.5M33.9 14.1l3.5-3.5"/>';
const MOON = '<path fill="#c9b458" d="M31 6a18 18 0 1 0 11 26A16 16 0 0 1 31 6z"/>';
const UP = `<g transform="translate(0 -6)">${CLOUD}</g>`;
const ICONS = {
  clear: SUN, night: MOON, cloud: CLOUD,
  partly: `<g transform="translate(14 -3) scale(.72)">${SUN}</g>${CLOUD}`,
  partlyNight: `<g transform="translate(18 0) scale(.55)">${MOON}</g>${CLOUD}`,
  fog: `${UP}<path stroke="#9fb2c4" stroke-width="3" stroke-linecap="round" d="M9 36h30M14 42h20"/>`,
  rain: `${UP}<path stroke="#3b8eea" stroke-width="3" stroke-linecap="round" d="M16 35l-2 7M25 35l-2 7M34 35l-2 7"/>`,
  snow: `${UP}<g fill="#6fb7e9"><circle cx="15" cy="37" r="2.5"/><circle cx="24" cy="41" r="2.5"/><circle cx="33" cy="37" r="2.5"/></g>`,
  storm: `${UP}<path fill="#f5a623" d="M25 29l-8 10h6l-2 8 9-11h-6l3-7z"/>`,
  wind: '<path stroke="currentColor" stroke-width="3.5" stroke-linecap="round" d="M5 18h23a6 6 0 1 0-6-6M5 26h33a6 6 0 1 1-6 6M5 34h16a5 5 0 1 1-5 5"/>',
  sunrise: '<path stroke="#f5a623" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M5 38h38M12 38a12 12 0 0 1 24 0M24 19V6M18 11l6-6 6 6M8 24l3 3M40 24l-3 3"/>',
  sunset: '<path stroke="#e07a3f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="M5 38h38M12 38a12 12 0 0 1 24 0M24 5v13M18 13l6 6 6-6M8 24l3 3M40 24l-3 3"/>',
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = (code, isDay = true) => drawIcon(W.describe(code)[1], isDay);
function drawIcon(name, isDay = true) {
  if (!isDay && name === 'clear') name = 'night';
  if (!isDay && name === 'partly') name = 'partlyNight';
  const span = el('span', { class: 'icon', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 48 48" fill="none">${ICONS[name]}</svg>`;  // constants only
  return span;
}

// graph: 'keep' leaves the day graph where it was swiped to, 'reset' brings it back to today.
function render(graph = '') {
  const placeName = place.id === 'gps' ? 'Current' : place.name;
  $('place-name').textContent = shorten(placeName);
  $('place').title = placeName;
  $('place').setAttribute('aria-label', `${placeName}, choose a place`);
  drawPlaces();
  $('units').textContent = units === 'us' ? '°F' : '°C';
  $('units').setAttribute('aria-label', units === 'us' ? 'Fahrenheit. Switch to Celsius' : 'Celsius. Switch to Fahrenheit');

  const saved = cache[place.id];
  const days = saved ? W.toDays(saved.raw) : [];
  if (days.length) forecastShown();
  if (!days.length) { $('days').replaceChildren(); $('day').replaceChildren(); return; }
  const day = days.find(d => d.date === selectedDate) ?? days[0];

  const select = d => { selectedDate = d.isToday ? null : d.date; render(d.isToday ? 'reset' : ''); scrollTo(0, 0); };
  const oldTabs = $('days').querySelector('.tabs')?.scrollLeft ?? 0;
  // The arrows move the row by the days in view. They keep their space while hidden, so the days never shift.
  const move = by => { const row = $('days').querySelector('.tabs'); row.scrollBy({ left: by * (row.clientWidth - row.firstElementChild.offsetWidth), behavior: calm() ? 'auto' : 'smooth' }); };
  const arrow = (by, label, sign) => el('button', { type: 'button', class: 'arrow', 'aria-label': label, onclick: () => move(by) }, sign);
  const card = d => el('button', {
    type: 'button', role: 'tab', 'aria-selected': String(d === day), 'aria-controls': 'day', onclick: () => select(d),
    'aria-label': `${d.isToday ? 'Today, ' : ''}${W.dayName(d.date, 'long')}, ${W.temp(d.max, units)}`, class: d.isToday ? 'is-today' : null,
  }, el('span', { class: 'date' }, ...(d.isToday ? [el('b', {}, 'Today')] : [`${W.dayName(d.date)} `, el('b', {}, String(+d.date.slice(8)))])),
  d.isOutlook ? drawIcon(W.describeOutlook(d)[1]) : icon(d.code), el('span', { class: 'high' }, W.temp(d.max, units)));
  // Each month is named once, on a ribbon over its days.
  const [now, ...rest] = days, months = [...new Set(rest.map(d => d.date.slice(0, 7)))];
  $('days').replaceChildren(arrow(-1, 'Earlier days', '‹'), el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Day' },
    el('div', { class: 'pin', role: 'presentation' }, card(now)),
    ...months.map((ym, n) => el('div', { class: 'tab-month', role: 'presentation' },
      el('div', { class: `ribbon${n % 2 ? ' odd' : ''}`, 'aria-hidden': 'true' }, el('span', {}, T.monthName(ym).slice(0, 3))),
      el('div', { class: 'tab-days', role: 'presentation' }, ...rest.filter(d => d.date.startsWith(ym)).map(card))))), arrow(1, 'Later days', '›'));

  // "Now" is only honest while the reading is recent.
  const cur = saved.raw.current;
  const showNow = day.isToday && Date.now() - saved.at < 60 * 60 * 1000;
  const fact = (name, words, shown = words) => el('li', {}, drawIcon(name), el('span', { class: 'sr' }, `${name} ${words}`), el('span', { 'aria-hidden': 'true' }, shown));
  const dayLabel = `${W.dayName(day.date)} ${W.shortDate(day.date)}`;
  const heading = (text, extra = '') => el('div', { class: 'day-head' }, el('h2', {}, text, ' ', el('span', { class: 'for-day' }, dayLabel)), extra, el('ul', { class: 'facts' },
    fact('wind', W.speed(day.wind, units)),
    ...['sunrise', 'sunset'].map(name => fact(name, W.clock(day[name], true), W.clock(day[name], true).slice(0, -3)))));
  const shown = `${place.id} ${day.date}`, same = $('day').dataset.shown === shown;
  const old = $('day').querySelector('.trend .scroll')?.scrollLeft, oldHours = $('day').querySelector('.hour-graph .scroll')?.scrollLeft;
  if (!same) nightOpen = false;
  const graphCard = trendCard(saved.raw, days, day);
  $('day').replaceChildren(
    el('section', { class: 'hero' },
      day.isToday ? el('span', { class: 'watermark', 'aria-hidden': 'true' }, 'Today') : '',
      el('h1', {}, dayLabel), trend ? calendarButton() : '',
      el('div', { class: 'hero-row' },
        day.isOutlook ? drawIcon(W.describeOutlook(day)[1]) : icon(showNow ? cur.weather_code : day.code, showNow ? cur.is_day === 1 : true),
        el('p', { class: 'big' }, W.temp(showNow ? cur.temperature_2m : day.max, units)),
        el('div', { class: 'about' },
          el('p', { class: 'cond' }, day.isOutlook ? W.describeOutlook(day)[0] : W.describe(showNow ? cur.weather_code : day.code)[0]),
          el('p', { class: 'feels' }, showNow ? `Feels like ${W.temp(cur.apparent_temperature, units)}` : `Rain ${W.percent(day.rain)}`),
          el('p', { class: 'range' }, el('span', {}, 'High ', el('b', {}, W.temp(day.max, units))), ' ', el('span', {}, 'Low ', el('b', {}, W.temp(day.min, units)))))),
      graphCard),
    ...(day.isOutlook ? [
      heading('Long-range estimate'),
      el('p', { class: 'outlook' }, `This far ahead, expect a general trend rather than an exact forecast. The high will most likely be between ${W.temp(day.maxLow, units)} and ${W.temp(day.maxHigh, units)}. Hourly details appear about two weeks before the day.`),
    ] : [heading('Hour by hour', viewSwitch(day)), hoursOf(day)]));
  // The graph stays where it was swiped to, until another day or place is chosen.
  const box = $('day').querySelector('.trend .scroll');
  if (box && old != null && (graph === 'keep' || same && graph !== 'reset')) box.scrollLeft = old;
  else if (box) startAtYesterday(box);
  // The row of days stays where it was swiped to, but always shows a newly chosen day. Today is pinned at its left.
  const tabs = $('days').querySelector('.tabs'), [earlier, later] = $('days').querySelectorAll('.arrow'), tab = tabs.querySelector('[aria-selected=true]');
  tabs.scrollLeft = graph === 'reset' ? 0 : oldTabs;
  const hidden = tab.offsetLeft < tabs.scrollLeft + tabs.firstElementChild.offsetWidth || tab.offsetLeft + tab.offsetWidth > tabs.scrollLeft + tabs.clientWidth;
  if (!same && !day.isToday && hidden) tabs.scrollLeft = tab.offsetLeft - tabs.querySelectorAll('[role=tab]')[1].offsetLeft;   // right after Today, so no day is cut off
  const showArrows = () => {
    earlier.classList.toggle('off', tabs.scrollLeft < 2);
    later.classList.toggle('off', tabs.scrollLeft + tabs.clientWidth > tabs.scrollWidth - 2);
  };
  tabs.addEventListener('scroll', showArrows, { passive: true });
  showArrows();
  // Hours start at 6 AM; the night is a swipe to the left. Today starts at the current hour.
  const hours = $('day').querySelector('.hour-graph .scroll');
  if (hours && oldHours != null && same) hours.scrollLeft = oldHours;
  else startAtMorning(day);
  $('day').dataset.shown = shown;
}

// ---- The hours of a day: a graph or a list ----
const hourOf = h => +h.time.slice(11, 13);
const hoursOf = day => asList ? hourList(day) : hourGraph(day);
// A small slide switch: bars on the left, lines of text on the right.
function viewSwitch(day) {
  const node = el('button', { type: 'button', class: 'view-switch', role: 'switch', 'aria-checked': String(asList), 'aria-label': 'Show hours as a list', title: 'Graph or list', onclick: () => {
    asList = !asList;
    store.set('view', asList ? 'list' : 'graph');
    node.setAttribute('aria-checked', String(asList));   // the switch itself stays, so it can slide
    $('day').querySelector('.hours, .hour-graph').replaceWith(hoursOf(day));
    startAtMorning(day);
  } });
  node.innerHTML = '<span><svg viewBox="0 0 24 24"><path d="M6 20v-7M12 20V5M18 20v-10"/></svg><svg viewBox="0 0 24 24"><path d="M5 6h14M5 12h14M5 18h14"/></svg></span>';  // constants only
  return node;
}
function startAtMorning(day) {
  const box = $('day').querySelector('.hour-graph .scroll');
  if (box && !day.isToday) alignLeft(box, box.querySelectorAll('.month')[1]);
}
const isStorm = h => h.code >= 95;
function hourGraph(day) {
  const { hours } = day, rainy = h => h.rain >= 20, anyRain = hours.some(rainy);
  return el('div', { class: 'hour-graph' }, ...warnings(hours), T.chart(hours.map((h, i) => {
    const now = day.isToday && i === 0, level = W.windLevel(h), sky = icon(h.code, h.isDay);
    sky.removeAttribute('aria-hidden');
    sky.setAttribute('role', 'img');
    sky.setAttribute('aria-label', W.describe(h.code)[0]);
    sky.title = W.describe(h.code)[0];
    return {
      value: h.temp, kind: now ? 'today' : 'future', label: now ? 'Now' : W.clock(h.time).replace(' ', ''), storm: isStorm(h),
      part: ['Night', 'Morning', 'Afternoon', 'Evening'][Math.floor(hourOf(h) / 6)],
      // Under each hour: the sky, the chance of rain, and the wind when there is a lot of it.
      below: [sky, anyRain ? el('span', { class: 'chance' }, rainy(h) ? W.percent(h.rain) : '') : '', level ? T.windMark(level) : ''],
    };
  }), { units, values: true, swipe: true, label: 'Temperature by hour', span: 8 }));
}
// Says in words when a storm or a lot of wind is coming, also for hours that have to be swiped to.
function warnings(hours) {
  const when = test => {
    const spans = [];
    hours.forEach((h, i) => { if (test(h)) { if (i && test(hours[i - 1])) spans.at(-1)[1] = h; else spans.push([h, h]); } });
    return spans.map(([from, to]) => from === to ? W.clock(from.time) : `${W.clock(from.time)} – ${W.clock(to.time)}`).join(', ');
  };
  const storm = when(isStorm), windy = hours.filter(W.windLevel), strong = windy.some(h => W.windLevel(h) === 'strong');
  const most = Math.max(...windy.map(h => Math.max(h.wind ?? 0, h.gust ?? 0)));
  return [
    storm && el('p', { class: 'warning' }, drawIcon('storm'), el('span', {}, el('b', {}, 'Thunderstorm'), ` ${storm}`)),
    windy.length && el('p', { class: `warning${strong ? ' strong' : ''}` }, T.windMark(strong ? 'strong' : 'windy'),
      el('span', {}, el('b', {}, strong ? 'Strong wind' : 'Windy'), ` ${when(W.windLevel)}, up to ${W.speed(most, units)}`)),
  ].filter(Boolean);
}
function hourList(day) {
  const row = h => el('li', {},
    el('span', { class: 'time' }, W.clock(h.time)), icon(h.code, h.isDay),
    el('span', { class: 'desc' }, W.describe(h.code)[0],
      el('small', {}, `Rain ${W.percent(h.rain)} · Wind ${W.speed(h.wind, units)}`)),
    el('span', { class: 'temp' }, W.temp(h.temp, units)));
  // Midnight to 5 AM folds into one row, except today: then those hours are happening now.
  const night = day.isToday ? [] : day.hours.filter(h => hourOf(h) < 6);
  const rest = day.hours.slice(night.length).map(row);
  if (!night.length) return el('ol', { class: 'hours' }, ...rest);
  const rains = night.map(h => h.rain).filter(r => r != null), temps = night.map(h => h.temp).filter(t => t != null);
  const fold = el('details', { open: nightOpen ? '' : null, ontoggle: event => { if (event.target.isConnected) nightOpen = event.target.open; } },
    el('summary', {},
      el('span', { class: 'desc' }, `${W.clock(night[0].time)} – ${W.clock(night.at(-1).time)}`,
        el('small', {}, `Rain ${rains.length ? `up to ${W.percent(Math.max(...rains))}` : '–'}`)),
      el('span', { class: 'temp' }, el('small', {}, 'Low'), W.temp(temps.length ? Math.min(...temps) : null, units)),
      el('span', { class: 'fold', 'aria-hidden': 'true' })),
    el('ol', {}, ...night.map(row)));
  return el('ol', { class: 'hours' }, el('li', { class: 'night' }, fold), ...rest);
}

// ---- The day graph in the card, and the calendar in a window ----
let shownMonth = null, shownDay = null;   // in the calendar
function pickMetric(next) {
  metric = next;
  store.set('metric', metric);
  render();
  document.querySelector(`${$('trend').open ? '#trend' : '#day'} [data-metric=${next}]`)?.focus({ preventScroll: true });
}

function trendCard(raw, days, day) {
  const points = raw.past ? T.toPoints(raw.past, days, raw.months) : [];
  const kept = trend?.lat === raw.latitude && trend.lon === raw.longitude && trend.today === days[0].date ? trend : null;   // what was already loaded
  trend = !raw.past ? null : { years: kept?.years, history: kept?.history, all: C.toCalendar({ history: kept?.history, past: raw.past, days, months: raw.months }),
    raw, days, points, date: day.date, today: days[0].date, lat: raw.latitude, lon: raw.longitude };
  if ($('trend').open) drawTrend();
  if (!trend) return '';
  // A tap on a bar shows that day. A week shows its first day that has a forecast; past days have none.
  const dayOf = p => days.find(d => d.date >= p.date && d.date <= (p.end ?? p.date));
  const graph = T.chart(points.map(p => ({ ...column(p), pick: Boolean(dayOf(p)) })), { units, swipe: true });
  graph.addEventListener('click', event => {
    const bar = event.target.closest('.selectable');
    if (!bar) return;
    const picked = dayOf(points[[...graph.querySelectorAll('.column')].indexOf(bar)]);
    selectedDate = picked.isToday ? null : picked.date;
    render('keep');
  });
  return el('div', { class: 'trend' },
    el('div', { class: 'trend-top' }, T.metricPicker(metric, pickMetric)),
    graph);
}
function calendarButton() {
  const node = el('button', { type: 'button', class: 'trend-open', 'aria-haspopup': 'dialog', 'aria-label': 'Calendar', title: 'Calendar', onclick: openTrend });
  node.innerHTML = '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 11h16M8 3v4M16 3v4M8 15h.01M12 15h.01M16 15h.01"/></svg></span>';  // constants only
  return node;
}
function alignLeft(box, node) {
  if (node) box.scrollLeft += node.getBoundingClientRect().left - box.getBoundingClientRect().left;
}
// Yesterday comes first, then today and the days after it. A chosen day too far ahead to be seen goes in the middle.
function startAtYesterday(box) {
  const columns = [...box.querySelectorAll('.column')], today = columns.findIndex(c => c.classList.contains('today'));
  alignLeft(box, columns[Math.max(0, today - 1)]);
  if (box.querySelector('.chosen').getBoundingClientRect().right > box.getBoundingClientRect().right) center(box);
}
// Puts the chosen day in the middle.
function center(box) {
  const day = box.querySelector('.chosen');   // offsets stay right while the window is still growing
  box.scrollLeft = day.offsetLeft + (day.offsetWidth - box.clientWidth) / 2;
}
function column(point) {
  const { date, kind, end = date } = point, monday = T.mondayOf(date), weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return {
    value: point[metric], kind, wet: point.wet, windy: point.windy, chosen: date <= trend.date && trend.date <= end, weekly: Boolean(point.end),
    label: end === date ? String(+date.slice(8)) : `${+date.slice(8)}–${+end.slice(8)}`, month: date.slice(0, 7),
    // Weeks run Monday to Sunday and take turns in color below the bars; this week is also shaded behind them.
    week: ['week', Date.parse(monday) / 864e5 % 2 ? 'odd' : '', monday === T.mondayOf(trend.today) ? 'this-week' : '',
      point.end ? 'weekly first last' : ['sunday last', 'first', '', '', '', '', 'saturday'][weekday]].filter(Boolean).join(' '),
  };
}

function drawTrend() {
  if (!trend) { closeTrend(); return; }
  drawCalendar();
  drawYears();
}
function drawCalendar() {
  const { all, today, days, history } = trend, first = C.firstMonth(today), last = C.lastMonth(all);
  $('month-title').textContent = C.title(shownMonth);
  $('month-summary').textContent = C.summary(all, shownMonth, units) || (history ? 'No data' : ' ');
  // The arrows keep their places; the ones that lead nowhere are hidden.
  for (const button of document.querySelectorAll('[data-move]')) {
    const to = C.moveMonth(shownMonth, +button.dataset.move);
    button.classList.toggle('off', to < first || to > last);
  }
  $('month').replaceChildren(C.drawMonth({ all, ym: shownMonth, today, chosen: shownDay, units, drawIcon, onPick: date => {
    shownDay = date;
    drawCalendar();
    document.querySelector(`[data-date="${date}"]`).focus({ preventScroll: true });
  } }));
  const picked = shownDay?.startsWith(shownMonth) && all.get(shownDay), day = picked && days.find(d => d.date === shownDay);
  $('month-day').replaceChildren(...(picked ? C.detail(picked, { today, units, drawIcon, onOpen: day && (() => {
    selectedDate = day.isToday ? null : day.date;
    closeTrend();
    render();
    scrollTo(0, 0);
  }) }) : ['Tap a day for its details.']));
}
for (const button of document.querySelectorAll('[data-move]')) button.addEventListener('click', () => {
  shownMonth = C.moveMonth(shownMonth, +button.dataset.move);
  drawCalendar();
});
async function loadHistory() {
  const { lat, lon, today } = trend;
  if (trend.history) return;
  $('month-status').textContent = 'Loading past weather…';
  try {
    const history = await C.fetchHistory({ lat, lon, today });
    if (trend?.lat !== lat || trend.lon !== lon) return;   // the place may have changed while waiting
    trend.history = history;
    trend.all = C.toCalendar({ history, past: trend.raw.past, days: trend.days, months: trend.raw.months });
    $('month-status').textContent = '';
    drawCalendar();
  } catch { $('month-status').textContent = 'Couldn’t load the past two years.'; }
}
function drawYears() {
  const { years } = trend;
  const compared = years && T.compareYears(years, metric);
  $('trend-years').hidden = !compared;
  if (!compared) return;
  const now = compared.at(-1), month = T.monthOf(trend.today);
  $('years-title').textContent = `${T.monthName(month.ym).slice(0, 3)}${month.soFar ? ' so far' : ''}, year by year`;
  $('trend-metrics').replaceChildren(T.metricPicker(metric, pickMetric));
  $('years-graph').replaceChildren(T.chart(compared.map(y => ({
    value: y.value, label: `’${String(y.year).slice(2)}`, kind: y === now ? 'today' : 'past', chosen: y === now,
  })), { units, values: true }));
}
function openTrend() {
  $('trend').showModal();
  history.pushState({ trend: true }, '');  // so Back closes the window, also in the Android app
  shownDay = trend.date;
  shownMonth = shownDay.slice(0, 7);
  drawTrend();
  loadYears();
  loadHistory();
}
async function loadYears() {
  const { lat, lon, today } = trend;
  $('years-status').textContent = 'Loading earlier years…';
  try {
    const years = await T.fetchYears({ lat, lon, today }, store);
    // The place may have changed while waiting.
    if (trend?.lat !== lat || trend.lon !== lon) return;
    trend.years = years;
    $('years-status').textContent = '';
    drawYears();
  } catch { $('years-status').textContent = 'Couldn’t load earlier years.'; }
}
function closeTrend() { if ($('trend').open) $('trend').close(); }
$('trend').addEventListener('close', () => { if (history.state?.trend) history.back(); });
$('trend').addEventListener('click', event => { if (event.target === $('trend') || event.target.closest('#trend-close')) closeTrend(); });

function setStatus(text, retry = false) {
  $('status').replaceChildren(text, ...(retry ? [' ', el('button', { type: 'button', onclick: () => refresh() }, 'Try again')] : []));
}
function updatedAt(at) {
  return new Date(at).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

function gpsPosition() {
  return new Promise((ok, fail) => navigator.geolocation.getCurrentPosition(
    // Two decimals is about 1 km: enough for weather, and avoids sending an exact position.
    p => ok({ lat: p.coords.latitude.toFixed(2), lon: p.coords.longitude.toFixed(2) }), fail,
    { timeout: 20000, maximumAge: 10 * 60 * 1000 }));
}

async function refresh() {
  const mine = ++request, target = place;
  render();
  setStatus(cache[target.id] ? 'Updating…' : 'Loading forecast…');
  let step = 'location';
  // Some in-app browsers never answer a location request, so always offer another way.
  const waiting = setTimeout(() => {
    if (mine !== request || step !== 'location') return;
    $('status').replaceChildren('Waiting for your location. ', el('button', { type: 'button', onclick: () => openSheet() }, 'Search for a city'));
  }, 6000);
  try {
    const at = target.id === 'gps' ? await gpsPosition() : target;
    step = 'forecast';
    const raw = await W.fetchForecast(at.lat, at.lon);
    raw.outlook ??= cache[target.id]?.raw.outlook ?? null;
    raw.past ??= cache[target.id]?.raw.past ?? null;
    cache[target.id] = { raw, at: Date.now() };
    // Places that are no longer listed anywhere are forgotten.
    const kept = new Set(['gps', target.id, place.id, ...cities.map(c => c.id), ...recent.map(p => p.id)]);
    for (const id of Object.keys(cache)) if (!kept.has(id)) delete cache[id];
    store.set('cache', cache);
    if (mine !== request) return;
    render();
    setStatus(`Updated ${updatedAt(cache[target.id].at)}`);
  } catch (err) {
    if (mine !== request) return;
    const old = cache[target.id];
    const why = step === 'location' ? "Couldn't get your location." : "Couldn't reach the weather service.";
    setStatus(old ? `${why} Showing the forecast from ${updatedAt(old.at)}.` : why, true);
    if (step === 'location' && !old) {
      openSheet(err.code === 1 ? 'Location is turned off for this app. Search for your city instead.'
        : "Couldn't get your location. Search for your city instead.");
    }
  } finally {
    clearTimeout(waiting);
  }
}

// The two places at the top: favorites first, then the latest others. Tapping one never moves them.
// Names at the top show nine letters at most.
const isLong = name => [...name].length > 9;
function shorten(name) { return isLong(name) ? `${[...name].slice(0, 9).join('').trimEnd()}…` : name; }
const topPlaces = () => {
  const loved = favs.map(id => cities.find(c => c.id === id)).filter(Boolean);
  return [...loved, ...recent.filter(p => !favs.includes(p.id))].slice(0, 2);
};
function remember(next) {
  if (next.id === 'gps' || favs.includes(next.id) || topPlaces().some(p => p.id === next.id)) return;
  recent = [next, ...recent.filter(p => p.id !== next.id && (p.name !== next.name || p.detail !== next.detail))].slice(0, 4);
  store.set('recent', recent);
}
const GPS_ICON = '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>';
// The last button: an Earth that turns. It is made once, so it never starts over.
const worldButton = el('button', { type: 'button', class: 'round', title: 'World', 'aria-label': 'World', 'aria-haspopup': 'dialog', onclick: () => { openSheet(); showTab('world'); } }, makeGlobe(28));
function drawPlaces() {
  remember(place);
  const pill = (p, look) => {
    const name = [p.name, p.detail].filter(Boolean).join(', ');
    const node = el('button', { type: 'button', title: name, 'aria-label': name, class: look ? 'round' : isLong(p.name) ? 'spot long' : 'spot', 'aria-pressed': String(p.id === place.id), onclick: () => { if (p.id !== place.id) choose(p); } }, look ? '' : el('span', {}, shorten(p.name)));
    if (look) node.innerHTML = roundIcon(look);
    return node;
  };
  const roundIcon = shape => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${shape}</svg>`;  // constants only
    $('places').replaceChildren(pill(GPS, GPS_ICON), ...topPlaces().map(p => pill(p)), worldButton, placesLine);
  underline();
}
// One line for all, so it slides from place to place. Hidden while the place shown is not among them.
const placesLine = $('places-line');
function underline() {
  const on = $('places').querySelector('[aria-pressed=true]');
  placesLine.classList.toggle('off', !on);
  if (!on) return;
  // A short mark under the middle of the name.
  placesLine.style.transform = `translateX(${on.offsetLeft + on.offsetWidth / 2 - 8}px)`;
}
new ResizeObserver(underline).observe($('places'));

function choose(next) {
  place = next;
  selectedDate = null;
  store.set('place', place);
  // Searched cities are saved; ones picked from World are only remembered as recent.
  if (place.id !== 'gps' && !place.id.startsWith('world:') && !cities.some(c => c.id === place.id)) { cities.push(place); store.set('cities', cities); }
  closeSheet();
  refresh();
}
function removeCity(city) {
  cities = cities.filter(c => c.id !== city.id);
  store.set('cities', cities);
  recent = recent.filter(p => p.id !== city.id);
  store.set('recent', recent);
  favs = favs.filter(id => id !== city.id);
  store.set('favs', favs);
  delete cache[city.id];
  store.set('cache', cache);
  if (place.id === city.id) { place = cities[0] ?? GPS; selectedDate = null; store.set('place', place); refresh(); } else drawPlaces();
  renderSaved();
}
// Up to two favorites. A recent place that gets a heart is saved as well.
function toggleFav(p) {
  const on = favs.includes(p.id);
  $('fav-note').textContent = !on && favs.length > 1 ? 'You already have 2 favorites. Tap a red heart to free a spot.' : '';
  if (!on && favs.length > 1) return;
  if (!cities.some(c => c.id === p.id)) { cities.push(p); store.set('cities', cities); }
  favs = on ? favs.filter(id => id !== p.id) : [...favs, p.id];
  store.set('favs', favs);
  drawPlaces();
  renderSaved();
  document.querySelector(`[data-fav="${p.id}"]`)?.focus({ preventScroll: true });
}
const placeButton = p => el('button', { type: 'button', class: 'pick', 'aria-current': p.id === place.id ? 'true' : null, onclick: () => choose(p) },
  p.name, p.detail ? el('small', {}, p.detail) : '');
function renderSaved() {
  const row = p => {
    const heart = el('button', { type: 'button', class: 'heart', 'data-fav': p.id, 'aria-pressed': String(favs.includes(p.id)), 'aria-label': `Favorite: ${p.name}`, onclick: () => toggleFav(p) });
    heart.innerHTML = '<svg viewBox="0 0 24 24" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.500S3.500 15.500 3.500 9.300A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 8.500 2.800c0 6.200-8.500 11.200-8.500 11.200z"/></svg>';  // constants only
    return el('li', {}, placeButton(p), heart, el('button', { type: 'button', class: 'remove', 'aria-label': `Remove ${p.name}`, onclick: () => removeCity(p) }, 'Remove'));
  };
  const others = recent.filter(p => !cities.some(c => c.id === p.id));
  $('saved-list').replaceChildren(el('li', {}, placeButton(GPS)), ...cities.map(row));
  $('recent-list').replaceChildren(...others.map(row));
  $('recent-part').hidden = !others.length;
}

// ---- World ----
let mapView = 'world';                // or the continent the map is zoomed in on
function showTab(name) {
  for (const tab of ['saved', 'world']) {
    $(`tab-${tab}`).setAttribute('aria-selected', String(tab === name));
    $(tab).hidden = tab !== name;
  }
  if (name === 'world') openWorld();
}
async function openWorld() {
  let world = null, note = 'Loading live temperatures…';
  const draw = () => {
    const pick = p => choose({ id: p.id, name: p.name, detail: p.detail, lat: p.lat, lon: p.lon });
    const go = next => { mapView = next; draw(); };
    // Everything below the map is about what the map shows: the world, or one continent.
    $('world').replaceChildren(World.drawMap({ world, view: mapView, units, onContinent: go, onPick: pick, onBack: () => go('world') }),
      World.drawScale(units),
      el('p', { class: 'world-note', role: 'status' }, ...[note].flat()),
      ...(world ? [World.drawExtremes({ world, view: mapView, units, onPick: pick }), World.drawList({ world, view: mapView, units, icon, onPick: pick })] : []));
  };
  draw();
  try {
    world = await World.fetchWorld();
    note = `Live from ${World.PLACES.length} places, estimated in between · ${updatedAt(world.at)}`;
  } catch { note = ['Couldn’t load live temperatures. ', el('button', { type: 'button', onclick: openWorld }, 'Try again')]; }
  draw();
}
$('tab-saved').addEventListener('click', () => showTab('saved'));
$('tab-world').addEventListener('click', () => showTab('world'));

// The sheet adds a history entry so Android's back button closes it.
function openSheet(note = '') {
  $('sheet-note').textContent = note;
  $('sheet-note').hidden = !note;
  $('fav-note').textContent = '';
  renderSaved();
  if (!$('sheet').hidden) return;
  $('search').value = '';
  $('results').replaceChildren();
  $('sheet').hidden = false;
  mapView = 'world';
  showTab('saved');
  document.body.classList.add('locked');
  history.pushState({ sheet: true }, '');
}
function hideSheet() {
  $('sheet').hidden = true;
  document.body.classList.remove('locked');
}
function closeSheet() {
  if ($('sheet').hidden) return;
  hideSheet();
  if (history.state?.sheet) history.back();
}

let searchTimer, searchId = 0;
function onSearch() {
  clearTimeout(searchTimer);
  const text = $('search').value.trim(), mine = ++searchId;
  if (text.length < 2) { $('results').replaceChildren(); return; }
  searchTimer = setTimeout(async () => {
    let items;
    try {
      const found = await W.searchCities(text);
      items = found.length ? found.map(c => el('li', {}, placeButton(c))) : [el('li', { class: 'note' }, `No places found for “${text}”.`)];
    } catch {
      items = [el('li', { class: 'note' }, "Couldn't search. Check your connection and try again.")];
    }
    if (mine === searchId) $('results').replaceChildren(...items);
  }, 300);
}

// The Android wrapper passes the installed version and GitHub repo in the URL.
// In a browser both are absent, and publishing has already written the version into index.html.
async function checkForUpdate() {
  const params = new URLSearchParams(location.search);
  const version = params.get('v'), repo = params.get('repo');
  if (version) $('version').textContent = `v${version}`;
  if (!version || !repo) return;
  try {
    const rel = await W.getJson(`https://api.github.com/repos/${repo}/releases/latest`);
    const apk = rel.assets.find(a => a.name.endsWith('.apk'));
    if (!apk || !W.isNewer(rel.tag_name, version)) return;
    $('update-text').textContent = `Version ${rel.tag_name.replace(/^v/, '')} is ready`;
    $('update-link').href = apk.browser_download_url;
    $('update').hidden = false;
  } catch { /* An update check must never get in the way of the weather. */ }
}

$('units').addEventListener('click', () => { units = units === 'us' ? 'metric' : 'us'; store.set('units', units); render(); });
$('place').addEventListener('click', () => openSheet());
$('sheet-close').addEventListener('click', closeSheet);
$('search').addEventListener('input', onSearch);
$('update-later').addEventListener('click', () => { $('update').hidden = true; });
addEventListener('popstate', () => { hideSheet(); closeTrend(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (Date.now() - (cache[place.id]?.at ?? 0) > STALE_MS) refresh(); else render();
});

refresh();
checkForUpdate();
setUpShare();
setUpOffline();

// Installed web app only. Skipped on localhost so edits show on reload (add ?sw to test it), and inside the Android wrapper.
async function setUpOffline() {
  const local = ['localhost', '127.0.0.1', 'appassets.androidplatform.net'].includes(location.hostname);
  if (!('serviceWorker' in navigator) || (local && !new URLSearchParams(location.search).has('sw'))) return;
  const hadApp = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A new version is ready. Don't interrupt someone picking a city; they'll get it next time.
    if (hadApp && $('sheet').hidden) location.reload();
  });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch { /* The app still works online without it. */ }
}
