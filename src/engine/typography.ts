import { parse, type Font, type Glyph, type PathCommand } from 'opentype.js';
import { SKELETONS, penDot, penFor, penPolyline, skeletonJoinPoints, smoothPolyline } from './calligraphy';

// ─────────────────────────────────────────────────────────────
//  Typography engine: turns text into pure SVG path data using
//  real font outlines (opentype.js). Output needs no font file,
//  so exported SVG/PNG look identical everywhere.
// ─────────────────────────────────────────────────────────────

/** A font plus fallbacks; each character uses the first font that has it. */
export type FontStack = Font[];

export function parseFont(buffer: ArrayBuffer): Font {
  return parse(buffer);
}

export function fontDisplayName(font: Font, fallback = 'Font'): string {
  const fam = font.names.fontFamily as Record<string, string> | undefined;
  if (!fam) return fallback;
  return fam.en ?? Object.values(fam)[0] ?? fallback;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

interface Placed {
  font: Font;
  glyph: Glyph;
  /** x of glyph origin relative to line start */
  x: number;
  advance: number;
  char: string;
}

function hasChar(font: Font, ch: string): boolean {
  return font.charToGlyphIndex(ch) > 0;
}

function pickFont(stack: FontStack, ch: string): Font {
  if (ch === ' ' || ch === ' ') return stack[0];
  return stack.find((f) => hasChar(f, ch)) ?? stack[0];
}

/** Shapes one line: glyph choice per char with fallback, kerning, letter spacing. */
function shapeLine(text: string, stack: FontStack, size: number, spacing: number): { placed: Placed[]; width: number } {
  const placed: Placed[] = [];
  let x = 0;
  let prev: { font: Font; glyph: Glyph } | null = null;
  for (const ch of Array.from(text)) {
    const font = pickFont(stack, ch);
    const scale = size / font.unitsPerEm;
    const glyph = font.charToGlyph(ch);
    if (prev && prev.font === font) x += font.getKerningValue(prev.glyph, glyph) * scale;
    const advance = (glyph.advanceWidth ?? font.unitsPerEm * 0.5) * scale;
    placed.push({ font, glyph, x, advance, char: ch });
    x += advance + spacing;
    prev = { font, glyph };
  }
  return { placed, width: placed.length ? x - spacing : 0 };
}

export function measure(text: string, stack: FontStack, size: number, spacing: number): number {
  return shapeLine(text, stack, size, spacing).width;
}

function commandsToD(cmds: PathCommand[], map: (x: number, y: number) => [number, number]): string {
  let d = '';
  for (const c of cmds) {
    if (c.type === 'M' || c.type === 'L') {
      const [x, y] = map(c.x, c.y);
      d += `${c.type}${r2(x)} ${r2(y)}`;
    } else if (c.type === 'Q') {
      const [x1, y1] = map(c.x1, c.y1);
      const [x, y] = map(c.x, c.y);
      d += `Q${r2(x1)} ${r2(y1)} ${r2(x)} ${r2(y)}`;
    } else if (c.type === 'C') {
      const [x1, y1] = map(c.x1, c.y1);
      const [x2, y2] = map(c.x2, c.y2);
      const [x, y] = map(c.x, c.y);
      d += `C${r2(x1)} ${r2(y1)} ${r2(x2)} ${r2(y2)} ${r2(x)} ${r2(y)}`;
    } else if (c.type === 'Z') {
      d += 'Z';
    }
  }
  return d;
}

// ─────────────────────────────────────────────────────────────
//  Block layout (Yazı Atölyesi)
// ─────────────────────────────────────────────────────────────

export type Align = 'left' | 'center' | 'right';

export interface BlockOptions {
  size: number;
  spacing: number;
  lineHeight: number; // multiple of size
  align: Align;
  maxWidth: number; // px; lines wrap at word boundaries
  /** Experimental handwriting: slant, joins between letters, line-end tail. */
  cursive?: boolean;
  /** Seed for the tiny hand-made wobble in cursive mode. */
  seed?: number;
  cursiveStyle?: Partial<CursiveStyle>;
}

export interface BlockResult {
  d: string;
  /** Cursive joins, drawn as a separate path (avoids winding clashes). */
  connectors: string;
  width: number;
  height: number;
  lines: number;
}

function wrap(paragraph: string, stack: FontStack, o: BlockOptions): string[] {
  const words = paragraph.split(/ +/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(next, stack, o.size, o.spacing) > o.maxWidth) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  lines.push(cur);
  return lines;
}


function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = [number, number];

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

/** A pen stroke that swells and thins along a cubic curve, as a filled outline. */
function taperedStroke(p0: Pt, p1: Pt, p2: Pt, p3: Pt, width: (t: number) => number, map: (p: Pt) => Pt): string {
  const N = 22;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = cubicAt(p0, p1, p2, p3, Math.max(0, t - 0.01));
    const b = cubicAt(p0, p1, p2, p3, Math.min(1, t + 0.01));
    const c = cubicAt(p0, p1, p2, p3, t);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    const w = width(t) / 2;
    left.push(map([c[0] + nx * w, c[1] + ny * w]));
    right.push(map([c[0] - nx * w, c[1] - ny * w]));
  }
  const pts = [...left, ...right.reverse()];
  return `M${pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z`;
}

