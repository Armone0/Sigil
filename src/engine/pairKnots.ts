import type { SigilResult } from '../types/sigil';

export type P = { x: number; y: number };

/** Turn one segment's path (M … L | Q | C …) into a short polyline, so bent lanes are followed exactly. */
function sample(d: string): P[] {
  const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const p0 = { x: n[0], y: n[1] };
  const cmd = d.replace(/^M[^A-Z]*/, '').trim()[0];
  if (cmd === 'Q') {
    const c = { x: n[2], y: n[3] };
    const e = { x: n[4], y: n[5] };
    return Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      const u = 1 - t;
      return { x: u * u * p0.x + 2 * u * t * c.x + t * t * e.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * e.y };
    });
  }
  if (cmd === 'C') {
    const [c1, c2, e] = [
      { x: n[2], y: n[3] },
      { x: n[4], y: n[5] },
      { x: n[6], y: n[7] },
    ];
    return Array.from({ length: 21 }, (_, i) => {
      const t = i / 20;
      const u = 1 - t;
      return {
        x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * e.x,
        y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * e.y,
      };
    });
  }
  return [p0, { x: n[2], y: n[3] }];
}

/** Where the two traces cross — the knots of the pair seal. */
export function meetings(a: SigilResult, b: SigilResult): P[] {
  const lines = (r: SigilResult) =>
    r.geometry.segments.flatMap((sg) => {
      const pts = sample(sg.d);
      return pts.slice(1).map((q, i) => [pts[i], q] as const);
    });
  const out: P[] = [];
  const add = (p: P) => {
    if (!out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 8)) out.push(p);
  };
  const lb = lines(b);
  for (const [p1, p2] of lines(a)) {
    for (const [p3, p4] of lb) {
      const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
      if (Math.abs(d) < 1e-9) continue;
      const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
      const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
      if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) add({ x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) });
    }
  }
  return out;
}

