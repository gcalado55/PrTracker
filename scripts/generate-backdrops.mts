/**
 * Generates the contour lines of the topographic backdrop (docs/brand.md) and
 * writes them to src/components/topo/topo-paths.ts as two SVG path strings:
 * thin "minor" lines and every 4th, heavier "major" line.
 *
 * Run it again only to change the look (seed, density, smoothness):
 *   node scripts/generate-backdrops.mts
 *
 * How: a smooth, seeded height map (a few soft hills plus layered noise) is
 * cut at evenly spaced heights with marching squares. The pieces are joined
 * into lines, simplified, and drawn as smooth quadratic curves. No packages,
 * so it runs on plain Node (24+ runs TypeScript directly).
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The artwork is 640 × 1200 units. The app scales it to cover the screen
// (taller than any phone in portrait, with room for the drift).
const WIDTH = 640;
const HEIGHT = 1200;
const STEP = 5; // grid size for marching squares, in units
const LEVELS = 24; // number of contour heights
const MAJOR_EVERY = 4;
const SIMPLIFY = 0.6; // Ramer–Douglas–Peucker tolerance, in units
const MIN_LENGTH = 40; // drop tiny fragments and specks
const SEED = 0x5eed_7090;

type Point = [number, number];

// ---------- height map ----------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(SEED);

// Value noise on a 256 × 256 lattice, smoothly interpolated.
const LATTICE = 256;
const lattice = Float64Array.from({ length: LATTICE * LATTICE }, () => random());
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
function valueNoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = fade(x - xi);
  const ty = fade(y - yi);
  const at = (i: number, j: number) => lattice[(((j % LATTICE) + LATTICE) % LATTICE) * LATTICE + (((i % LATTICE) + LATTICE) % LATTICE)];
  const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * tx;
  const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * tx;
  return a + (b - a) * ty;
}
function fbm(x: number, y: number) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  for (let o = 0; o < 3; o++) {
    sum += amp * valueNoise(x * freq, y * freq);
    amp *= 0.4;
    freq *= 2;
  }
  return sum;
}

// A few soft hills and hollows give the map its "summits".
const hills = Array.from({ length: 7 }, (_, i) => ({
  x: random() * WIDTH,
  y: (i + 0.5) * (HEIGHT / 7) + (random() - 0.5) * 120,
  r: 140 + random() * 160,
  h: (random() < 0.75 ? 1 : -0.7) * (0.8 + random() * 0.7),
}));

function height(x: number, y: number) {
  let h = 1.4 * fbm(x / 340, y / 340);
  for (const hill of hills) {
    const d2 = (x - hill.x) ** 2 + (y - hill.y) ** 2;
    h += hill.h * Math.exp(-d2 / (2 * hill.r * hill.r));
  }
  return h;
}

// ---------- marching squares ----------

const cols = Math.ceil(WIDTH / STEP) + 1;
const rows = Math.ceil(HEIGHT / STEP) + 1;
const field = new Float64Array(cols * rows);
let min = Infinity;
let max = -Infinity;
for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
    const v = height(i * STEP, j * STEP);
    field[j * cols + i] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
}
const v = (i: number, j: number) => field[j * cols + i];

/** Contour lines at one height, as polylines. Edges are named so pieces join exactly. */
function contour(level: number): Point[][] {
  const points = new Map<string, Point>();
  const links = new Map<string, string[]>();

  // Point where the contour crosses the edge from (i,j) to its right ('h') or down ('v') neighbour.
  function edge(i: number, j: number, dir: 'h' | 'v'): string {
    const key = `${dir}${i},${j}`;
    if (!points.has(key)) {
      const a = v(i, j);
      const b = dir === 'h' ? v(i + 1, j) : v(i, j + 1);
      const t = (level - a) / (b - a);
      points.set(key, dir === 'h' ? [(i + t) * STEP, j * STEP] : [i * STEP, (j + t) * STEP]);
    }
    return key;
  }
  function link(a: string, b: string) {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  }

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const tl = v(i, j) > level ? 8 : 0;
      const tr = v(i + 1, j) > level ? 4 : 0;
      const br = v(i + 1, j + 1) > level ? 2 : 0;
      const bl = v(i, j + 1) > level ? 1 : 0;
      const c = tl | tr | br | bl;
      if (c === 0 || c === 15) continue;
      const top = () => edge(i, j, 'h');
      const bottom = () => edge(i, j + 1, 'h');
      const left = () => edge(i, j, 'v');
      const right = () => edge(i + 1, j, 'v');
      switch (c) {
        case 1: case 14: link(left(), bottom()); break;
        case 2: case 13: link(bottom(), right()); break;
        case 3: case 12: link(left(), right()); break;
        case 4: case 11: link(top(), right()); break;
        case 6: case 9: link(top(), bottom()); break;
        case 7: case 8: link(left(), top()); break;
        case 5: link(left(), top()); link(bottom(), right()); break; // saddles: pick one way
        case 10: link(top(), right()); link(left(), bottom()); break;
      }
    }
  }

  // Walk the links into polylines, starting from loose ends first.
  const used = new Set<string>();
  const lines: Point[][] = [];
  const walk = (start: string) => {
    const keys = [start];
    used.add(start);
    let current = start;
    for (;;) {
      const next = (links.get(current) ?? []).find((k) => !used.has(k));
      if (!next) break;
      used.add(next);
      keys.push(next);
      current = next;
    }
    const closed = keys.length > 2 && (links.get(current) ?? []).includes(start);
    const line = keys.map((k) => points.get(k)!);
    if (closed) line.push(line[0]);
    lines.push(line);
  };
  for (const [key, ns] of links) if (ns.length === 1 && !used.has(key)) walk(key);
  for (const key of links.keys()) if (!used.has(key)) walk(key);
  return lines;
}

