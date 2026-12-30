// Talks to Open-Meteo and shapes its answer for the screen. No DOM code here.
// Data is always fetched in metric; units are converted when shown, so the toggle works offline.

export async function getJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export const MAX_DAYS = 30;

// Hourly detail for 16 days (the most the API offers), then daily estimates up to MAX_DAYS.
// The long-range part is a bonus: if it fails, raw.outlook is null and the forecast still works.
export async function fetchForecast(lat, lon) {
  const [raw, outlook, past, months] = await Promise.all([
    fetchDetailed(lat, lon), fetchOutlook(lat, lon).catch(() => null), fetchPast(lat, lon).catch(() => null),
    fetchMonths(lat, lon).catch(() => null)]);
  return { ...raw, outlook, past, months };
}

// The last 60 days, for the graph. A bonus too: without it the graph is left out.
async function fetchPast(lat, lon) {
  const q = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', past_days: 60, forecast_days: 1,
    daily: 'temperature_2m_max,temperature_2m_min,temperature_2m_mean,weather_code,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max',
  });
  return toTemperatures(await getJson(`https://api.open-meteo.com/v1/forecast?${q}`));
}

// This month and the three after it, averaged over all model runs. Only for the graph, and a bonus as well.
async function fetchMonths(lat, lon) {
  const q = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 124, models: 'ecmwf_seasonal_ensemble_mean_seamless',
    daily: 'temperature_2m_max,temperature_2m_min,temperature_2m_mean',
  });
  return toTemperatures(await getJson(`https://seasonal-api.open-meteo.com/v1/seasonal?${q}`));
}
const toTemperatures = ({ daily: d }) =>
  d.time.map((date, i) => ({ date, max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], avg: d.temperature_2m_mean[i],
    code: d.weather_code?.[i], mm: d.precipitation_sum?.[i], wind: d.wind_speed_10m_max?.[i], gust: d.wind_gusts_10m_max?.[i] }));

async function fetchOutlook(lat, lon) {
  const q = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: MAX_DAYS + 1,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,sunrise,sunset',
  });
  return toOutlook(await getJson(`https://seasonal-api.open-meteo.com/v1/seasonal?${q}`));
}

// The long-range service returns about 50 model runs per day. Boil them down to an average,
// a likely range for the high (middle 80% of runs), and the share of runs with rain or snow.
export function toOutlook({ daily: d }) {
  const runs = (name, i) => Object.keys(d)
    .filter(k => k === name || k.startsWith(name + '_member')).map(k => d[k][i]).filter(v => v != null);
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  return d.time.map((date, i) => {
    const highs = runs('temperature_2m_max', i).sort((a, b) => a - b);
    const wet = runs('precipitation_sum', i);
    return {
      date, max: mean(highs), min: mean(runs('temperature_2m_min', i)),
      maxLow: highs[Math.floor((highs.length - 1) * 0.1)], maxHigh: highs[Math.ceil((highs.length - 1) * 0.9)],
      rain: wet.length ? Math.round(100 * wet.filter(mm => mm >= 1).length / wet.length) : null,
      wind: mean(runs('wind_speed_10m_max', i)), sunrise: d.sunrise[i], sunset: d.sunset[i],
    };
  }).filter(day => day.max != null);
}

function fetchDetailed(lat, lon) {
  const q = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 16,
    current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset',
    hourly: 'temperature_2m,weather_code,precipitation_probability,wind_speed_10m,wind_gusts_10m,is_day',
  });
  return getJson(`https://api.open-meteo.com/v1/forecast?${q}`);
}

