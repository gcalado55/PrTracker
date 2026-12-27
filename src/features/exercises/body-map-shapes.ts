/**
 * The body map's artwork and its touch test. Every shape is a list of points for
 * the right half of the drawing, mirrored for the left, so what's drawn and what
 * a touch finds always match. Pure, so scripts/test-body-map.mts can test it.
 *
 * Coordinates: x is the distance from the middle of the body, y runs down from
 * the top of the head. The whole figure fits BODY_WIDTH × BODY_HEIGHT.
 */
import { curveCatmullRomClosed, line } from 'd3-shape';

export type BodyView = 'front' | 'back';
export const BODY_WIDTH = 224;
export const BODY_HEIGHT = 440;

/** The areas drawn in each view, in the order they're listed. */
export const AREAS = {
  front: ['shoulders', 'chest', 'biceps', 'forearms', 'abs', 'obliques', 'quads', 'adductors', 'tibialis'],
  back: ['shoulders', 'traps', 'upper_back', 'lats', 'lower_back', 'triceps', 'glutes', 'abductors', 'hamstrings', 'calves'],
} as const;
export type BodyArea = (typeof AREAS)[BodyView][number];

/** How tall the body is drawn. Any smaller and a finger misses the upper back too often, so short screens scroll instead. */
export function figureHeight(screenHeight: number): number {
  return Math.round(Math.min(540, Math.max(468, screenHeight * 0.6)));
}

/** Half the width of the head, in drawing units, with its outline. */
const HEAD = 19;
/** Whether the Front and Back switch fits in the empty corner between the page's margin and the head. `row` is the page's content width. */
export function switchFits(row: number, screenHeight: number, fontScale: number): boolean {
  const corner = row / 2 - (HEAD * figureHeight(screenHeight)) / BODY_HEIGHT;
  // The two words at 14 pt, their padding, and some air before the head.
  return corner >= 68 * fontScale + 56 + 6;
}

/** The longest name, "Lower back", at 14 pt, and what a tile adds around it. */
const NAME = 76;
const TILE_PADDING = 24;
export const TILE_GAP = 8;
/** How many equal tiles fit side by side without breaking a name. */
export function tileColumns(row: number, fontScale: number): 1 | 2 | 3 {
  const fits = (columns: number) => (row - TILE_GAP * (columns - 1)) / columns - TILE_PADDING >= NAME * fontScale;
  return fits(3) ? 3 : fits(2) ? 2 : 1;
}

type Point = readonly [x: number, y: number];

/** Head to crotch, down one side: the arm hangs slightly away from the trunk. */
const OUTLINE: Point[] = [
  // Head and neck
  [0, 5], [8, 6.5], [15, 12], [18.5, 22], [18.5, 34], [16, 45], [12.5, 54], [12, 62], [14.5, 71],
  // Shoulder and outer arm
  [25, 80], [41, 85.5], [55, 89], [65, 97], [70.5, 110], [72.5, 126], [76.5, 141], [81.5, 156], [84, 169], [90, 181], [95.5, 196], [98, 212], [99.5, 228],
  // Hand, with the thumb on the inside
  [104, 238], [107.5, 250], [107, 263], [102.5, 273], [97, 274], [93.5, 266], [91.5, 256], [87, 259], [85.5, 252], [88.5, 240], [89, 231],
  // Inner arm
  [83, 216], [74.5, 200], [66, 184], [61, 170], [56, 154], [51, 140], [47.5, 129],
  // Trunk
  [46, 142], [42, 158], [36, 173], [32.5, 186], [33.5, 199], [38.5, 212], [43.5, 228],
  // Outer leg and foot
  [46.5, 246], [46.5, 266], [43.5, 288], [39.5, 306], [37.5, 322], [40, 338], [41.5, 353], [39, 371], [34, 391], [31.5, 407], [34, 417], [40.5, 427], [38, 432.5], [27, 433], [18.5, 430], [16.5, 421],
  // Inner leg
  [18, 408], [17.5, 394], [14, 377], [12, 359], [13, 342], [16, 327], [15.5, 312], [12.5, 294], [9, 275], [5, 259], [2, 248], [0, 244],
];

const DELTOID: Point[] = [[45, 89], [55, 91.5], [63.5, 99], [68, 111], [69.5, 125], [66, 130.5], [59.5, 122], [52.5, 112], [46.5, 100]];

