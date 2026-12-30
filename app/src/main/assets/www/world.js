// The World view: a dotted map with live temperatures, the hottest and coldest places, and all of them from cold to hot.
// The first half is data and plain logic; the second half draws it.
import * as W from './weather.js';
import { el, heatOf } from './trend.js';

export const CONTINENTS = { NA: 'North America', SA: 'South America', EU: 'Europe', AF: 'Africa', AS: 'Asia', OC: 'Australia & Oceania', AN: 'Antarctica' };

// continent | region | name | state | country | latitude | longitude
// Places with a region are the main cities, named on the map. The others are known for heat or cold.
export const PLACES = `
NA|Northeast|New York|New York|United States|40.71|-74.01
NA|Northeast|Toronto|Ontario|Canada|43.70|-79.42
NA|Southeast|Atlanta|Georgia|United States|33.75|-84.39
NA|Southeast|Miami|Florida|United States|25.77|-80.19
NA|Central|Chicago|Illinois|United States|41.85|-87.65
NA|Central|Dallas|Texas|United States|32.78|-96.81
NA|West|Los Angeles|California|United States|34.05|-118.24
NA|West|Vancouver|British Columbia|Canada|49.25|-123.12
NA|Mexico & Caribbean|Mexico City|Mexico City|Mexico|19.43|-99.13
NA|Mexico & Caribbean|Havana|Havana|Cuba|23.13|-82.38
SA|North|Bogotá|Bogota D.C.|Colombia|4.61|-74.08
SA|North|Caracas|Distrito Federal|Venezuela|10.49|-66.88
SA|Northeast|Recife|Pernambuco|Brazil|-8.05|-34.88
SA|Northeast|Salvador|Bahia|Brazil|-12.97|-38.51
SA|Andes|Lima|Lima|Peru|-12.04|-77.03
SA|Andes|La Paz|La Paz|Bolivia|-16.50|-68.15
SA|Southeast|São Paulo|São Paulo|Brazil|-23.55|-46.64
SA|Southeast|Rio de Janeiro|Rio de Janeiro|Brazil|-22.91|-43.18
SA|South|Buenos Aires|Buenos Aires F.D.|Argentina|-34.61|-58.38
SA|South|Santiago|Santiago Metropolitan|Chile|-33.46|-70.65
EU|West|London|England|United Kingdom|51.51|-0.13
EU|West|Paris|Île-de-France|France|48.85|2.35
EU|North|Stockholm|Stockholm|Sweden|59.33|18.07
EU|North|Reykjavík|Capital Region|Iceland|64.14|-21.90
EU|Central|Berlin|State of Berlin|Germany|52.52|13.41
EU|Central|Vienna|Vienna|Austria|48.21|16.37
EU|South|Madrid|Madrid|Spain|40.42|-3.70
EU|South|Rome|Lazio|Italy|41.89|12.51
EU|East|Warsaw|Masovian|Poland|52.23|21.01
EU|East|Kyiv|Kyiv City|Ukraine|50.45|30.52
AF|North|Cairo|Cairo|Egypt|30.06|31.25
AF|North|Casablanca|Casablanca-Settat|Morocco|33.59|-7.61
AF|West|Lagos|Lagos|Nigeria|6.45|3.39
AF|West|Dakar|Dakar|Senegal|14.69|-17.44
AF|East|Nairobi|Nairobi County|Kenya|-1.28|36.82
AF|East|Addis Ababa|Addis Ababa|Ethiopia|9.02|38.75
AF|Central|Kinshasa|Kinshasa|DR Congo|-4.33|15.31
AF|Central|Yaoundé|Centre|Cameroon|3.87|11.52
AF|South|Cape Town|Western Cape|South Africa|-33.93|18.42
AF|South|Johannesburg|Gauteng|South Africa|-26.20|28.04
AS|East|Tokyo|Tokyo|Japan|35.69|139.69
AS|East|Beijing|Beijing|China|39.91|116.40
AS|South|Mumbai|Maharashtra|India|19.07|72.88
AS|South|Delhi|Delhi|India|28.65|77.23
AS|Southeast|Singapore||Singapore|1.29|103.85
AS|Southeast|Bangkok|Bangkok|Thailand|13.75|100.50
AS|West|Dubai|Dubai|United Arab Emirates|25.08|55.31
AS|West|Riyadh|Riyadh Region|Saudi Arabia|24.69|46.72
AS|North & Central|Novosibirsk|Novosibirsk Oblast|Russia|55.04|82.93
AS|North & Central|Almaty|Almaty|Kazakhstan|43.25|76.92
OC|Southeast Australia|Sydney|New South Wales|Australia|-33.87|151.21
OC|Southeast Australia|Melbourne|Victoria|Australia|-37.81|144.96
OC|Northeast Australia|Brisbane|Queensland|Australia|-27.47|153.03
OC|Northeast Australia|Cairns|Queensland|Australia|-16.92|145.77
OC|West & North Australia|Perth|Western Australia|Australia|-31.95|115.86
OC|West & North Australia|Darwin|Northern Territory|Australia|-12.46|130.84
OC|New Zealand|Auckland|Auckland|New Zealand|-36.85|174.76
OC|New Zealand|Queenstown|Otago|New Zealand|-45.03|168.66
OC|Pacific Islands|Suva|Central Division|Fiji|-18.14|178.44
OC|Pacific Islands|Honolulu|Hawaii|United States|21.31|-157.86
AN|Peninsula|Esperanza Base|Trinity Peninsula|Antarctica|-63.40|-57.00
AN|Peninsula|Palmer Station|Anvers Island|Antarctica|-64.77|-64.05
AN|Ross Sea|McMurdo Station|Ross Island|Antarctica|-77.85|166.67
AN|Ross Sea|Zucchelli Station|Victoria Land|Antarctica|-74.69|164.11
AN|East coast|Davis Station|Princess Elizabeth Land|Antarctica|-68.58|77.97
AN|East coast|Casey Station|Wilkes Land|Antarctica|-66.28|110.53
AN|Queen Maud Land|Neumayer Station III|Ekström Ice Shelf|Antarctica|-70.67|-8.27
AN|Queen Maud Land|Novolazarevskaya|Schirmacher Oasis|Antarctica|-70.78|11.87
AN|Interior|South Pole Station|South Pole|Antarctica|-89.99|0
AN|Interior|Vostok Station|East Antarctic Plateau|Antarctica|-78.46|106.84
NA||Furnace Creek|California|United States|36.46|-116.87
NA||Phoenix|Arizona|United States|33.45|-112.07
NA||Mexicali|Baja California|Mexico|32.65|-115.47
NA||Hermosillo|Sonora|Mexico|29.10|-110.95
NA||Acapulco|Guerrero|Mexico|16.86|-99.89
NA||Laredo|Texas|United States|27.51|-99.51
NA||Managua|Managua|Nicaragua|12.13|-86.25
NA||Eureka|Nunavut|Canada|79.99|-85.94
NA||Resolute|Nunavut|Canada|74.70|-94.83
NA||Yellowknife|Northwest Territories|Canada|62.46|-114.35
NA||Fairbanks|Alaska|United States|64.84|-147.72
NA||Utqiagvik|Alaska|United States|71.29|-156.79
NA||Winnipeg|Manitoba|Canada|49.88|-97.15
NA||Summit Camp|Ice Sheet|Greenland|72.58|-38.46
SA||Cuiabá|Mato Grosso|Brazil|-15.60|-56.10
SA||Teresina|Piauí|Brazil|-5.09|-42.80
SA||Santiago del Estero|Santiago del Estero|Argentina|-27.80|-64.26
SA||Asunción|Asunción|Paraguay|-25.29|-57.65
SA||Maracaibo|Zulia|Venezuela|10.64|-71.61
SA||Ushuaia|Tierra del Fuego|Argentina|-54.81|-68.32
SA||Punta Arenas|Magallanes|Chile|-53.16|-70.91
SA||Uyuni|Potosí|Bolivia|-20.46|-66.83
SA||Juliaca|Puno|Peru|-15.50|-70.13
EU||Seville|Andalusia|Spain|37.38|-5.97
EU||Catania|Sicily|Italy|37.49|15.07
EU||Athens|Attica|Greece|37.98|23.73
EU||Las Palmas|Canary Islands|Spain|28.10|-15.41
EU||Longyearbyen|Svalbard|Norway|78.22|15.65
EU||Karasjok|Finnmark|Norway|69.47|25.51
EU||Kiruna|Norrbotten|Sweden|67.86|20.23
EU||Murmansk|Murmansk Oblast|Russia|68.98|33.09
EU||Vorkuta|Komi|Russia|67.50|64.03
EU||Moscow|Moscow|Russia|55.75|37.62
AF||Timbuktu|Tombouctou|Mali|16.77|-3.01
AF||Kayes|Kayes|Mali|14.45|-11.44
AF||Agadez|Agadez|Niger|16.97|7.99
AF||Khartoum|Khartoum|Sudan|15.55|32.53
AF||Faya-Largeau|Borkou|Chad|17.93|19.10
AF||Dallol|Afar|Ethiopia|14.24|40.30
AF||Djibouti|Djibouti|Djibouti|11.59|43.15
AF||In Salah|In Salah|Algeria|27.19|2.46
AF||Garissa|Garissa|Kenya|-0.45|39.65
AF||Upington|Northern Cape|South Africa|-28.45|21.26
AF||Ifrane|Fès-Meknès|Morocco|33.53|-5.11
AF||Sutherland|Northern Cape|South Africa|-32.39|20.66
AS||Kuwait City|Al Asimah|Kuwait|29.37|47.98
AS||Ahvaz|Khuzestan|Iran|31.32|48.67
AS||Basra|Basra|Iraq|30.51|47.78
AS||Jacobabad|Sindh|Pakistan|28.28|68.44
AS||Mecca|Mecca Region|Saudi Arabia|21.43|39.83
AS||Jaisalmer|Rajasthan|India|26.92|70.91
AS||Nagpur|Maharashtra|India|21.15|79.08
AS||Mandalay|Mandalay|Myanmar|22.00|96.08
AS||Chennai|Tamil Nadu|India|13.09|80.28
AS||Turpan|Xinjiang|China|42.95|89.18
AS||Oymyakon|Sakha|Russia|63.46|142.79
AS||Verkhoyansk|Sakha|Russia|67.55|133.39
AS||Yakutsk|Sakha|Russia|62.03|129.73
AS||Norilsk|Krasnoyarsk Krai|Russia|69.35|88.20
AS||Ulaanbaatar|Ulaanbaatar|Mongolia|47.91|106.88
AS||Harbin|Heilongjiang|China|45.75|126.65
AS||Mohe|Heilongjiang|China|52.97|122.53
OC||Marble Bar|Western Australia|Australia|-21.17|119.75
OC||Port Hedland|Western Australia|Australia|-20.31|118.60
OC||Oodnadatta|South Australia|Australia|-27.55|135.45
OC||Birdsville|Queensland|Australia|-25.90|139.35
OC||Alice Springs|Northern Territory|Australia|-23.70|133.88
OC||Mount Isa|Queensland|Australia|-20.73|139.49
OC||Kalgoorlie|Western Australia|Australia|-30.75|121.47
OC||Hobart|Tasmania|Australia|-42.88|147.33
OC||Thredbo|New South Wales|Australia|-36.50|148.30
OC||Port Moresby|National Capital|Papua New Guinea|-9.44|147.18
AN||Concordia Station|Dome C|Antarctica|-75.10|123.33
AN||Kunlun Station|Dome A|Antarctica|-80.42|77.12
AN||Dome Fuji Station|Queen Maud Land|Antarctica|-77.32|39.70
AN||Rothera Station|Adelaide Island|Antarctica|-67.57|-68.13
AN||Byrd Station|Marie Byrd Land|Antarctica|-80.02|-119.53
`.trim().split('\n').map(line => {
  const [continent, region, name, state, country, lat, lon] = line.split('|');
  return { continent, region, id: `world:${lat},${lon}`, name, detail: [state, country].filter((part, i, all) => part && part !== all[i + 1]).join(', '), lat: +lat, lon: +lon };
});

