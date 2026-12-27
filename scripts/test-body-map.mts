// node scripts/test-body-map.mts
// The body map's shapes and touches, and the list behind each area on the real shared exercises.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// The app imports without file extensions and with "@/"; Node needs both spelled out.
const SRC = new URL('../src/', import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/') || (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier))) {
      const url = specifier.startsWith('@/') ? new URL(specifier.slice(2) + '.ts', SRC) : new URL(specifier + '.ts', context.parentURL);
      if (existsSync(fileURLToPath(url))) return next(url.href, context);
    }
    return next(specifier, context);
  },
});
const { areaAt, AREAS, BODY_HEIGHT, BODY_WIDTH, figureHeight, FIGURES, labelMaxWidth, labelPlace, switchFits, tileColumns } = await import('../src/features/exercises/body-map-shapes.ts');
const { REGIONS } = await import('../src/features/exercises/exercise-model.ts');
const g = await import('../src/features/exercises/exercise-groups.ts');
type BodyView = import('../src/features/exercises/body-map-shapes.ts').BodyView;
type Exercise = import('../src/features/exercises/exercise-model.ts').Exercise;

type P = readonly [number, number];
const inside = (polygon: readonly P[], [x, y]: P) => {
  let odd = false;
  polygon.forEach(([ax, ay], i) => {
    const [bx, by] = polygon[(i + polygon.length - 1) % polygon.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  });
  return odd;
};

const distance = (polygon: readonly P[], [x, y]: P) => Math.min(...polygon.map(([ax, ay], i) => {
  const [bx, by] = polygon[(i + polygon.length - 1) % polygon.length];
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
}));

let widest = 0;
for (const view of Object.keys(AREAS) as BodyView[]) {
  const { areas, outline, details } = FIGURES[view];
  assert.deepEqual(areas.map((a) => a.area), [...AREAS[view]]);
  assert.ok(outline && details);
  assert.doesNotMatch(outline + details + areas.map((a) => a.path).join(''), /NaN|undefined/);

  // Muscles never overlap: no edge point of one lies inside another.
  for (const a of areas) {
    for (const b of areas) {
      if (a === b) continue;
      for (const p of a.polygons.flat()) assert.ok(!b.polygons.some((q) => inside(q, p)), `${view}: ${a.area} enters ${b.area} at ${p}`);
    }
  }

  // The drawing on a 3-unit grid: what a touch finds, against how far each muscle really is.
  let deep = 0, far = 0, borders = 0;
  for (let y = 1.5; y < BODY_HEIGHT; y += 3) {
    for (let x = 1.5; x < BODY_WIDTH / 2; x += 3) {
      const depths = areas.map((a) => ({ area: a.area, depth: Math.max(...a.polygons.map((p) => (inside(p, [x, y]) ? 1 : -1) * distance(p, [x, y]))) }));
      const found = areaAt(view, x, y);
      // Well inside a muscle, a touch is always that muscle. Far from all of them, it's nothing.
      const holder = depths.find((d) => d.depth > 4.01);
      if (holder) { assert.equal(found, holder.area, `${view}: ${x}, ${y}`); deep++; }
      // Sliding well into another muscle always lets go of the last one.
      const deeper = depths.find((d) => d.depth > 8);
      if (deeper) for (const { area } of areas) assert.equal(areaAt(view, x, y, { current: area }), deeper.area);
      if (depths.every((d) => d.depth < -20.01)) { assert.equal(found, null, `${view}: ${x}, ${y}`); far++; }
      if (depths.some((d) => d.depth > -19.9)) assert.ok(found, `${view}: nothing at ${x}, ${y}`);
      // Both halves behave the same.
      assert.equal(areaAt(view, -x, y), found, `${view}: left and right differ at ${x}, ${y}`);
      // A finger trembling across a border keeps the muscle it was on.
      const beside = areaAt(view, x + 1, y);
      if (found && beside && beside !== found) {
        assert.equal(areaAt(view, x + 1, y, { current: found }), found, `${view}: flickers at ${x}, ${y}`);
        borders++;
      }
    }
  }
  assert.ok(deep > 200 && far > 100 && borders > 10, `${deep} ${far} ${borders}`);

  for (const { area, polygons } of areas) {
    assert.ok(polygons.length >= 2, `${view}: ${area} is on both sides`);
    for (const polygon of polygons) {
      for (const [x, y] of polygon) {
        widest = Math.max(widest, Math.abs(x));
        assert.ok(Math.abs(x) <= BODY_WIDTH / 2 && y >= 0 && y <= BODY_HEIGHT);
      }
    }
  }

  // Nothing under a touch well away from every muscle: the head, the feet, the corners.
  for (const [x, y] of [[0, 25], [28, 428], [110, 5], [-110, 435]]) assert.equal(areaAt(view, x, y), null);
}

// Around a narrow muscle still counts.
assert.equal(areaAt('front', 84, 150), 'biceps');
assert.equal(areaAt('back', -85, 150), 'triceps');
assert.equal(areaAt('front', 20, 355), 'tibialis');
assert.equal(areaAt('back', 52, 232), 'abductors');
// The same finger covers more of a smaller drawing.
assert.equal(areaAt('front', 0, 34, { scale: 0.3 }), 'chest');

// The label sits above the finger, or beside it under the page's title, and never leaves the sides.
{
  const label = { width: 100, height: 36 };
  const place = (x: number, y: number, ceiling: number) => labelPlace({ x, y, label, width: 238, margin: 41, ceiling });
  assert.deepEqual(place(120, 200, -100), { left: 70, top: 128 });
  assert.deepEqual(place(120, 200, 128), { left: 70, top: 128 });
  assert.deepEqual(place(60, 200, 150), { left: 104, top: 182 });
  assert.deepEqual(place(180, 200, 150), { left: 36, top: 182 });
  assert.deepEqual(place(60, 200, 190), { left: 104, top: 190 });
  assert.deepEqual(place(0, 200, 0), { left: -41, top: 128 });
  // Rows of 288, 328 and 370 points, with a short name and with the widest and tallest that large text can make.
  const width = 238;
  for (const row of [288, 328, 370]) for (const wide of [false, true])
  for (let x = 0; x <= width; x += 2) for (let y = 0; y <= 468; y += 4) for (const ceiling of [-300, 0, 150, 300]) {
    const margin = (row - width) / 2;
    const label = wide ? { width: labelMaxWidth(width, margin), height: 90 } : { width: 60, height: 36 };
    const { left, top } = labelPlace({ x, y, label, width, margin, ceiling });
    assert.ok(top >= ceiling && left >= -margin && left + label.width <= width + margin, `label at ${x},${y} under ${ceiling}`);
    const clear = top + label.height <= y - 20 || top >= y + 20 || left >= x + 20 || left + label.width <= x - 20;
    assert.ok(clear, `label under the finger at ${x},${y} under ${ceiling}`);
  }
}

// Simulated taps on the shortest and tallest phones: aim anywhere in a muscle, miss by a normal finger error (8 points).
assert.deepEqual([568, 667, 780, 874, 956].map(figureHeight), [468, 468, 468, 524, 540]);

// The switch sits beside the head at normal text size, and moves above the figure rather than touch the head.
for (const [w, h] of [[360, 780], [375, 812], [402, 874], [411, 914], [440, 956]]) {
  assert.ok(switchFits(w - 40, h, 1), `the switch should fit beside the head at ${w} wide`);
  assert.ok(!switchFits(w - 40, h, 2), `the switch should move above the figure at ${w} wide with text twice as large`);
  const head = Math.max(...[...FIGURES.front.outline.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].filter(([, , y]) => Number(y) < 48).map(([, x]) => Number(x)));
  for (let text = 1; text <= 2; text += 0.05) {
    if (!switchFits(w - 40, h, text)) continue;
    // Its words are 34.3 and 32.7 pt wide at 14 pt.
    const right = 56 + 67 * text;
    const left = (w - 40) / 2 - (head * figureHeight(h)) / BODY_HEIGHT;
    assert.ok(right + 4 <= left, `the switch meets the head at ${w} wide, text ${text.toFixed(2)}`);
  }
}
// Tiles: three at normal text size, fewer as names grow, and never so narrow that the longest name breaks.
for (let w = 360; w <= 440; w += 4) {
  assert.equal(tileColumns(w - 40, 1), 3, `three tiles at ${w} wide`);
  let last = 3;
  for (let text = 1; text <= 2; text += 0.05) {
    const columns = tileColumns(w - 40, text);
    assert.ok(columns <= last, 'larger text never adds a column');
    assert.ok((w - 40 - 8 * (columns - 1)) / columns - 24 >= 74.8 * text, `"Lower back" breaks at ${w} wide, text ${text.toFixed(2)}`);
    last = columns;
  }
}
for (const screenHeight of [568, 956]) {
  const scale = figureHeight(screenHeight) / BODY_HEIGHT;
  let randomState = 7;
  const random = () => (randomState = (randomState * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const miss = () => (Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random()) * 8) / scale;
  const TAPS = 3000;
  const hits: Record<string, number> = {};
  for (const view of Object.keys(AREAS) as BodyView[]) {
    for (const { area, polygons } of FIGURES[view].areas) {
      const spots: P[] = [];
      for (let y = 0; y < BODY_HEIGHT; y++) for (let x = 0; x < BODY_WIDTH / 2; x++) if (polygons.some((p) => inside(p, [x, y]))) spots.push([x, y]);
      let hit = 0;
      for (let i = 0; i < TAPS; i++) {
        const [x, y] = spots[Math.floor(random() * spots.length)];
        if (areaAt(view, x + miss(), y + miss(), { scale }) === area) hit++;
      }
      hits[`${view} ${area}`] = Math.round((100 * hit) / TAPS);
    }
  }
  if (process.argv.includes('--taps')) console.log(hits);
  for (const [name, percent] of Object.entries(hits)) assert.ok(percent >= 70, `${name}: ${percent}% of taps`);
  for (const name of ['front shoulders', 'front biceps', 'front adductors', 'front tibialis', 'back triceps', 'back abductors']) {
    assert.ok(hits[name] >= 80, `${name}: ${hits[name]}% of taps`);
  }
}

// --- The lists (T04) ---------------------------------------------------------------------------
const seed = ['20261206130000_exercise_library', '20261227110000_tibialis']
  .map((file) => readFileSync(new URL(`../supabase/migrations/${file}.sql`, import.meta.url), 'utf8')).join('\n');
const library: Exercise[] = [...seed.matchAll(/\('([0-9a-f-]{36})', '((?:[^']|'')+)', '(\w+)', (?:'(\w+)'|null), '(\w+)', '(\w+)'\)/g)]
  .map(([, id, name, region, muscle, equipment, kind]) => ({
    id, name, region, muscle: muscle ?? null, equipment, kind: kind as Exercise['kind'], isOwn: false, isArchived: false,
  }));
assert.equal(library.length, 109);
const list = (id: string, from = library) => g.exercisesIn(g.groupOf(id)!, from);
const flat = (id: string, from = library) => list(id, from).flatMap((s) => s.exercises);

// The map's areas and the groups are the same 18, plus the three with no place on it.
const drawn = new Set<string>([...AREAS.front, ...AREAS.back]);
assert.equal(drawn.size, 18);
assert.deepEqual(new Set(g.GROUPS.map((x) => x.id)), new Set([...drawn, 'full_body', 'cardio', 'other']));
assert.equal(g.GROUPS.length, 21);
assert.deepEqual(g.GROUPS.flatMap((x) => x.muscles).sort(), REGIONS.flatMap((r) => [...r.muscles]).sort());

// Every shared exercise is in exactly one list, and counts match.
assert.deepEqual(g.GROUPS.flatMap((x) => flat(x.id)).map((e) => e.id).sort(), library.map((e) => e.id).sort());
for (const x of g.GROUPS) {
  assert.equal(g.countIn(x, library), flat(x.id).length);
  for (const { exercises } of list(x.id)) {
    const order = exercises.map((e) => e.name);
    assert.deepEqual(order, [...order].sort((a, b) => a.localeCompare(b)));
  }
}
const sizes = (id: string) => [flat(id).length, list(id).map((s) => s.title)];
assert.deepEqual(sizes('quads'), [10, [null]]);
assert.deepEqual(sizes('tibialis'), [3, [null]]);
assert.deepEqual(sizes('adductors'), [1, [null]]);
assert.deepEqual(sizes('chest'), [13, ['Upper chest', 'Mid chest', 'Lower chest']]);
assert.deepEqual(sizes('shoulders'), [12, ['Front delts', 'Side delts', 'Rear delts']]);
assert.deepEqual(list('other'), []);

// The person's own exercises without a muscle: last, in every list of their region and no other.
const own = (region: string): Exercise => ({ ...library[0], id: `own-${region}`, name: 'AAA', region, muscle: null, isOwn: true });
const holding = (e: Exercise) => g.GROUPS.filter((x) => flat(x.id, [...library, e]).includes(e)).map((x) => x.id);
assert.deepEqual(holding(own('legs')), ['quads', 'hamstrings', 'glutes', 'calves', 'tibialis', 'adductors', 'abductors']);
assert.deepEqual(holding(own('chest')), ['chest']);
assert.deepEqual(holding(own('other')), ['other']);
assert.deepEqual(list('quads', [...library, own('legs')]).map((s) => s.title), [null, 'No main muscle']);
assert.equal(list('chest', [...library, own('chest')]).at(-1)!.title, 'No main muscle');
assert.equal(g.countIn(g.groupOf('quads')!, [...library, own('legs')]), 11);

// Before the first sync there may be own exercises, but no library to say anything about.
assert.deepEqual([[], [own('legs')], library, [own('legs'), library[0]]].map(g.hasLibrary), [false, false, true, true]);

for (const id of [undefined, '', 'legs', 'mid_chest', 'toString']) assert.equal(g.groupOf(id), null);

// What Add exercise starts with.
assert.deepEqual(g.choiceFor(g.groupOf('quads')!), { region: 'legs', muscle: 'quads' });
assert.deepEqual(g.choiceFor(g.groupOf('chest')!), { region: 'chest' });
assert.deepEqual(g.choiceFor(g.groupOf('cardio')!), { region: 'cardio' });
for (const x of g.GROUPS) { const c = g.choiceFor(x); assert.deepEqual(g.startingChoice(c.region, c.muscle), c); }
assert.deepEqual(g.startingChoice('chest', 'quads'), {});
assert.deepEqual(g.startingChoice('nope'), {});
assert.deepEqual(g.startingChoice(undefined, 'quads'), {});

console.log('body map ok');