const MUSCLES: Record<BodyView, Partial<Record<BodyArea, Point[][]>>> = {
  front: {
    shoulders: [DELTOID],
    chest: [[[1.6, 99], [7, 94.5], [20, 91.5], [34, 90.5], [42.5, 93], [47, 103], [53, 114], [55, 121], [49, 127], [41, 133.5], [30, 137.5], [18, 137], [7, 132.5], [1.6, 128]]],
    biceps: [[[57, 125], [63, 130.5], [69.5, 135], [74, 146], [78.5, 158], [79.5, 166], [73, 168.5], [66, 165], [61, 154], [56.5, 140]]],
    forearms: [
      [[82, 171], [87.5, 180], [93, 195], [95.5, 211], [96.5, 226], [93, 227], [89, 211], [83.5, 195], [78.5, 180], [78, 172]],
      [[66, 172.5], [74, 174], [79, 188], [86, 209], [90.5, 227], [86.5, 219], [77, 201], [69, 186]],
    ],
    abs: [
      [[1.5, 137], [6, 136.5], [14, 141], [15.5, 147], [14.5, 153.5], [7, 155], [1.5, 154.5]],
      [[1.5, 158.5], [8, 158], [14.5, 157.5], [15.5, 164], [14.5, 170], [7, 171.5], [1.5, 171]],
      [[1.5, 175], [8, 174.5], [14.5, 174], [15, 181], [14.5, 187.5], [7, 189], [1.5, 188.5]],
      [[1.5, 192.5], [8, 192], [14.5, 192], [15.5, 203], [12.5, 217], [7, 230], [1.5, 237]],
    ],
    obliques: [
      [[18.5, 142], [31, 140.5], [43.5, 134.5], [43, 144], [39, 158], [33.5, 171], [28, 176], [20, 172], [19, 157]],
      [[19, 177], [26, 180.5], [31.5, 178], [30, 188], [31.5, 200], [36, 212], [27, 219], [17, 223], [19.5, 206]],
    ],
    quads: [
      [[38.5, 217], [43, 233], [44.5, 254], [42.5, 277], [38, 299], [34, 306], [33, 290], [34.5, 267], [35, 243]],
      [[32, 222], [34, 236], [32, 254], [31, 274], [30, 292], [26.5, 305], [21.5, 302], [18.5, 284], [18, 263], [23, 241]],
      [[14.5, 268], [17, 285], [20.5, 302], [25.5, 309], [24, 317.5], [18.5, 316], [16, 302], [13, 284]],
    ],
    tibialis: [[[31.5, 329], [36, 337], [38.5, 351], [36, 369], [31, 388], [28, 376], [28.5, 351]]],
    adductors: [[[3.5, 247], [12, 239], [24, 228], [21, 242], [16, 256], [13.5, 268], [11, 275], [7.5, 262]]],
  },
  back: {
    shoulders: [DELTOID],
    traps: [[[1.5, 58], [8.5, 61], [11.5, 73], [21, 81], [33, 85.5], [42.5, 89], [38, 96], [26, 101], [16, 111], [9, 130], [1.5, 150]]],
    upper_back: [
      [[27, 104], [39, 98.5], [45, 101.5], [51, 113], [56, 122], [51, 128], [42, 125], [32, 118.5], [23, 113]],
      [[20, 114.5], [30, 121.5], [41, 128.5], [46, 132], [36, 133], [24, 131.5], [12.5, 134], [15.5, 123]],
    ],
    lats: [[[10.5, 138], [22, 135], [35, 136.5], [46.5, 134], [44, 149], [39, 164], [32.5, 177], [25, 183], [15, 171], [7.5, 154.5]]],
    lower_back: [[[1.5, 157], [5.5, 158], [12, 172], [21, 185.5], [30, 186], [29, 193], [19, 202], [9, 209], [1.5, 214]]],
    triceps: [
      [[66, 133.5], [71, 136], [75.5, 148], [80, 160], [80, 167.5], [75, 162], [70, 149], [65.5, 139]],
      [[57, 124], [62.5, 131], [66, 146], [71.5, 160], [74.5, 169], [68, 170], [62.5, 162], [58, 148], [54, 136]],
    ],
    glutes: [[[1.8, 219], [9, 213.5], [18, 210], [27, 217], [33.5, 228], [37.5, 240], [35, 250], [25, 255], [12, 253.5], [3, 247]]],
    abductors: [[[31.5, 191.5], [32.5, 200], [37, 211], [42, 226], [44.5, 243], [40.5, 244], [37, 230], [30, 215.5], [21, 206], [26, 199]]],
    hamstrings: [
      [[26, 259], [36, 255], [44, 249], [44.5, 264], [41.5, 285], [37.5, 303], [33.5, 317], [30.5, 306], [28, 286], [26, 270]],
      [[8.5, 256], [15, 258], [22.5, 259], [23.5, 273], [25, 290], [24, 306], [19.5, 318], [17, 304], [14.5, 288], [11.5, 271]],
    ],
    calves: [
      [[29, 326], [35, 328], [38.5, 340], [39.5, 354], [37, 369], [31.5, 376], [29, 361], [28, 343]],
      [[19, 326], [25.5, 326], [25, 343], [26, 361], [27.5, 378], [21, 381], [16, 369], [14, 352], [15.5, 337]],
    ],
  },
};