// Land as dots, 1.5 degrees apart: 116 rows from 83.25 north, 240 dots each from 179.25 west, four dots to a hex digit.
// Made from Natural Earth's land outlines (public domain).
const LAND =
  '000000000000000000000003fe0000000000000000000000000000000000000000000000001ffff3ffffff8e0000000000000000000000000000000000000000000000fc7f9ffffffff000'
  + '000fc00180000007c00000000000000000000000043b7bf87fffffffe00000f80000000000001c0000000000000000000000c00007e03fffffffe00000700000000000000c000000000000'
  + '00000000003d8e308000ffffffe0000000000001e00003fff0000f000000000000000700000000003fffffc000000000000600003fff8000000000000000000007bacecfc0001fffff8000'
  + '00000000180303fffffffc06000000c0010000023fc0cfff0007ffff8000000000001c077ffffffffcfff80001001fffc0f23ffac10fe00fffff00000007fc0000877fffffffffffffc07c'
  + 'c07ffffffff0c37981e007fff00000003fffc637fbbfffffffffffffffffec0fffffffffffff81fe0fff800000007fffe3ffff7fffffffffffffffff187ffffffffffffd0fe407f8007e00'
  + '00fc7e1fffffffffffffffffffffff0007fffffffffff360f803f800300003f9fffffffffffffffffffffffffe003fffffffffffc08e3001f00000000ff3fffffffffffffffffffffffbfc'
  + '003ffbffffffff800fc000600000001ff3ffffffffffffffffffffff07c0000f801fffffff800fcc00000000000ff0ffffffffffffffffffff2618000001c001ffffffc007fe0000000008'
  + '00e0fffffffffffffffffff800700000040000fffffffc07fe000000000c06e3fffffffffffffffffff000f800002000007fffffff9fffc0000000160207ffffffffffffffffffc000f000'
  + '000000013fffffff9fffe0000000371ffffffffffffffffffffffe00e000000000001fffffffdfffc0000000079ffffffffffffffffffffffe008000000000001ffffffffff3000000000c'
  + '7ffffffffffffffffffffffd000000000000000fffffffffd87000000005fffffffffffffffffffffff80000000000000007fffffffff80800000003fffffffffffffffffffffff8000000'
  + '0000000007ffffffffff0000000001fffff27f1ffffffffffffff00000000000000007ffffffffe80000000001ff3fe03e3fffffffffffffe30000000000000007ffffffff80000000003f'
  + 'c18fe00f1fffffffffffff070000000000000007ffffffff00000000003f8067e79f8ffffffffffffc000000000000000007fffffffe00000000003f00263fff8fffffffffff5806000000'
  + '0000000003fffffffc00000000003f00233fff8ffffffffffe1c040000000000000001fffffff800000000000e2e003fffffffffffffff8c1c0000000000000001fffffff800000000000d'
  + 'fe00c2ffffffffffffff0cfc00000000000000007ffffff000000000001ffe0000ffffffffffffff00e000000000000000003fffffc000000000003fffc601ffffffffffffff8100000000'
  + '000000000007ffffc000000000003ffff7ffffffffffffffff8000000000000000000017ff904000000000007fffffffff3fffffffffff800000000000000000001bfe00400000000001ff'
  + 'fffffcff9fffffffffff8000000000000000000005fe00680000000003fffffffeff87ffffffffff0000000000000000000004fe00000000000003fffffffe7fcc07fffffffe0000000000'
  + '0000000000007e00000000000007ffffffff3ffe03fffffffc80000000000000000000003e00100000000007ffffffffbfff03ffe7ffe000000000000000000000003e0c0e0000000007ff'
  + 'ffffff9ffe007fc3fe0000000000000000000000001f1c00c000000007ffffffff9ffc007f01fec0000000000000000000000007f8000000000007ffffffffcff8007e01fe00c000000000'
  + '000000000000013f000000000007ffffffffcfe0007c017f008000000000000000000000001f800000000007fffffffff7800038007f8080000000000000000000000003000000000007ff'
  + 'fffffffc000038003f8020000000000000000000000001014000000003fffffffff8c0001800070050000000000000000000000000837e00000001ffffffffffc000180002000000000000'
  + '00000000000000004fff00000001ffffffffff800014006000300000000000000000000000000fff80000000ffffffffff800004001000100000000000000000000000000ffff80000003f'
  + '1fffffff0000000098060000000000000000000000000007fffc0000000003ffffff00000000d80c000000000000000000000000000ffffc0000000003fffffe00000000683e0000000000'
  + '00000000000000001ffffe0000000003fffff800000000387ee40000000000000000000000003fffff8000000003fffff000000000187c048000000000000000000000003fffffc0000000'
  + '03ffffe0000000001c7d805800000000000000000000003ffffffc00000001ffffe0000000000e08487f00000000000000000000003fffffff00000000ffffc0000000000600000f800000'
  + '00000000000000003fffffff80000000ffffc0000000000320004fc0800000000000000000001fffffff800000007fffc0000000000038000f60200000000000000000000fffffff000000'
  + '007fffe0000000000000200030000000000000000000000ffffffe000000007fffe00000000000000000000000000000000000000007fffffe000000007fffe000000000000001e1000000'
  + '000000000000000007fffffc00000000ffffe08000000000000be3000000000000000000000003fffffc00000000ffffe1c000000000001fe3800000000000000000000000fffffc000000'
  + '00ffff878000000000003ffb8000000000000000000000007ffffc00000000ffff078000000000007fffc000000000000000000000007ffff8000000007ffe03000000000001ffffe00400'
  + '0000000000000000007ffff8000000007fff07000000000007fffff002000000000000000000007fffe0000000003fff0700000000000ffffff800000000000000000000007fff00000000'
  + '003ffe0600000000000ffffffc00000000000000000000007fff00000000003ffc0000000000000ffffffc00000000000000000000007fff00000000003ffc0000000000000ffffffc0000'
  + '000000000000000000fffe00000000001ff800000000000007fffffc0000000000000000000000fffc00000000000ff000000000000007fffffc0000000000000000000000fff800000000'
  + '000fe000000000000007f87ffc0000000000000000000000fff000000000000f8000000000000007e02ff80000000000000000000000ffc00000000000000000000000000000000ff00010'
  + '000000000000000001ffc000000000000000000000000000000007f00008000000000000000001ff800000000000000000000000000000000340000e000000000000000001fe0000000000'
  + '00000000000000000000000000000c000000000000000001f80000000000000000000000000000000000600008000000000000000001f80000000000000000000000000000000000600030'
  + '000000000000000003f000000000000000000000000000000000000000c0000000000000000003e000000000000000000000000000000000000001c0000000000000000003f00000000000'
  + '000000000000000000000000000000000000000000000003e00000000000000000000000000000000000000000000000000000000003c00000000000000000000000000000000000000000'
  + '000000000000000003c18000000000000000000000000000000000000000000000000000000001e00000000000000000000000000000000000000000000000000000000000f80000000000'
  + '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000'
  + '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000'
  + '00000000000000000000000000000000000000000000000000c000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000'
  + '000000000000000000180000000000000000003c0000201e7c7fe000000000000000000000000010000000000000000007fffc07ffffffffffe00000000000000000000000fc0000000000'
  + '000007fffffc3fffffffffffffc000000000000000000001de00000000137ffffffffffcffffffffffffffff800000000000000008001e00000001ffffffffffffffffffffffffffffffc0'
  + '00000000007807fffffe00000003fffffffffffffffffffffffffffffe00000003ffffffffffffe00000003ffffffffffffffffffffffffffffff8000002cffffffffffffc0000000fffff'
  + 'fffffffffffffffffffffffffff8000018fffffffffffff00001e0fffffffffffffffffffffffffffffffffe00000003fffffffffffc010fc007ffffffffffffffffffffffffffffffe000'
  + '00007ffffffffffffffc018ffffffffffffffffffffffffffffffffff00000003fffffffffffffffffffffffffffffffffffffffffffffffffffff00ffc0007fffffffffffffffffffffff'
  + 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'
  + 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

