import type { Ornament, OrnamentShape, SigilStyle } from '../types/sigil';

// ─────────────────────────────────────────────────────────────
//  Geometric ornaments for the editor (pure path builders)
// ─────────────────────────────────────────────────────────────

const r2 = (v: number) => Math.round(v * 100) / 100;

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function polygon(cx: number, cy: number, r: number, sides: number, rot: number): string {
  const pts = Array.from({ length: sides }, (_, i) => polar(cx, cy, r, rot + (360 / sides) * i));
  return `M ${pts.map((p) => `${r2(p.x)} ${r2(p.y)}`).join(' L ')} Z`;
}

/** Star polygon {sides/step}: connect every step-th vertex. */
function starPolygon(cx: number, cy: number, r: number, sides: number, step: number, rot: number): string {
  const pts = Array.from({ length: sides }, (_, i) => polar(cx, cy, r, rot + (360 / sides) * i));
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const loops = gcd(sides, step);
  const parts: string[] = [];
  for (let l = 0; l < loops; l++) {
    const idx: number[] = [];
    let i = l;
    do {
      idx.push(i);
      i = (i + step) % sides;
    } while (i !== l);
    parts.push(`M ${idx.map((k) => `${r2(pts[k].x)} ${r2(pts[k].y)}`).join(' L ')} Z`);
  }
  return parts.join(' ');
}

export interface OrnamentDrawing {
  kind: 'path' | 'circle' | 'dots';
  d?: string;
  r?: number;
  dots?: { x: number; y: number; r: number }[];
}

export function drawOrnament(o: Ornament, cx: number, cy: number, outer: number): OrnamentDrawing {
  const r = outer * o.radius;
  switch (o.shape) {
    case 'circle':
      return { kind: 'circle', r };
    case 'triangle':
      return { kind: 'path', d: polygon(cx, cy, r, 3, o.rotation) };
    case 'square':
      return { kind: 'path', d: polygon(cx, cy, r, 4, o.rotation + 45) };
    case 'pentagram':
      return { kind: 'path', d: starPolygon(cx, cy, r, 5, 2, o.rotation) };
    case 'hexagram':
      return { kind: 'path', d: starPolygon(cx, cy, r, 6, 2, o.rotation) };
    case 'heptagram':
      return { kind: 'path', d: starPolygon(cx, cy, r, 7, 3, o.rotation) };
    case 'octagram':
      return { kind: 'path', d: starPolygon(cx, cy, r, 8, 3, o.rotation) };
    case 'cross': {
      const a = polar(cx, cy, r, o.rotation);
      const b = polar(cx, cy, r, o.rotation + 180);
      const c = polar(cx, cy, r, o.rotation + 90);
      const d = polar(cx, cy, r, o.rotation + 270);
      return { kind: 'path', d: `M ${r2(a.x)} ${r2(a.y)} L ${r2(b.x)} ${r2(b.y)} M ${r2(c.x)} ${r2(c.y)} L ${r2(d.x)} ${r2(d.y)}` };
    }
    case 'dots': {
      const count = 12;
      return {
        kind: 'dots',
        dots: Array.from({ length: count }, (_, i) => ({ ...polar(cx, cy, r, o.rotation + (360 / count) * i), r: 3 + o.strokeWidth })),
      };
    }
  }
}

export const ORNAMENT_SHAPES: { shape: OrnamentShape; label: string }[] = [
  { shape: 'circle', label: 'Daire' },
  { shape: 'triangle', label: 'Üçgen' },
  { shape: 'square', label: 'Kare' },
  { shape: 'pentagram', label: 'Pentagram' },
  { shape: 'hexagram', label: 'Heksagram' },
  { shape: 'heptagram', label: 'Heptagram' },
  { shape: 'octagram', label: 'Oktagram' },
  { shape: 'dots', label: 'Nokta halkası' },
  { shape: 'cross', label: 'Haç' },
];

let counter = 0;
export function newOrnament(shape: OrnamentShape): Ornament {
  counter += 1;
  return {
    id: `orn-${Date.now().toString(36)}-${counter}`,
    shape,
    radius: shape === 'circle' ? 0.9 : 0.78,
    rotation: 0,
    strokeWidth: 1.5,
    opacity: 0.55,
    dashed: false,
  };
}

export const GOLD_SHADES = [
  { label: 'Antik', value: '#C6A45C' },
  { label: 'Soluk', value: '#E2C88A' },
  { label: 'Fildişi', value: '#E9DFC5' },
  { label: 'Bronz', value: '#A9773E' },
  { label: 'Gül', value: '#C98F6B' },
  { label: 'Gümüş', value: '#C8C6C0' },
  { label: 'Kan', value: '#9E3B2E' },
];

export const DEFAULT_STYLE: SigilStyle = {
  strokeWidth: 5,
  color: '#C6A45C',
  glow: 0.55,
  showGrid: true,
  showNumbers: true,
  borderStyle: 'runic',
  ringCount: 1,
  markerStyle: 'classic',
  rotation: 0,
  lineCap: 'round',
  ornaments: [],
  inscription: {
    text: '',
    fontKey: 'builtin:runik',
    placement: 'outer',
    size: 40,
    spacing: 6,
    rotation: 0,
  },
};