export interface CursiveStyle {
  /** Slant in degrees (0 – 25). */
  slant: number;
  /** How deep the joins dip below the baseline, × size (0 – 0.3). */
  dip: number;
  /** Hand wobble: baseline drift and tiny rotation (0 – 1). */
  wobble: number;
  /** Broad-nib contrast: nib length × size (0 – 0.1). */
  nib: number;
}

export const DEFAULT_CURSIVE: CursiveStyle = { slant: 15, dip: 0.06, wobble: 0.35, nib: 0.022 };

const NO_JOIN = new Set(Array.from('.,;:!?-–—"\'()'));

/** Bottom-left entry and bottom-right exit of a glyph's ink, at the stroke centre. */
function joinPoints(cmds: PathCommand[], half: number): { entry: Pt; exit: Pt } | null {
  const pts: Pt[] = [];
  for (const c of cmds) if (c.type !== 'Z') pts.push([c.x, c.y]);
  if (!pts.length) return null;
  const minY = Math.min(...pts.map((q) => q[1]));
  const maxY = Math.max(...pts.map((q) => q[1]));
  const low = pts.filter((q) => q[1] >= maxY - Math.max((maxY - minY) * 0.35, half * 2.2));
  const rx = Math.max(...low.map((q) => q[0]));
  const lx = Math.min(...low.map((q) => q[0]));
  const ry = Math.max(...low.filter((q) => q[0] >= rx - half * 2).map((q) => q[1]));
  const ly = Math.max(...low.filter((q) => q[0] <= lx + half * 2).map((q) => q[1]));
  return { entry: [lx + half, ly - half], exit: [rx - half, ry - half] };
}

