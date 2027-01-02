export type Point = { x: number; y: number };
type Contour = { key: string; points: Point[] };

export const BODY_WIDTH = 535;
export const BODY_HEIGHT = 462;

// GymMane uses absolute M/C/Z paths. Flatten each subpath independently.
export function prepareContours(paths: Record<string, string[]>): Contour[] {
  return Object.entries(paths).flatMap(([key, values]) => values.flatMap(path =>
    (path.match(/M[^M]*/g) ?? []).map(subpath => {
      const tokens = subpath.match(/[MCZ]|-?\d+(?:\.\d+)?/g) ?? [];
      const points: Point[] = [];
      let i = 0, current = { x: 0, y: 0 };
      while (i < tokens.length) {
        const command = tokens[i++];
        if (command === 'M') {
          current = { x: Number(tokens[i++]), y: Number(tokens[i++]) };
          points.push(current);
        } else if (command === 'C') {
          while (i < tokens.length && !/^[MCZ]$/.test(tokens[i])) {
            const n = tokens.slice(i, i + 6).map(Number);
            if (n.length !== 6) throw new Error('Invalid body curve');
            i += 6;
            const start = current;
            for (let step = 1; step <= 12; step++) {
              const t = step / 12, u = 1 - t;
              points.push({
                x: u*u*u*start.x + 3*u*u*t*n[0] + 3*u*t*t*n[2] + t*t*t*n[4],
                y: u*u*u*start.y + 3*u*u*t*n[1] + 3*u*t*t*n[3] + t*t*t*n[5],
              });
            }
            current = { x: n[4], y: n[5] };
          }
        } else if (command !== 'Z') throw new Error('Unsupported body path');
      }
      return { key, points };
    })
  ));
}

export function contourContains(point: Point, points: Point[]) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a.y > point.y) !== (b.y > point.y) &&
      point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