/** Muscles that aren't areas of this view. Drawn quieter, and not tappable. */
const DETAILS: Record<BodyView, Point[][]> = {
  front: [
    [[2.5, 78], [7, 64], [10, 62.5], [11.5, 71], [8, 84], [3, 90]],
    [[13.5, 75.5], [24, 82], [38, 87], [28, 88.5], [12, 90.5], [10.5, 84]],
    [[17, 332], [22, 340], [23.5, 358], [22.5, 381], [19, 378], [15, 360], [14.5, 345]],
  ],
  back: [
    [[82, 171], [87.5, 180], [93, 195], [95.5, 211], [96.5, 226], [93, 227], [89, 211], [83.5, 195], [78.5, 180], [78, 173]],
    [[66, 174.5], [74, 173.5], [79, 188], [86, 209], [90.5, 227], [86.5, 219], [77, 201], [69, 187]],
    [[22, 386], [28, 382.5], [33, 380], [30, 397], [27, 412], [21.5, 412], [21, 399]],
  ],
};

const curve = line<Point>().curve(curveCatmullRomClosed.alpha(0.5));

type Shape = { path: string; polygon: Point[] };

/** The drawn curve, and the same curve as short straight pieces for the touch test. */
function shapeOf(points: Point[]): Shape {
  const polygon: Point[] = [];
  let at: Point = [0, 0];
  curve.context({
    moveTo: (x: number, y: number) => { at = [x, y]; polygon.push(at); },
    lineTo: (x: number, y: number) => { at = [x, y]; polygon.push(at); },
    bezierCurveTo: (ax: number, ay: number, bx: number, by: number, x: number, y: number) => {
      const from = at;
      for (let i = 1; i <= 4; i++) {
        const t = i / 4;
        const s = 1 - t;
        polygon.push([0, 1].map((k) => s ** 3 * from[k] + 3 * s * s * t * [ax, ay][k] + 3 * s * t * t * [bx, by][k] + t ** 3 * [x, y][k]) as unknown as Point);
      }
      at = [x, y];
    },
    closePath: () => {},
  } as unknown as CanvasRenderingContext2D)(points);
  curve.context(null);
  return { path: curve(points) ?? '', polygon };
}

const mirror = (points: Point[]): Point[] => points.map(([x, y]) => [-x, y]);
const bothSides = (points: Point[]): Shape[] => [shapeOf(points), shapeOf(mirror(points))];

export type AreaShape = { area: BodyArea; path: string; polygons: Point[][] };
export type Figure = { outline: string; details: string; areas: AreaShape[] };

function figureOf(view: BodyView): Figure {
  return {
    // One closed line around the whole body, so there's no seam down the middle.
    outline: shapeOf([...OUTLINE, ...mirror(OUTLINE).slice(1, -1).reverse()]).path,
    details: DETAILS[view].flatMap(bothSides).map((s) => s.path).join(''),
    areas: AREAS[view].map((area) => {
      const shapes = (MUSCLES[view][area] ?? []).flatMap(bothSides);
      return { area, path: shapes.map((s) => s.path).join(''), polygons: shapes.map((s) => s.polygon) };
    }),
  };
}

export const FIGURES: Record<BodyView, Figure> = { front: figureOf('front'), back: figureOf('back') };

// ---------------------------------------------------------------------------
// Touch
//
// Like a phone keyboard, each muscle has a touch area of its own, separate from
// its drawing: a touch goes to the muscle someone was most likely aiming at. That
// likelihood is the muscle's shape blurred by how much fingers miss, divided by its
// size, so narrow muscles get more room and large ones give up a little at their edges.
// Distances below are in points on the screen.
// ---------------------------------------------------------------------------

/** How much a finger typically misses by. */
const FINGER_ERROR = 8;
/** Deeper inside a muscle than this, a touch is always that muscle. */
const CORE = 4;
/** Further than this from every muscle, a touch is nothing, so a slide can be cancelled. */
const REACH = 20;
/** A sliding finger must be this far past a border before the next muscle takes over, so the label doesn't flicker. */
const HOLD = 3;
/** Distance between the points that stand for a muscle's shape, in drawing units. */
const SAMPLE = 4;

type Target = { area: BodyArea; polygons: Point[][]; boxes: { left: number; right: number; top: number; bottom: number }[]; samples: Point[] };