export const isLand = (row, column) => row >= 0 && row < 116 && Boolean(parseInt(LAND[(row * 240 + column) >> 2], 16) & (8 >> (column & 3)));

// Points on a globe, so that distances are right near the poles and across the date line.
const rad = Math.PI / 180;
const onGlobe = ({ lat, lon }) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
const GLOBE = PLACES.map(onGlobe);
const closeness = ([a, b, c], [d, e, f]) => a * d + b * e + c * f;

// The continent of the nearest place in the list, except around the Mediterranean, where the nearest one is often across the water.
export function continentOf({ lat, lon }) {
  if (lat < -60) return 'AN';
  if (lat < 37.3 && lat > 0 && lon > -19 && lon < 33 && !(lat > 34 && lon > 11.5)) return 'AF';
  if ((lat > 35 && lat < 41.3 && lon > 27 && lon < 50) || (lat < 43 && lat > 35 && lon > 39 && lon < 60)) return 'AS';
  const spot = onGlobe({ lat, lon });
  let best = 0;
  for (let i = 1; i < GLOBE.length; i++) if (closeness(GLOBE[i], spot) > closeness(GLOBE[best], spot)) best = i;
  return PLACES[best].continent;
}

// The weather in every place right now, in one request. Kept for a while, as each place counts toward the daily limit.
let live = null;
export async function fetchWorld(now = Date.now()) {
  if (live && now - live.at < 20 * 60 * 1000) return live;
  const q = new URLSearchParams({ latitude: PLACES.map(p => p.lat), longitude: PLACES.map(p => p.lon), current: 'temperature_2m,weather_code,is_day' });
  const answer = await W.getJson(`https://api.open-meteo.com/v1/forecast?${q}`);
  live = { at: now, places: new Map(PLACES.map((p, i) => [p.id, answer[i].current])) };
  return live;
}