export async function searchCities(name) {
  const q = new URLSearchParams({ name, count: 8, language: 'en', format: 'json' });
  const { results = [] } = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${q}`);
  return results.map(r => ({
    id: String(r.id), name: r.name, lat: r.latitude, lon: r.longitude,
    detail: [r.admin1, r.country].filter(Boolean).join(', '),
  }));
}

// Clock time at the forecast's location, as "YYYY-MM-DDTHH:MM" like the API uses.
export function localNow(offsetSeconds, now = Date.now()) {
  return new Date(now + offsetSeconds * 1000).toISOString().slice(0, 16);
}

// Turns the API's column arrays into days with their own hours. Past days and hours are dropped.
export function toDays(raw, now = Date.now()) {
  const here = localNow(raw.utc_offset_seconds, now);
  const today = here.slice(0, 10);
  const { daily: d, hourly: h } = raw;
  const hours = h.time.map((time, i) => ({
    time, temp: h.temperature_2m[i], code: h.weather_code[i],
    rain: h.precipitation_probability[i], wind: h.wind_speed_10m[i], gust: h.wind_gusts_10m?.[i], isDay: h.is_day[i] === 1,
  }));
  const detailed = d.time.map((date, i) => ({
    date, isToday: date === today, code: d.weather_code[i],
    max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], avg: d.temperature_2m_mean?.[i],
    rain: d.precipitation_probability_max[i], wind: d.wind_speed_10m_max[i], gust: d.wind_gusts_10m_max?.[i],
    sunrise: d.sunrise[i], sunset: d.sunset[i],
    hours: hours.filter(x => x.time.startsWith(date) && x.time.slice(0, 13) >= here.slice(0, 13)),
  }));
  const last = d.time[d.time.length - 1];
  const later = (raw.outlook ?? []).filter(o => o.date > last).map(o => ({ ...o, isOutlook: true, hours: [] }));
  return [...detailed, ...later].filter(day => day.date >= today).slice(0, MAX_DAYS);
}

// WMO weather codes -> [label, icon]
const CODES = {
  0: ['Clear', 'clear'], 1: ['Mostly clear', 'partly'], 2: ['Partly cloudy', 'partly'], 3: ['Overcast', 'cloud'],
  45: ['Fog', 'fog'], 48: ['Freezing fog', 'fog'],
  51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Heavy drizzle', 'rain'],
  56: ['Freezing drizzle', 'rain'], 57: ['Freezing drizzle', 'rain'],
  61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'],
  66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'],
  80: ['Light showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'rain'],
  85: ['Snow showers', 'snow'], 86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm, hail', 'storm'], 99: ['Thunderstorm, hail', 'storm'],
};
export const describe = code => CODES[code] ?? ['Unknown', 'cloud'];

// Long-range days have no single "condition", only odds.
export function describeOutlook(day) {
  if (day.rain == null) return ['Outlook', 'cloud'];
  const kind = day.max <= 1 ? 'snow' : 'rain';
  if (day.rain >= 60) return [`${kind === 'snow' ? 'Snow' : 'Rain'} likely`, kind];
  if (day.rain >= 35) return [`Chance of ${kind}`, kind];
  return ['Mostly dry', 'partly'];
}

// 'rain' or 'snow' when a day will probably have some, matching the icons at the top; otherwise null.
export function wetKind(day) {
  const kind = day.code == null ? '' : describe(day.code)[1];
  if (kind === 'snow') return 'snow';
  if (kind === 'rain' || kind === 'storm') return 'rain';
  return day.rain >= 35 ? (day.max <= 1 ? 'snow' : 'rain') : null;
}

// Wind worth pointing out, in km/h: 'windy' from about 20 mph or gusts of 35, 'strong' from about 30 mph or gusts of 45.
export const windLevel = ({ wind = 0, gust = 0 }) => wind >= 50 || gust >= 72 ? 'strong' : wind >= 32 || gust >= 56 ? 'windy' : null;

export const temp = (c, units) => c == null ? '–' : `${Math.round(units === 'us' ? c * 9 / 5 + 32 : c)}°`;
export const speed = (k, units) => k == null ? '–' : units === 'us' ? `${Math.round(k / 1.609344)} mph` : `${Math.round(k)} km/h`;
export const amount = (mm, units) => units === 'us' ? `${(mm / 25.4).toFixed(mm > 0 && mm < 2.5 ? 2 : 1)} in` : `${mm.toFixed(mm < 10 ? 1 : 0)} mm`;
export const percent = p => p == null ? '–' : `${p}%`;

export function clock(iso, withMinutes = false) {
  const [h, m] = iso.slice(11, 16).split(':');
  return `${h % 12 || 12}${withMinutes ? ':' + m : ''} ${h < 12 ? 'AM' : 'PM'}`;
}
export function dayName(date, style = 'short') {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', style === 'short'
    ? { weekday: 'short', timeZone: 'UTC' }
    : { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

// "Jan 08"
export const shortDate = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });

export function isNewer(candidate, installed) {
  const parts = v => v.replace(/^v/, '').split('.').map(Number);
  const a = parts(candidate), b = parts(installed);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}
