// A small Earth that slowly turns, drawn from the same land dots as the World map.
import { isLand } from './world.js';

const COLUMNS = 240, ROWS = 120, TURN_MS = 40000, FRAME_MS = 66, TILT = 23.4 * Math.PI / 180;
const within = (lat, lon, south, north, west, east) => lat > south && lat < north && lon > west && lon < east;
const isDesert = (lat, lon) => within(lat, lon, 15, 32, -17, 60) || within(lat, lon, -31, -19, 115, 144) || within(lat, lon, 36, 46, 52, 108) || within(lat, lon, 25, 38, -117, -103) || within(lat, lon, -28, -18, 13, 24);
function surface(lat, lon, land) {
  if (lat > 80 || lat < -62) return [240, 247, 252];
  if (!land) return Math.abs(lat) < 28 ? [24, 118, 205] : [16, 88, 172];
  if (lat > 68 || (lat > 60 && lon > -55 && lon < -20)) return [236, 243, 248];
  if (isDesert(lat, lon)) return [226, 189, 112];
  return Math.abs(lat) < 14 ? [38, 148, 66] : lat > 54 ? [104, 150, 98] : [88, 172, 78];
}

let ground = null, sky = null;
function paint() {
  ground = new Uint8Array(COLUMNS * ROWS * 3);
  sky = new Float32Array(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) {
    const lat = 89.25 - 1.5 * row, lon = 1.5 * column - 179.25, at = row * COLUMNS + column, a = lat * Math.PI / 180, b = lon * Math.PI / 180;
    ground.set(surface(lat, lon, isLand(row - 4, column)), at * 3);
    // Wisps of cloud: waves that meet again after a full turn.
    const wisp = Math.sin(9 * a + 1.6 * Math.sin(3 * b)) * Math.cos(4 * b + 2.5 * Math.sin(4 * a + 1)) + .45 * Math.sin(11 * b - 7 * a) * Math.cos(13 * a + 5 * b);
    sky[at] = Math.max(0, Math.min(.7, (wisp - .5) * 1.4));
  }
}

// Returns a canvas of the given size in CSS pixels that keeps itself turning while it can be seen.
export function makeGlobe(size) {
  const canvas = document.createElement('canvas'), side = Math.round(size * Math.min(3, Math.max(2, devicePixelRatio || 1)));
  canvas.width = canvas.height = side;
  canvas.className = 'globe';
  canvas.setAttribute('aria-hidden', 'true');
  const brush = canvas.getContext('2d'), image = brush.createImageData(side, side), pixels = [];
  if (!ground) paint();
  // Where each pixel looks on the sphere never changes; only the longitude under it does.
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const x = (i + .5) / side * 2 - 1, y = 1 - (j + .5) / side * 2, far = Math.hypot(x, y);
    if (far >= 1) continue;
    const z = Math.sqrt(1 - far * far), up = y * Math.cos(TILT) + x * Math.sin(TILT), side_ = x * Math.cos(TILT) - y * Math.sin(TILT);
    const light = Math.max(0, -.45 * x + .5 * y + .74 * z);
    pixels.push({
      at: (j * side + i) * 4, row: Math.min(ROWS - 1, Math.floor((90 - Math.asin(up) * 180 / Math.PI) / 1.5)), column: Math.atan2(side_, z) / Math.PI * COLUMNS / 2,
      shade: .32 + .85 * light, shine: 105 * light ** 22, rim: 90 * (1 - z) ** 3, alpha: 255 * Math.min(1, (1 - far) * side / 2),
    });
  }
  const draw = turned => {
    for (const p of pixels) {
      const spin = n => p.row * COLUMNS + ((Math.floor(p.column + n * COLUMNS) % COLUMNS) + COLUMNS) % COLUMNS;
      const spot = spin(turned) * 3, cloud = sky[spin(turned * .8)];   // clouds drift behind
      for (let c = 0; c < 3; c++) {
        const base = ground[spot + c] * (1 - cloud) + 255 * cloud;
        image.data[p.at + c] = base * p.shade + p.shine + p.rim * [.35, .7, 1][c];
      }
      image.data[p.at + 3] = p.alpha;
    }
    brush.putImageData(image, 0, 0);
  };
  const start = .55;   // Africa and Europe first
  draw(start);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let last = 0, angle = start;
  const step = now => {
    if (now - last >= FRAME_MS) {
      const passed = Math.min(200, now - last);   // no jump after the app was in the background
      last = now;
      if (!calm.matches && !document.body.classList.contains('locked') && canvas.isConnected) draw(angle = (angle - passed / TURN_MS + 5) % 5);   // 5 turns bring ground and clouds back together
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return canvas;
}