export function layoutBlock(text: string, stack: FontStack, o: BlockOptions): BlockResult {
  const cursive = !!o.cursive;
  const cs = { ...DEFAULT_CURSIVE, ...(o.cursiveStyle ?? {}) };
  const slant = cursive ? Math.tan((cs.slant * Math.PI) / 180) : 0;
  const spacing = cursive ? o.spacing * 0.6 + o.size * 0.05 : o.spacing;
  const eff = { ...o, spacing };
  const lines = text.split('\n').flatMap((p) => wrap(p, stack, eff));
  const shaped = lines.map((l) => shapeLine(l, stack, o.size, spacing));
  const primary = stack[0];
  const ascent = (primary.ascender / primary.unitsPerEm) * o.size;
  const descent = (-primary.descender / primary.unitsPerEm) * o.size;
  const lean = ascent * slant;
  const tail = cursive ? o.size * 0.75 : 0;
  const inkWidth = Math.max(1, ...shaped.map((s) => s.width));
  const width = inkWidth + lean + tail;
  const step = o.size * o.lineHeight;
  const rand = seeded(o.seed ?? 7);
  const half = 0.042 * o.size;
  const w0 = half * 1.6;
  const hair = half * 0.34; // hairline width at the thinnest point of a join
  // Broad nib: the outline is swept along a short slanted pen edge (~30°).
  const nibLen = cursive ? cs.nib * o.size : 0;
  const nibSteps = nibLen > 0.5 ? Math.min(8, Math.max(3, Math.round(nibLen / 0.8))) : 1;
  const pen = penFor(o.size);
  const fine = pen.thickness; // hairline width for joins in pen mode
  let penGlyphs = 0;
  let d = '';
  let connectors = '';

  shaped.forEach((s, i) => {
    const offset = o.align === 'left' ? 0 : o.align === 'center' ? (inkWidth - s.width) / 2 : inkWidth - s.width;
    const baseline = ascent + i * step;
    const skew = (p: Pt): Pt => (cursive ? [p[0] + (baseline - p[1]) * slant, p[1]] : p);
    let prev: { exit: Pt; char: string } | null = null;

    const placed = s.placed;
    placed.forEach((p, j) => {
      const isSpace = p.char === ' ' || p.char === '\u00a0';
      if (isSpace) {
        prev = null;
        return;
      }
      const drift = cursive ? (rand() - 0.5) * o.size * 0.07 * cs.wobble : 0;
      const rot = cursive ? (rand() - 0.5) * 0.045 * cs.wobble : 0; // radians
      const gx = offset + p.x;
      const by = baseline + drift;
      const cmds = p.glyph.getPath(gx, by, o.size).commands;
      const cx = gx + p.advance / 2;
      const cy = by - o.size * 0.35;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const turn = (x: number, y: number): Pt =>
        rot ? [cx + (x - cx) * cosR - (y - cy) * sinR, cy + (x - cx) * sinR + (y - cy) * cosR] : [x, y];

      const skel = cursive ? SKELETONS.get(p.font)?.glyphs[p.glyph.name ?? ''] : undefined;
      let jp: { entry: Pt; exit: Pt } | null = null;
      if (skel) {
        // Broad-nib pen over the glyph's centre lines.
        const sc = o.size / p.font.unitsPerEm;
        const local = skel.strokes.map((st) => smoothPolyline(st.map(([X, Y]) => turn(gx + X * sc, by - Y * sc))));
        for (const st of local) d += penPolyline(st.map(skew), pen);
        for (const [X, Y, r] of skel.dots) d += penDot(skew(turn(gx + X * sc, by - Y * sc)), r * sc, pen);
        jp = skeletonJoinPoints(local);
        penGlyphs++;
      } else if (nibSteps > 1) {
        for (let k = 0; k < nibSteps; k++) {
          const t = k / (nibSteps - 1) - 0.5;
          const ox = Math.cos(-Math.PI / 6) * nibLen * t;
          const oy = Math.sin(-Math.PI / 6) * nibLen * t;
          d += commandsToD(cmds, (x, y) => skew(turn(x + ox, y + oy)));
        }
      } else {
        d += commandsToD(cmds, (x, y) => skew(turn(x, y)));
      }
      if (!cursive) return;

      if (!skel) {
        const raw = joinPoints(cmds, half);
        if (raw) jp = { entry: turn(...raw.entry), exit: turn(...raw.exit) };
      }
      if (!jp) return;
      const { entry, exit } = jp;
      const hairline = !!skel;
      const joinable = !NO_JOIN.has(p.char);
      if (prev && joinable && !NO_JOIN.has((prev as { char: string }).char)) {
        const from = (prev as { exit: Pt }).exit;
        const dx = Math.max(entry[0] - from[0], o.size * 0.08);
        const dip = o.size * cs.dip * (0.8 + rand() * 0.4);
        const rise = Math.min(from[1], entry[1]) - o.size * 0.06; // crest slightly above the lower end
        connectors += taperedStroke(
          from,
          [from[0] + dx * 0.25, Math.max(from[1], baseline) + dip],
          [entry[0] - dx * 0.45, rise + (entry[1] - rise) * 0.15],
          entry,
          (t) => (hairline ? fine * (1.25 - 0.45 * Math.sin(Math.PI * t)) : hair + (w0 - hair) * Math.abs(1 - 2 * t) ** 2.4),
          skew,
        );
      }
      prev = { exit, char: p.char };

      // Word endings: a small upward flick; the last word of a line gets a longer swash.
      const next = placed[j + 1];
      const wordEnd = !next || next.char === ' ' || next.char === '\u00a0';
      if (wordEnd && joinable) {
        const lineEnd = !next;
        const L = o.size * (lineEnd ? 0.7 : 0.22);
        const lift = o.size * (lineEnd ? 0.32 : 0.12);
        connectors += taperedStroke(
          exit,
          [exit[0] + L * 0.25, Math.max(exit[1], baseline) + o.size * (lineEnd ? 0.1 : 0.05)],
          [exit[0] + L * 0.7, baseline + o.size * (lineEnd ? 0.06 : 0.02)],
          [exit[0] + L, baseline - lift],
          (t) => (hairline ? fine * (1.3 - 1.05 * t) : hair * 0.4 + (w0 - hair * 0.4) * (1 - t) ** 1.8),
          skew,
        );
      }
    });
  });
  const height = ascent + descent + (lines.length - 1) * step + (cursive ? o.size * (0.12 + cs.dip) : 0);
  return { d, connectors, width, height, lines: lines.length };
}