// The hottest and coldest place, of all or of one continent.
export function extremes(world, continent = null) {
  const temp = p => world.places.get(p.id)?.temperature_2m;
  const known = PLACES.filter(p => (!continent || p.continent === continent) && temp(p) != null).sort((a, b) => temp(b) - temp(a));
  return known.length ? { hot: known[0], cold: known.at(-1) } : null;
}

// ---- The map ----
// Map colors: each one is used below its limit in °F, the last one for everything hotter.
const SCALE = [['#9a7bff', -20], ['#5b7cff', 10], ['#4fb0ff', 33], ['#55d3cf', 50], ['#a5dc78', 65], ['#ffd65c', 78], ['#ff8f2e', 90], ['#f2382c', Infinity]];
const colorOf = c => SCALE.findIndex(([, limit]) => c * 9 / 5 + 32 < limit);
export const drawScale = units => el('div', { class: 'map-scale', 'aria-hidden': 'true' }, ...SCALE.map(([color, limit]) => {
  const part = el('span', {}, limit === Infinity ? '' : el('i', {}, `${Math.round(units === 'us' ? limit : (limit - 32) * 5 / 9)}°`));
  part.style.background = color;   // set from code because the page's security rules block style attributes
  return part;
}));

let landDots = null;
function land() {
  if (landDots) return landDots;
  landDots = [];
  for (let i = 0; i < 116 * 240; i++) {
    if (!isLand(Math.floor(i / 240), i % 240)) continue;
    const spot = { lat: 83.25 - 1.5 * Math.floor(i / 240), lon: 1.5 * (i % 240) - 179.25 };
    landDots.push({ ...spot, column: i % 240, continent: continentOf(spot), globe: onGlobe(spot) });
  }
  return landDots;
}
// Between the places, the temperature is an estimate: the average of all of them, where near ones count far more.
function colorLand(world) {
  if (world.colored) return;
  const known = PLACES.map((p, i) => [GLOBE[i], world.places.get(p.id)?.temperature_2m]).filter(([, t]) => t != null);
  world.colored = land().map(dot => {
    let sum = 0, weights = 0;
    for (const [globe, t] of known) {
      const away = 1.0002 - closeness(globe, dot.globe), weight = 1 / (away * away);
      sum += t * weight; weights += weight;
    }
    return colorOf(sum / weights);
  });
}