// ---------- simplify and draw ----------

function simplify(line: Point[], tolerance: number): Point[] {
  if (line.length < 3) return line;
  const [ax, ay] = line[0];
  const [bx, by] = line[line.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  let worst = 0;
  let index = 0;
  for (let k = 1; k < line.length - 1; k++) {
    const [px, py] = line[k];
    const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
    if (d > worst) {
      worst = d;
      index = k;
    }
  }
  if (worst <= tolerance) return [line[0], line[line.length - 1]];
  return [...simplify(line.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(line.slice(index), tolerance)];
}

const length = (line: Point[]) => line.slice(1).reduce((sum, p, k) => sum + Math.hypot(p[0] - line[k][0], p[1] - line[k][1]), 0);
const n = (x: number) => (Math.round(x * 10) / 10).toString();

/** Smooth curve through the points: quadratic segments that meet at the midpoints. */
function toPath(line: Point[]): string {
  const closed = line.length > 3 && line[0][0] === line[line.length - 1][0] && line[0][1] === line[line.length - 1][1];
  if (line.length < 3) return `M${n(line[0][0])} ${n(line[0][1])}L${n(line[1][0])} ${n(line[1][1])}`;
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    const pts = line.slice(0, -1);
    const start = mid(pts[pts.length - 1], pts[0]);
    let d = `M${n(start[0])} ${n(start[1])}`;
    for (let k = 0; k < pts.length; k++) {
      const m = mid(pts[k], pts[(k + 1) % pts.length]);
      d += `Q${n(pts[k][0])} ${n(pts[k][1])} ${n(m[0])} ${n(m[1])}`;
    }
    return `${d}Z`;
  }
  let d = `M${n(line[0][0])} ${n(line[0][1])}`;
  for (let k = 1; k < line.length - 1; k++) {
    const m = mid(line[k], line[k + 1]);
    d += `Q${n(line[k][0])} ${n(line[k][1])} ${n(m[0])} ${n(m[1])}`;
  }
  const last = line[line.length - 1];
  return `${d}L${n(last[0])} ${n(last[1])}`;
}

let minor = '';
let major = '';
for (let l = 1; l <= LEVELS; l++) {
  const level = min + ((max - min) * l) / (LEVELS + 1);
  const d = contour(level)
    .filter((line) => length(line) >= MIN_LENGTH)
    .map((line) => toPath(simplify(line, SIMPLIFY)))
    .join('');
  if (l % MAJOR_EVERY === 0) major += d;
  else minor += d;
}

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/components/topo/topo-paths.ts');
writeFileSync(
  out,
  `// Generated by scripts/generate-backdrops.mts. Don't edit by hand: change the script and run it again.
export const TOPO_WIDTH = ${WIDTH};
export const TOPO_HEIGHT = ${HEIGHT};
/** Thin contour lines (colour token topo-minor). */
export const TOPO_MINOR = '${minor}';
/** Every ${MAJOR_EVERY}th contour line, drawn heavier (colour token topo-major). */
export const TOPO_MAJOR = '${major}';
`
);
console.log(`Wrote ${out} (${Math.round((minor.length + major.length) / 1024)} KB of path data)`);

// Generate the wave commands alongside the static artwork. The dynamic import
// keeps the same geometry compiler available to the standalone Node script.
const geometryModule = new URL('../src/components/topo/wave-geometry.ts', import.meta.url);
const { compileWave } = await import(geometryModule.href);
const metadata = (commands: ReturnType<typeof compileWave>) => {
  const offsets: number[] = [];
  const bounds: number[][] = [];
  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];
    if (command.op === 'M') { offsets.push(i); bounds.push([Infinity, Infinity, -Infinity, -Infinity]); }
    const box = bounds[bounds.length - 1];
    box[0] = Math.min(box[0], command.bounds[0]);
    box[1] = Math.min(box[1], command.bounds[1]);
    box[2] = Math.max(box[2], command.bounds[2]);
    box[3] = Math.max(box[3], command.bounds[3]);
  }
  offsets.push(commands.length);
  return { offsets, bounds };
};
const minorWave = compileWave(minor);
const majorWave = compileWave(major);
const waveOut = join(dirname(out), 'topo-wave-data.ts');
writeFileSync(waveOut, `// Generated by scripts/generate-backdrops.mts.
import type { Command } from './wave-geometry';
export const MINOR_WAVE: Command[] = ${JSON.stringify(minorWave)};
export const MAJOR_WAVE: Command[] = ${JSON.stringify(majorWave)};
export const MINOR_META = ${JSON.stringify(metadata(minorWave))};
export const MAJOR_META = ${JSON.stringify(metadata(majorWave))};
`);
console.log(`Wrote ${waveOut}`);
