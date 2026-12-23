// Compile the generated SVG once. Each command keeps its swept bounds and
// displacement coefficients so animation only evaluates visible commands.
type Point = { x: number; y: number; ax: number; bx: number; ay: number; by: number;
  cx: number; dx: number; cy: number; dy: number };
export type Command = { op: 'M' | 'L' | 'Q' | 'Z'; points: Point[]; bounds: number[] };

function point(x: number, y: number): Point {
  const phase = x / 90 + y / 125;
  const detail = x / 75 - y / 105;
  const a = 9 + 4 * Math.sin(y / 135);
  const b = 12 + 5 * Math.cos(x / 170);
  // Two spatially staggered waves keep nearby contours moving together
  // while allowing different parts of the map to bend at different times.
  return { x, y, ax: a * Math.cos(phase) + 0.018 * (x - 320), bx: -a * Math.sin(phase),
    ay: b * Math.sin(phase), by: b * Math.cos(phase),
    cx: 4 * Math.cos(detail), dx: -4 * Math.sin(detail),
    cy: 5 * Math.sin(detail), dy: 5 * Math.cos(detail) };
}

function displacementBounds(p: Point) {
  return [Math.hypot(p.ax, p.bx) + Math.abs(p.bx) + Math.hypot(p.cx, p.dx) + Math.abs(p.dx),
    Math.hypot(p.ay, p.by) + Math.abs(p.by) + Math.hypot(p.cy, p.dy) + Math.abs(p.dy)];
}

export function compileWave(path: string): Command[] {
  const commands: Command[] = [];
  let previous: Point | undefined;
  let start: Point | undefined;
  for (const match of path.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const op = match[1] as Command['op'];
    const nums = match[2].trim().split(/\s+/).filter(Boolean).map(Number);
    const points: Point[] = [];
    for (let i = 0; i < nums.length; i += 2) points.push(point(nums[i], nums[i + 1]));
    if (op === 'M') start = points[0];
    const hull = [...points];
    if (previous && op !== 'M') hull.push(previous);
    if (start && op === 'Z') hull.push(start);
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of hull) {
      const [dx, dy] = displacementBounds(p);
      bounds[0] = Math.min(bounds[0], p.x - dx);
      bounds[1] = Math.min(bounds[1], p.y - dy);
      bounds[2] = Math.max(bounds[2], p.x + dx);
      bounds[3] = Math.max(bounds[3], p.y + dy);
    }
    commands.push({ op, points, bounds });
    previous = op === 'Z' ? start : points[points.length - 1];
  }
  // A quadratic endpoint is the midpoint of its control and the next
  // vertex. Move it by the same midpoint of their displacements so the
  // tangent stays continuous as the contour deforms.
  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];
    if (command.op !== 'Q') continue;
    let next = commands[i + 1];
    if (next?.op === 'Z') {
      let first = i;
      while (first > 0 && commands[first].op !== 'M') first--;
      next = commands[first + 1];
    }
    const following = next?.points[0];
    if (!following) continue;
    const control = command.points[0];
    const midpoint = command.points[1];
    for (const key of ['ax', 'bx', 'ay', 'by', 'cx', 'dx', 'cy', 'dy'] as const) {
      midpoint[key] = (control[key] + following[key]) / 2;
    }
    if (commands[i + 1]?.op === 'Z') {
      let first = i;
      while (first > 0 && commands[first].op !== 'M') first--;
      Object.assign(commands[first].points[0], midpoint);
    }
  }
  // Bounds were computed before the midpoint coefficients were adjusted.
  // Expand them again to include the corrected moving endpoints.
  let prior: Point | undefined;
  let boundStart: Point | undefined;
  for (const command of commands) {
    if (command.op === 'M') boundStart = command.points[0];
    const hull = [...command.points];
    if (prior && command.op !== 'M') hull.push(prior);
    if (boundStart && command.op === 'Z') hull.push(boundStart);
    for (const p of hull) {
      const [dx, dy] = displacementBounds(p);
      command.bounds[0] = Math.min(command.bounds[0], p.x - dx);
      command.bounds[1] = Math.min(command.bounds[1], p.y - dy);
      command.bounds[2] = Math.max(command.bounds[2], p.x + dx);
      command.bounds[3] = Math.max(command.bounds[3], p.y + dy);
    }
    prior = command.op === 'Z' ? boundStart : command.points[command.points.length - 1];
  }
  return commands;
}

export function visibleRuns(commands: Command[], meta: { offsets: number[]; bounds: number[][] }, width: number, height: number, faded: boolean): Command[] {
  if (!width || !height) return [];
  const scale = Math.max(width / 640, height / 1200);
  const left = (640 - width / scale) / 2 - 3 / scale;
  const top = (1200 - height / scale) / 2 - 3 / scale;
  const right = 640 - left;
  const bottom = top + ((faded ? height / 2 : height) + 6) / scale;
  const result: Command[] = [];
  for (let contourIndex = 0; contourIndex < meta.bounds.length; contourIndex++) {
    const begin = meta.offsets[contourIndex];
    const end = meta.offsets[contourIndex + 1];
    const [cx0, cy0, cx1, cy1] = meta.bounds[contourIndex];
    if (cx1 < left || cx0 > right || cy1 < top || cy0 > bottom) continue;
    const contour = commands.slice(begin, end);
    const closed = contour[contour.length - 1]?.op === 'Z';
    const segments = contour.slice(1, closed ? -1 : undefined);
    const retained = segments.map(command => {
      const [x0, y0, x1, y1] = command.bounds;
      return x1 >= left && x0 <= right && y1 >= top && y0 <= bottom;
    });
    if (closed && retained.every(Boolean)) {
      result.push(...contour);
    } else if (segments.length) {
      // Start after an omitted segment for a partial loop, joining runs
      // that straddle the original seam without closing omitted spans.
      const omitted = closed ? retained.indexOf(false) : -1;
      const first = omitted >= 0 ? (omitted + 1) % segments.length : 0;
      let connected = false;
      for (let j = 0; j < segments.length; j++) {
        const index = closed ? (first + j) % segments.length : j;
        if (!retained[index]) { connected = false; continue; }
        if (!connected) {
          const point = index === 0 ? contour[0].points[0] : segments[index - 1].points.at(-1)!;
          result.push({ op: 'M', points: [point], bounds: [] });
        }
        result.push(segments[index]);
        connected = true;
      }
    }
  }
  return result;
}

export function wavePath(commands: Command[], sin: number, cosMinusOne: number, sin2: number, cos2MinusOne: number): string {
  'worklet';
  let path = '';
  for (const command of commands) {
    path += command.op;
    for (let i = 0; i < command.points.length; i++) {
      const p = command.points[i];
      const x = Math.round((p.x + p.ax * sin + p.bx * cosMinusOne + p.cx * sin2 + p.dx * cos2MinusOne) * 10) / 10;
      const y = Math.round((p.y + p.ay * sin + p.by * cosMinusOne + p.cy * sin2 + p.dy * cos2MinusOne) * 10) / 10;
      path += `${x} ${y} `;
    }
  }
  return path;
}