// What each view shows, in degrees: west, east, south, north.
const FRAMES = { world: [-180, 180, -86, 85], NA: [-168, -52, 7, 75], SA: [-86, -31, -57, 14], EU: [-26, 48, 34, 72], AF: [-20, 53, -36, 38], AS: [30, 147, -11, 74], OC: [111, 181, -49, 2], AN: [-32, 32, -28, 28] };
const NAMES = { NA: [-100, 50], SA: [-58, -14], EU: [17, 53], AF: [18, 10], AS: [92, 50], OC: [134, -31], AN: [15, -79] };
// Antarctica is seen from above the pole. Oceania goes on past the date line.
const project = (view, { lat, lon }) => view === 'AN' ? [(90 + lat) * Math.sin(lon * rad), -(90 + lat) * Math.cos(lon * rad)] : [view === 'OC' && lon < -120 ? lon + 360 : lon, -lat];

// view: 'world' or a continent. Tapping picks a continent, or a city once zoomed in.
export function drawMap({ world, view, units, onContinent, onPick, onBack }) {
  const whole = view === 'world', top = world && extremes(world, whole ? null : view);
  const at = p => project(view, p), temp = p => W.temp(world.places.get(p.id)?.temperature_2m, units);
  let [x1, x2, south, north] = FRAMES[view], y1 = -north, y2 = -south;
  if (!whole) {
    for (const p of top ? [top.hot, top.cold] : []) {   // the hottest and coldest must be in the picture
      const [x, y] = at(p);
      x1 = Math.min(x1, x - 5); x2 = Math.max(x2, x + 5); y1 = Math.min(y1, y - 5); y2 = Math.max(y2, y + 5);
    }
    const more = (y2 - y1) * 1.05 - (x2 - x1);   // never taller than wide
    if (more > 0) { x1 -= more / 2; x2 += more / 2; }
  }
  const wide = x2 - x1, high = y2 - y1, size = wide * (whole ? .031 : .034);

  // Land dots by color; around a chosen continent they are faint.
  if (world) colorLand(world);
  const paths = {};
  land().forEach((dot, i) => {
    if (view === 'AN' && (dot.continent !== 'AN' || dot.column % Math.min(24, Math.max(1, Math.round(.8 / Math.cos(dot.lat * rad)))))) return;
    const [x, y] = at(dot);
    if (x < x1 || x > x2 || y < y1 || y > y2) return;
    const key = `${world ? world.colored[i] : 'none'} ${whole || dot.continent === view ? '' : 'far'}`;
    paths[key] = (paths[key] ?? '') + `M${x.toFixed(2)} ${y.toFixed(2)}h0`;
  });

  // Names are placed one by one, beside their dot, wherever there is still room.
  const taken = [];
  const label = (text, x, y, scale, kind, sides) => {
    const s = size * scale, tag = kind.endsWith('-tag'), w = text.length * s * .6 + (tag ? s * .5 : 0), h = tag ? s * 1.4 : s, gap = s * (tag ? .9 : .75);
    const spots = sides === 'middle' ? [0, 1.6, -1.6, 3.2, -3.2].map(n => [x - w / 2, y - h / 2 + n * s])
      : [[x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y - gap - h], [x - w / 2, y + gap],
        ...[y - gap * .6 - h, y + gap * .6].flatMap(b => [[x + gap * .4, b], [x - gap * .4 - w, b]])];
    const free = spots.find(([a, b]) => a > x1 && a + w < x2 && b > y1 && b + h < y2 && !taken.some(([c, d, e, f]) => a < e && a + w > c && b < f && b + h > d));
    if (!free) return '';
    const [a, b] = free;
    taken.push([a, b, a + w, b + h]);
    return `${tag ? `<rect class="${kind}" x="${a}" y="${b}" width="${w}" height="${h}" rx="${h / 2}"/>` : ''}<text class="${kind}" x="${a + w / 2}" y="${b + h / 2 + s * .36}" text-anchor="middle" font-size="${s}">${text}</text>`;
  };
  const dot = (p, r, kind) => { const [x, y] = at(p); return `<circle class="${kind}" cx="${x}" cy="${y}" r="${size * r}"/>`; };
  const cities = whole || !world ? [] : PLACES.filter(p => p.continent === view && p.region && p !== top.hot && p !== top.cold);
  const keepClear = p => { const [x, y] = at(p), r = size * .4; taken.push([x - r, y - r, x + r, y + r]); };
  if (top) [top.hot, top.cold].forEach(keepClear);
  const extreme = (p, kind) => dot(p, .5, `ring ${kind}`) + dot(p, .5, kind) + label(whole ? temp(p) : `${p.name} ${temp(p)}`, ...at(p), whole ? 1.05 : 1.12, `${kind}-tag`);
  const extremeMarks = top ? extreme(top.hot, 'hot-spot') + extreme(top.cold, 'cold-spot') : '';   // first, so they always get their names
  cities.forEach(keepClear);
  const marks = (whole ? Object.entries(NAMES).map(([key, [lon, lat]]) => label(CONTINENTS[key].split(' &')[0], lon, -lat, 1, 'continent-name', 'middle')).join('')
      : cities.map(p => dot(p, .3, 'city-dot') + label(`${p.name} ${temp(p)}`, ...at(p), .95, 'city-label')).join('')) + extremeMarks;

  const svg = el('div', { class: 'map-picture', role: 'img', 'aria-label': whole ? 'World map colored by temperature' : `${CONTINENTS[view]} colored by temperature`, onclick: event => {
    const box = svg.getBoundingClientRect(), x = x1 + (event.clientX - box.left) / box.width * wide, y = y1 + (event.clientY - box.top) / box.height * high;
    if (whole) { onContinent(continentOf({ lat: -y, lon: x })); return; }
    const away = p => Math.hypot(at(p)[0] - x, at(p)[1] - y), near = [...cities, ...(top ? [top.hot, top.cold] : [])].sort((a, b) => away(a) - away(b))[0];
    if (near && away(near) < wide * .08) onPick(near);
  } });
  // Only numbers, and names from the lists above, go into this markup.
  svg.innerHTML = `<svg viewBox="${x1} ${y1} ${wide} ${high}" aria-hidden="true"><g class="land" stroke-width="${view === 'AN' ? .8 : whole ? 1.3 : 1.15}">${Object.entries(paths).map(([key, d]) => {
    const [color, far] = key.split(' ');
    return `<path${far ? ' class="far"' : ''} stroke="${SCALE[color]?.[0] ?? '#4a6277'}" d="${d}"/>`;
  }).join('')}</g>${marks}</svg>`;
  return el('div', { class: 'world-map' }, whole ? '' : el('div', { class: 'map-bar' }, el('button', { type: 'button', class: 'map-back', onclick: onBack }, '‹ World'), el('b', {}, CONTINENTS[view])),
    world ? el('span', { class: 'map-live', 'aria-hidden': 'true' }, 'Live') : '', svg);
}