function contains(polygon: Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

function distanceTo(polygon: Point[], x: number, y: number): number {
  let nearest = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j];
    const [bx, by] = polygon[i];
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
    nearest = Math.min(nearest, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return nearest;
}

function targetOf({ area, polygons }: AreaShape): Target {
  const boxes = polygons.map((polygon) => {
    const xs = polygon.map(([x]) => x);
    const ys = polygon.map(([, y]) => y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  });
  const samples: Point[] = [];
  // Each shape is followed by its mirror image (bothSides), so sampling one half and mirroring keeps the sides equal.
  polygons.forEach((polygon, i) => {
    if (i % 2) return;
    const { left, right, top, bottom } = boxes[i];
    for (let y = top + SAMPLE / 2; y < bottom; y += SAMPLE) {
      for (let x = left + SAMPLE / 2; x < right; x += SAMPLE) if (contains(polygon, x, y)) samples.push([x, y], [-x, y]);
    }
  });
  return { area, polygons, boxes, samples };
}

const targets: Partial<Record<BodyView, Target[]>> = {};
const targetsOf = (view: BodyView) => (targets[view] ??= FIGURES[view].areas.map(targetOf));

/** Builds a view's touch areas ahead of the first touch, which would otherwise wait for them. */
export function prepareTouch(view: BodyView): void {
  targetsOf(view);
}

/** How deep inside the muscle a point is (positive), or how far outside (negative). -Infinity when it's out of reach. */
function depthIn({ polygons, boxes }: Target, x: number, y: number, reach: number): number {
  let depth = -Infinity;
  polygons.forEach((polygon, i) => {
    const { left, right, top, bottom } = boxes[i];
    if (x < left - reach || x > right + reach || y < top - reach || y > bottom + reach) return;
    const distance = distanceTo(polygon, x, y);
    depth = Math.max(depth, contains(polygon, x, y) ? distance : -distance);
  });
  return depth >= -reach ? depth : -Infinity;
}

/** The muscle a touch is most likely meant for, or null. */
function likeliestAt(view: BodyView, x: number, y: number, scale: number): BodyArea | null {
  const spread = 2 * (FINGER_ERROR / scale) ** 2;
  /** Further than any muscle within reach, where a sample adds next to nothing. */
  const negligible = 9 * spread;
  let best: BodyArea | null = null;
  let likeliest = 0;
  for (const target of targetsOf(view)) {
    const depth = depthIn(target, x, y, REACH / scale);
    if (depth === -Infinity) continue;
    if (depth > CORE / scale) return target.area;
    let sum = 0;
    for (const [sx, sy] of target.samples) {
      const away = (sx - x) * (sx - x) + (sy - y) * (sy - y);
      if (away < negligible) sum += Math.exp(-away / spread);
    }
    const likelihood = sum / target.samples.length;
    if (likelihood > likeliest) { best = target.area; likeliest = likelihood; }
  }
  return best;
}

type TouchOptions = {
  /** Points on the screen per drawing unit. */
  scale?: number;
  /** The muscle a sliding finger is on now. */
  current?: BodyArea | null;
};

/** The muscle a touch is meant for, or null. `x` is measured from the middle of the body, in drawing units. */
export function areaAt(view: BodyView, x: number, y: number, { scale = 1, current = null }: TouchOptions = {}): BodyArea | null {
  const area = likeliestAt(view, x, y, scale);
  if (!current || area === current) return area;
  const hold = HOLD / scale;
  const held = [[hold, 0], [-hold, 0], [0, hold], [0, -hold]].some(([dx, dy]) => likeliestAt(view, x + dx, y + dy, scale) === current);
  return held ? current : area;
}

/** How far above the finger the label's lower edge sits, so the finger never covers it. */
const LABEL_LIFT = 36;
/** The same to the side. */
const LABEL_ASIDE = 44;
/** The least of that kept when a wide label meets the edge of the screen. */
const LABEL_CLEAR = 20;

/** The widest the label may be, so it always fits beside the finger. The side with more room is at least half the row. */
export function labelMaxWidth(width: number, margin: number): number {
  return width / 2 + margin - LABEL_CLEAR;
}

/**
 * Where the touched muscle's name goes, in points from the drawing's top left corner: above the finger, or beside it
 * when that would put it higher than `ceiling`. Always within `margin` of the drawing's sides, and clear of the finger
 * up to `labelMaxWidth`.
 */
export function labelPlace({ x, y, label, width, margin, ceiling }: {
  x: number;
  y: number;
  label: { width: number; height: number };
  width: number;
  margin: number;
  ceiling: number;
}): { left: number; top: number } {
  const within = (left: number) => Math.max(-margin, Math.min(width + margin - label.width, left));
  const above = y - LABEL_LIFT - label.height;
  if (above >= ceiling) return { left: within(x - label.width / 2), top: above };
  // On the side with more room.
  const left = x < width / 2 ? x + LABEL_ASIDE : x - LABEL_ASIDE - label.width;
  return { left: within(left), top: Math.max(ceiling, y - label.height / 2) };
}
