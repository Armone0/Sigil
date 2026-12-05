import type { Font } from 'opentype.js';

// ─────────────────────────────────────────────────────────────
//  Broad-nib calligraphy.
//  A glyph's centre lines (its "skeleton", extracted offline by
//  tools/skeleton.py) are swept by a flat pen held at a fixed angle.
//  The ink of each segment is the Minkowski sum of the segment and the
//  nib (a thin rectangle) — so downstrokes come out thick, strokes along
//  the nib angle become hairlines, and terminals are crisp diagonals.
// ─────────────────────────────────────────────────────────────

export interface GlyphSkeleton {
  strokes: number[][][]; // [[x, y], ...] in font units, y up
  dots: number[][]; // [x, y, r]
}

export interface SkeletonData {
  unitsPerEm: number;
  stroke: number;
  glyphs: Record<string, GlyphSkeleton>;
}

/** Fonts that have a skeleton (registered by the font library). */
export const SKELETONS = new WeakMap<Font, SkeletonData>();

export type Pt = [number, number];

export interface Pen {
  /** Nib length (the broad edge), px. */
  length: number;
  /** Nib thickness (hairline width), px. */
  thickness: number;
  /** Nib angle in degrees, measured anticlockwise from horizontal as seen on screen. */
  angle: number;
}

export function penFor(size: number, contrast = 1): Pen {
  return { length: size * (0.1 + 0.035 * contrast), thickness: size * 0.019, angle: 32 };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function cross(o: Pt, a: Pt, b: Pt) {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

/** Andrew's monotone chain — always returns the same orientation. */
function hull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function nibCorners(pen: Pen): Pt[] {
  const a = (pen.angle * Math.PI) / 180;
  const ux = Math.cos(a) * (pen.length / 2);
  const uy = -Math.sin(a) * (pen.length / 2); // screen y points down
  const vx = Math.sin(a) * (pen.thickness / 2);
  const vy = Math.cos(a) * (pen.thickness / 2);
  return [
    [ux + vx, uy + vy],
    [ux - vx, uy - vy],
    [-ux - vx, -uy - vy],
    [-ux + vx, -uy + vy],
  ];
}

function polygon(pts: Pt[]): string {
  return `M${pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z`;
}

/** Ink left by the nib travelling along a polyline. */
export function penPolyline(points: Pt[], pen: Pen): string {
  const nib = nibCorners(pen);
  if (points.length === 1) return polygon(hull(nib.map(([x, y]) => [points[0][0] + x, points[0][1] + y] as Pt)));
  let d = '';
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    d += polygon(hull([...nib.map(([x, y]) => [a[0] + x, a[1] + y] as Pt), ...nib.map(([x, y]) => [b[0] + x, b[1] + y] as Pt)]));
  }
  return d;
}

/** A calligraphic dot: a short twist of the nib, diamond-like. */
export function penDot(c: Pt, r: number, pen: Pen): string {
  const k = Math.max(r * 0.9, pen.length * 0.35);
  return penPolyline(
    [
      [c[0] - k * 0.25, c[1] - k * 0.35],
      [c[0] + k * 0.25, c[1] + k * 0.35],
    ],
    { ...pen, length: pen.length * 0.85 },
  );
}

/** Rounds gentle bends (arcs) but keeps real corners sharp. */
export function smoothPolyline(pts: Pt[], passes = 2): Pt[] {
  let out = pts;
  for (let pass = 0; pass < passes; pass++) {
    if (out.length < 3) return out;
    const closed = out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1];
    const next: Pt[] = [out[0]];
    for (let i = 1; i < out.length - 1; i++) {
      const a = out[i - 1];
      const b = out[i];
      const c = out[i + 1];
      const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let turn = Math.abs(t2 - t1);
      if (turn > Math.PI) turn = 2 * Math.PI - turn;
      if (turn < (50 * Math.PI) / 180) {
        next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
        next.push([b[0] * 0.75 + c[0] * 0.25, b[1] * 0.75 + c[1] * 0.25]);
      } else next.push(b);
    }
    next.push(out[out.length - 1]);
    if (closed) next[next.length - 1] = next[0];
    out = next;
  }
  return out;
}

/** Bottom-left entry and bottom-right exit among a glyph's centre-line points (screen space, y down). */
export function skeletonJoinPoints(strokes: Pt[][]): { entry: Pt; exit: Pt } | null {
  const pts = strokes.flat();
  if (!pts.length) return null;
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const band = pts.filter((p) => p[1] >= maxY - (maxY - minY) * 0.3);
  const exit = band.reduce((m, p) => (p[0] > m[0] ? p : m), band[0]);
  const entry = band.reduce((m, p) => (p[0] < m[0] ? p : m), band[0]);
  return { entry, exit };
}
