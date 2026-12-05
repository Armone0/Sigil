import type {
  GridCell,
  Kamea,
  MethodId,
  PlanetId,
  SigilGeometry,
  SigilLoop,
  SigilPoint,
  SigilResult,
  SigilSegment,
  SigilSettings,
} from '../types/sigil';
import { KAMEAS, findPosition, maxValue } from './magicSquare';
import { nameToLetters, validateName } from './numerology';

// ─────────────────────────────────────────────────────────────
//  Deterministic randomness
// ─────────────────────────────────────────────────────────────

/** FNV-1a string hash → 32-bit unsigned int. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32 seeded PRNG — same seed, same stream, every time. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─────────────────────────────────────────────────────────────
//  Construction methods (modular registry)
//  A method decides WHERE each number lives on the canvas.
//  The shared path builder then decides HOW to connect them.
// ─────────────────────────────────────────────────────────────

export const CANVAS = 1000;
const CENTER = CANVAS / 2;
const RADIUS = 450;

interface MethodLayout {
  cells: GridCell[];
  layout: 'grid' | 'wheel';
  gridBox?: { x: number; y: number; size: number };
  cellSize: number;
  locate: (value: number) => { x: number; y: number; row: number; col: number };
}

export interface SigilMethod {
  id: MethodId;
  label: string;
  description: string;
  buildLayout: (kamea: Kamea) => MethodLayout;
}

const kameaTrace: SigilMethod = {
  id: 'kamea-trace',
  label: 'Kare İzi',
  description: 'Klasik yöntem: her sayı gezegen karesinde bulunur ve noktalar sırayla birleştirilir.',
  buildLayout(kamea) {
    const n = kamea.order;
    const side = RADIUS * Math.SQRT2 * 0.9;
    const x0 = CENTER - side / 2;
    const y0 = CENTER - side / 2;
    const cell = side / n;
    const cells: GridCell[] = [];
    kamea.grid.forEach((r, row) =>
      r.forEach((value, col) =>
        cells.push({ row, col, value, size: cell, x: x0 + (col + 0.5) * cell, y: y0 + (row + 0.5) * cell }),
      ),
    );
    return {
      cells,
      layout: 'grid',
      gridBox: { x: x0, y: y0, size: side },
      cellSize: cell,
      locate(value) {
        const { row, col } = findPosition(kamea, value);
        return { row, col, x: x0 + (col + 0.5) * cell, y: y0 + (row + 0.5) * cell };
      },
    };
  },
};

const kameaWheel: SigilMethod = {
  id: 'kamea-wheel',
  label: 'Gezegen Çarkı',
  description:
    'Karenin sayıları artan sırayla bir çemberin etrafına dizilir; Golden Dawn mühür çarklarının ruhuna uygun.',
  buildLayout(kamea) {
    const total = maxValue(kamea);
    const r = RADIUS * 0.74;
    const chord = 2 * r * Math.sin(Math.PI / total);
    const cellSize = Math.min(chord * 1.6, 140);
    const at = (value: number) => {
      const a = -Math.PI / 2 + ((value - 1) / total) * Math.PI * 2;
      return { x: CENTER + r * Math.cos(a), y: CENTER + r * Math.sin(a) };
    };
    const cells: GridCell[] = [];
    kamea.grid.forEach((row, ri) =>
      row.forEach((value, ci) => cells.push({ row: ri, col: ci, value, size: cellSize, ...at(value) })),
    );
    return {
      cells,
      layout: 'wheel',
      cellSize,
      locate(value) {
        const { row, col } = findPosition(kamea, value);
        return { row, col, ...at(value) };
      },
    };
  },
};

export const METHODS: Record<MethodId, SigilMethod> = {
  'kamea-trace': kameaTrace,
  'kamea-wheel': kameaWheel,
};
export const METHOD_LIST = Object.values(METHODS);

// ─────────────────────────────────────────────────────────────
//  Path construction
// ─────────────────────────────────────────────────────────────

const r2 = (v: number) => Math.round(v * 100) / 100;

function unit(x: number, y: number) {
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}

function pointOnSegment(p: { x: number; y: number }, a: SigilPoint, b: SigilPoint): boolean {
  const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (Math.abs(cross) / len > 1) return false;
  const dot = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y);
  return dot > len * 2 && dot < len * len - len * 2;
}

function buildGeometry(sequence: number[], kamea: Kamea, settings: SigilSettings, seedKey: string): SigilGeometry {
  const method = METHODS[settings.method];
  const layout = method.buildLayout(kamea);
  const rng = mulberry32(hashString(seedKey));

  const points: SigilPoint[] = sequence.map((value, index) => ({ ...layout.locate(value), value, index }));

  // Collapse consecutive repeats into "runs"; a repeated number becomes a loop.
  const runs: { point: SigilPoint; count: number }[] = [];
  for (const p of points) {
    const last = runs[runs.length - 1];
    if (last && last.point.value === p.value) last.count++;
    else runs.push({ point: p, count: 1 });
  }

  const loops: SigilLoop[] = runs
    .filter((r) => r.count > 1)
    .map((r) => ({
      x: r.point.x,
      y: r.point.y,
      r: layout.cellSize * (0.16 + (r.count - 2) * 0.07),
      count: r.count,
      value: r.point.value,
    }));

  const pairUse = new Map<string, number>();
  const segments: SigilSegment[] = [];
  let pathD = `M ${r2(runs[0].point.x)} ${r2(runs[0].point.y)}`;

  for (let i = 1; i < runs.length; i++) {
    const from = runs[i - 1].point;
    const to = runs[i].point;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const dir = unit(dx, dy);
    const normal = { x: -dir.y, y: dir.x };

    // Same unordered pair travelled again → push it to a parallel lane.
    const key = from.value < to.value ? `${from.value}-${to.value}` : `${to.value}-${from.value}`;
    const reuse = pairUse.get(key) ?? 0;
    pairUse.set(key, reuse + 1);
    const laneSign = reuse % 2 === 0 ? 1 : -1;
    const laneBend = reuse === 0 ? 0 : laneSign * (0.1 + 0.08 * Math.ceil(reuse / 2));

    const sign = rng() < 0.5 ? -1 : 1;
    const jitter = rng();

    let bend = 0;
    if (settings.lineStyle === 'straight') {
      const crossesPoint = layout.cells.some(
        (c) => c.value !== from.value && c.value !== to.value && pointOnSegment(c, from, to),
      );
      const variantBend = settings.variant > 0 ? (jitter - 0.5) * 0.14 : 0;
      bend = laneBend + variantBend + (crossesPoint && reuse === 0 ? 0.09 * sign : 0);
    } else if (settings.lineStyle === 'curved') {
      bend = sign * (0.14 + jitter * 0.2) + laneBend;
    } else {
      bend = sign * (0.3 + jitter * 0.16) + laneBend;
    }

    let cmd: string;
    let endTangent: { x: number; y: number };
    if (settings.lineStyle === 'arc') {
      const k = Math.sign(bend) * Math.min(Math.abs(bend * len * 1.33), RADIUS * 0.3);
      const c1 = { x: from.x + dir.x * len * 0.2 + normal.x * k, y: from.y + dir.y * len * 0.2 + normal.y * k };
      const c2 = { x: to.x - dir.x * len * 0.2 + normal.x * k, y: to.y - dir.y * len * 0.2 + normal.y * k };
      cmd = `C ${r2(c1.x)} ${r2(c1.y)} ${r2(c2.x)} ${r2(c2.y)} ${r2(to.x)} ${r2(to.y)}`;
      endTangent = unit(to.x - c2.x, to.y - c2.y);
    } else if (Math.abs(bend) < 1e-6) {
      cmd = `L ${r2(to.x)} ${r2(to.y)}`;
      endTangent = dir;
    } else {
      const off = Math.sign(bend) * Math.min(Math.abs(bend * len), RADIUS * 0.36);
      const ctrl = { x: from.x + dx / 2 + normal.x * off, y: from.y + dy / 2 + normal.y * off };
      cmd = `Q ${r2(ctrl.x)} ${r2(ctrl.y)} ${r2(to.x)} ${r2(to.y)}`;
      endTangent = unit(to.x - ctrl.x, to.y - ctrl.y);
    }

    pathD += ` ${cmd}`;
    segments.push({ from, to, d: `M ${r2(from.x)} ${r2(from.y)} ${cmd}`, endTangent });
  }

  const start = points[0];
  const end = points[points.length - 1];
  return {
    size: CANVAS,
    center: CENTER,
    radius: RADIUS,
    points,
    segments,
    loops,
    pathD,
    start,
    end,
    endTangent: segments.length ? segments[segments.length - 1].endTangent : { x: 1, y: 0 },
    cells: layout.cells,
    layout: layout.layout,
    gridBox: layout.gridBox,
  };
}

// ─────────────────────────────────────────────────────────────
//  Public API
// ─────────────────────────────────────────────────────────────

export function defaultSettings(planet: PlanetId = 'saturn'): SigilSettings {
  const k = KAMEAS[planet];
  return {
    planet,
    method: 'kamea-trace',
    mapping: k.defaultMapping,
    reduction: k.defaultReduction,
    lineStyle: 'curved',
    variant: 0,
  };
}

/**
 * Pure, deterministic: the same name + settings always returns the same sigil.
 * Returns null for empty / unreadable names.
 */
export function generateSigil(originalName: string, settings: SigilSettings): SigilResult | null {
  const check = validateName(originalName);
  if (!check.ok) return null;
  const kamea = KAMEAS[settings.planet];
  const letters = nameToLetters(check.normalized, settings.mapping, maxValue(kamea), settings.reduction);
  if (!letters.length) return null;
  const sequence = letters.map((l) => l.value);
  const seedKey = [
    check.normalized,
    settings.planet,
    settings.method,
    settings.mapping,
    settings.reduction,
    settings.lineStyle,
    settings.variant,
  ].join('|');
  return {
    originalName: originalName.trim(),
    normalized: check.normalized,
    letters,
    sequence,
    settings,
    kamea,
    geometry: buildGeometry(sequence, kamea, settings, seedKey),
  };
}