// ─────────────────────────────────────────────────────────────
//  Text on a circle (yazıt / inscription ring)
// ─────────────────────────────────────────────────────────────

export interface RingOptions {
  cx: number;
  cy: number;
  /** Baseline radius. */
  r: number;
  size: number;
  spacing: number;
  /** Where the middle of the text sits, in degrees (−90 = top). */
  centerDeg: number;
}

export function textOnCircle(text: string, stack: FontStack, o: RingOptions): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  let size = o.size;
  let spacing = o.spacing;
  let { placed, width } = shapeLine(clean, stack, size, spacing);
  const maxArc = 2 * Math.PI * o.r * 0.97;
  if (width > maxArc) {
    const k = maxArc / width;
    size *= k;
    spacing *= k;
    ({ placed, width } = shapeLine(clean, stack, size, spacing));
  }
  const start = (o.centerDeg * Math.PI) / 180 - width / o.r / 2;
  let d = '';
  for (const p of placed) {
    if (p.char === ' ') continue;
    const theta = start + (p.x + p.advance / 2) / o.r;
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    const tx = -uy;
    const ty = ux;
    const half = p.advance / 2;
    const cmds = p.glyph.getPath(0, 0, size).commands;
    d += commandsToD(cmds, (px, py) => {
      const lx = px - half;
      const rad = o.r - py;
      return [o.cx + ux * rad + tx * lx, o.cy + uy * rad + ty * lx];
    });
  }
  return d;
}

/** Characters worth showing in the glyph map. */
export const SAMPLE_CHARS = Array.from('ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZabcçdefgğhıijklmnoöpqrsştuüvwxyz0123456789.,;:!?-');

export function glyphPreview(ch: string, font: Font, size: number): { d: string; width: number } | null {
  if (!hasChar(font, ch)) return null;
  const glyph = font.charToGlyph(ch);
  const ascent = (font.ascender / font.unitsPerEm) * size;
  const d = commandsToD(glyph.getPath(0, ascent, size).commands, (x, y) => [x, y]);
  return { d, width: ((glyph.advanceWidth ?? font.unitsPerEm) / font.unitsPerEm) * size };
}