// ---- The lists ----
const inView = view => PLACES.filter(p => view === 'world' || p.continent === view);
export function drawExtremes({ world, view, units, onPick }) {
  const found = extremes(world, view === 'world' ? null : view);
  if (!found) return '';
  const card = (p, kind) => el('button', { type: 'button', class: `extreme-card ${kind}`, onclick: () => onPick(p) },
    el('span', { class: 'kind' }, kind === 'hot-card' ? 'Hottest' : 'Coldest'), el('b', {}, W.temp(world.places.get(p.id).temperature_2m, units)),
    el('span', { class: 'who' }, p.name), el('small', {}, p.detail));
  return el('div', {}, el('h4', {}, `${view === 'world' ? 'On Earth' : CONTINENTS[view]} right now`),
    el('div', { class: 'extreme-row' }, card(found.cold, 'cold-card'), card(found.hot, 'hot-card')));
}

// Every place in view, coldest first.
export function drawList({ world, view, units, icon, onPick }) {
  const now = p => world.places.get(p.id), known = inView(view).filter(p => now(p)?.temperature_2m != null);
  return el('div', {}, el('h4', {}, `${known.length} places, coldest to hottest`),
    el('ol', { class: 'world-list' }, ...known.sort((a, b) => now(a).temperature_2m - now(b).temperature_2m).map(p => el('li', {},
      el('button', { type: 'button', onclick: () => onPick(p) },
        el('span', { class: `city-temp ${heatOf(now(p).temperature_2m)}` }, W.temp(now(p).temperature_2m, units)),
        el('span', { class: 'city-name' }, el('b', {}, p.name), el('small', {}, `${p.detail}${view !== 'world' || p.continent === 'AN' ? '' : ` · ${CONTINENTS[p.continent].split(' &')[0]}`}`)),
        icon(now(p).weather_code, now(p).is_day === 1))))));
}
