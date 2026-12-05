import { parse, type Font, type Glyph, type PathCommand } from 'opentype.js';
import { SKELETONS, nibDot, nibFor, nibPolyline, nibVariable, skeletonJoinPoints, smoothPolyline, type PenKind, type Pt } from './calligraphy';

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
function shapeLine(text: string, stack: FontStack, size: number, spacing: number, gap?: number): { placed: Placed[]; width: number } {
  const placed: Placed[] = [];
  let x = 0;
  let prev: { font: Font; glyph: Glyph } | null = null;
  if (gap !== undefined) {
    // Handwriting rhythm: letters are set by their ink, with an even gap between them.
    let cursor = 0;
    let last = 0;
    for (const ch of Array.from(text)) {
      const font = pickFont(stack, ch);
      const scale = size / font.unitsPerEm;
      const glyph = font.charToGlyph(ch);
      if (ch === ' ' || ch === '\u00a0') {
        placed.push({ font, glyph, x: cursor, advance: size * 0.42, char: ch });
        cursor += size * 0.42;
        continue;
      }
      const bb = glyph.getBoundingBox();
      const ok = Number.isFinite(bb.x1) && Number.isFinite(bb.x2) && bb.x2 > bb.x1;
      const left = ok ? bb.x1 * scale : 0;
      const right = ok ? bb.x2 * scale : (glyph.advanceWidth ?? font.unitsPerEm * 0.5) * scale;
      placed.push({ font, glyph, x: cursor - left, advance: right, char: ch });
      last = cursor + (right - left);
      cursor = last + gap;
    }
    return { placed, width: last };
  }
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

export function measure(text: string, stack: FontStack, size: number, spacing: number, gap?: number): number {
  return shapeLine(text, stack, size, spacing, gap).width;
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

export interface CursiveStyle {
  /** Slant in degrees (0 – 25). */
  slant: number;
  /** How deep the joins dip below the baseline, × size (0 – 0.3). */
  dip: number;
  /** Hand wobble: baseline drift and tiny rotation (0 – 1). */
  wobble: number;
  /** Broad-nib contrast for fonts without a skeleton: nib length × size (0 – 0.1). */
  nib: number;
  /** Writing tool for fonts with a skeleton. */
  pen: PenKind;
}

export const DEFAULT_CURSIVE: CursiveStyle = { slant: 12, dip: 0.05, wobble: 0.18, nib: 0.022, pen: 'mono' };

export interface BlockOptions {
  size: number;
  spacing: number;
  lineHeight: number; // multiple of size
  align: Align;
  maxWidth: number; // px; lines wrap at word boundaries
  /** Handwriting: broad-nib pen, joins, loops and word-end flourishes. */
  cursive?: boolean;
  /** Seed for the hand-made variation (wobble, tail choice). */
  seed?: number;
  cursiveStyle?: Partial<CursiveStyle>;
  /** Illuminated first letter in a gilded frame. */
  initial?: boolean;
}

export type PieceKind = 'glyph' | 'join' | 'ornament';

export interface BlockResult {
  /** Letters (fill-rule nonzero). */
  d: string;
  /** Joins and flourishes (fill-rule nonzero, separate path). */
  connectors: string;
  /** Frame of the illuminated initial (fill-rule evenodd). */
  ornament: string;
  /** Every mark in writing order — used for the writing animation. */
  pieces: { d: string; kind: PieceKind }[];
  width: number;
  height: number;
  lines: number;
  /** Distance between baselines and the first baseline's y. */
  lineStep: number;
  firstBaseline: number;
}

function wrap(paragraph: string, stack: FontStack, o: BlockOptions & { gap?: number }, firstLimit: number): string[] {
  const words = paragraph.split(/ +/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    const limit = lines.length === 0 ? firstLimit : o.maxWidth;
    if (cur && measure(next, stack, o.size, o.spacing, o.gap) > limit) {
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

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

/** Samples a chain of cubic segments [p0, c1, c2, p1, c1, c2, p2 …]. */
function sampleChain(chain: Pt[], perSegment = 14): Pt[] {
  const out: Pt[] = [chain[0]];
  for (let i = 0; i + 3 < chain.length; i += 3) {
    for (let k = 1; k <= perSegment; k++) out.push(cubicAt(chain[i], chain[i + 1], chain[i + 2], chain[i + 3], k / perSegment));
  }
  return out;
}

const NO_JOIN = new Set(Array.from('.,;:!?-–—"\'()'));

/** Bottom-left entry and bottom-right exit of an outline glyph (fonts without a skeleton). */
function outlineJoinPoints(cmds: PathCommand[], half: number): { entry: Pt; exit: Pt } | null {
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

/** Exit = lowest point in the right fifth of the letter; may be high (→ loop join). */
function skeletonExit(strokes: Pt[][]): Pt | null {
  const pts = strokes.flat();
  if (!pts.length) return null;
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const right = pts.filter((p) => p[0] >= maxX - Math.max((maxX - minX) * 0.2, 1));
  return right.reduce((m, p) => (p[1] > m[1] ? p : m), right[0]);
}

function rectRing(x: number, y: number, w: number, h: number, t: number): string {
  const R = (a: number, b: number, c: number, d: number) => `M${r2(a)} ${r2(b)}L${r2(a + c)} ${r2(b)}L${r2(a + c)} ${r2(b + d)}L${r2(a)} ${r2(b + d)}Z`;
  return R(x, y, w, h) + R(x + t, y + t, w - 2 * t, h - 2 * t);
}

function diamond(cx: number, cy: number, r: number): string {
  return `M${r2(cx)} ${r2(cy - r)}L${r2(cx + r)} ${r2(cy)}L${r2(cx)} ${r2(cy + r)}L${r2(cx - r)} ${r2(cy)}Z`;
}

export function layoutBlock(text: string, stack: FontStack, o: BlockOptions): BlockResult {
  const cursive = !!o.cursive;
  const cs = { ...DEFAULT_CURSIVE, ...(o.cursiveStyle ?? {}) };
  const slant = cursive ? Math.tan((cs.slant * Math.PI) / 180) : 0;
  const spacing = o.spacing;
  const gap = cursive ? o.size * 0.17 + o.spacing * 0.5 : undefined;
  const eff = { ...o, spacing, gap };
  const size = o.size;
  const primary = stack[0];
  const ascent = (primary.ascender / primary.unitsPerEm) * size;
  const descent = (-primary.descender / primary.unitsPerEm) * size;
  const step = size * o.lineHeight;
  const rand = seeded(o.seed ?? 7);
  const half = 0.042 * size;
  const nibs = nibFor(cs.pen, size);
  const pen = nibs.letter;
  const joinPen = nibs.join;
  const nibLen = cursive ? cs.nib * size : 0;
  const nibSteps = nibLen > 0.5 ? Math.min(8, Math.max(3, Math.round(nibLen / 0.8))) : 1;

  // ── Illuminated initial ───────────────────────────────────
  const firstChar = Array.from(text.trimStart())[0] ?? '';
  const useInitial = !!o.initial && /\p{L}/u.test(firstChar);
  const initSize = size * 2.1;
  let initW = 0;
  let initBox: { x: number; y: number; w: number; h: number } | null = null;
  let initGlyph: { font: Font; glyph: Glyph } | null = null;
  const body = useInitial ? text.trimStart().slice(firstChar.length) : text;
  if (useInitial) {
    const font = pickFont(stack, firstChar);
    const glyph = font.charToGlyph(firstChar);
    const bb = glyph.getBoundingBox();
    const sc = initSize / font.unitsPerEm;
    const gw = (bb.x2 - bb.x1) * sc;
    const gh = (bb.y2 - bb.y1) * sc;
    const m = size * 0.28;
    const side = Math.max(gw, gh) + m * 2;
    initBox = { x: 0, y: 0, w: side, h: side };
    initW = side + size * 0.3;
    initGlyph = { font, glyph };
  }

  const paragraphs = body.split('\n');
  const lines = paragraphs.flatMap((p, i) => wrap(p.replace(/^ +/, i === 0 ? '' : ''), stack, eff, i === 0 ? o.maxWidth - initW : o.maxWidth));
  const shaped = lines.map((l) => shapeLine(l, stack, size, spacing, gap));
  const lineWidths = shaped.map((s, i) => s.width + (i === 0 ? initW : 0));
  const inkWidth = Math.max(1, ...lineWidths);
  const lean = ascent * slant;
  const tailRoom = cursive ? size * 0.8 : 0;
  // The initial box is aligned so its bottom sits on the first baseline.
  const topPad = initBox ? Math.max(0, initBox.h - ascent - size * 0.05) : 0;
  const width = inkWidth + lean + tailRoom;

  let d = '';
  let connectors = '';
  let ornament = '';
  const pieces: BlockResult['pieces'] = [];
  const push = (kind: PieceKind, part: string) => {
    if (!part) return;
    if (kind === 'glyph') d += part;
    else if (kind === 'join') connectors += part;
    else ornament += part;
    pieces.push({ d: part, kind });
  };

  shaped.forEach((s, i) => {
    const lineOffset = o.align === 'left' ? 0 : o.align === 'center' ? (inkWidth - lineWidths[i]) / 2 : inkWidth - lineWidths[i];
    const baseline = topPad + ascent + i * step;
    const skew = (p: Pt): Pt => (cursive ? [p[0] + (baseline - p[1]) * slant, p[1]] : p);
    let x0 = lineOffset;

    // Initial letter + gilded frame at the start of the first line.
    if (i === 0 && initBox && initGlyph) {
      const bx = x0;
      const by = baseline - initBox.h + size * 0.06;
      const { font, glyph } = initGlyph;
      const sc = initSize / font.unitsPerEm;
      const bb = glyph.getBoundingBox();
      const gx = bx + (initBox.w - (bb.x2 - bb.x1) * sc) / 2 - bb.x1 * sc;
      const gy = by + (initBox.h + (bb.y2 - bb.y1) * sc) / 2 + bb.y1 * sc;
      const t = size * 0.03;
      let frame = rectRing(bx, by, initBox.w, initBox.h, t);
      const ins = size * 0.09;
      frame += rectRing(bx + ins, by + ins, initBox.w - ins * 2, initBox.h - ins * 2, t * 0.4);
      for (const [cx, cy] of [
        [bx, by],
        [bx + initBox.w, by],
        [bx, by + initBox.h],
        [bx + initBox.w, by + initBox.h],
      ])
        frame += diamond(cx, cy, size * 0.1);
      push('ornament', frame);
      // Flourishes curling out of two corners.
      const curl = (cx: number, cy: number, dir: number) =>
        nibVariable(
          sampleChain([
            [cx, cy],
            [cx + dir * size * 0.35, cy - dir * size * 0.05],
            [cx + dir * size * 0.42, cy + dir * size * 0.3],
            [cx + dir * size * 0.2, cy + dir * size * 0.28],
            [cx + dir * size * 0.08, cy + dir * size * 0.26],
            [cx + dir * size * 0.1, cy + dir * size * 0.12],
            [cx + dir * size * 0.2, cy + dir * size * 0.14],
          ]),
          joinPen,
          (k) => 1 - k * 0.7,
        );
      push('join', curl(bx + initBox.w + size * 0.1, by - size * 0.02, 1));
      push('join', curl(bx - size * 0.1, by + initBox.h + size * 0.02, -1));
      const skel = SKELETONS.get(font)?.glyphs[glyph.name ?? ''];
      if (skel) {
        const big = nibFor(cs.pen === 'mono' ? 'fine' : cs.pen, initSize).letter;
        let part = '';
        for (const st of skel.strokes) part += nibPolyline(smoothPolyline(st.map(([X, Y]) => [gx + X * sc, gy - Y * sc] as Pt), 3), big);
        for (const [X, Y, r] of skel.dots) part += nibDot([gx + X * sc, gy - Y * sc], r * sc, big);
        push('glyph', part);
      } else {
        push('glyph', commandsToD(glyph.getPath(gx, gy, initSize).commands, (x, y) => [x, y]));
      }
      x0 += initW;
    }

    let prev: { exit: Pt; char: string } | null = null;
    s.placed.forEach((p, j) => {
      const isSpace = p.char === ' ' || p.char === ' ';
      if (isSpace) {
        prev = null;
        return;
      }
      const drift = cursive ? (rand() - 0.5) * size * 0.07 * cs.wobble : 0;
      const rot = 0;
      const gx = x0 + p.x;
      const by = baseline + drift;
      const cmds = p.glyph.getPath(gx, by, size).commands;
      const cx = gx + p.advance / 2;
      const cy = by - size * 0.35;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const turn = (x: number, y: number): Pt =>
        rot ? [cx + (x - cx) * cosR - (y - cy) * sinR, cy + (x - cx) * sinR + (y - cy) * cosR] : [x, y];

      const skel = cursive ? SKELETONS.get(p.font)?.glyphs[p.glyph.name ?? ''] : undefined;
      let glyphD = '';
      let entry: Pt | null = null;
      let exit: Pt | null = null;
      if (skel) {
        const sc = size / p.font.unitsPerEm;
        const local = skel.strokes.map((st) => smoothPolyline(st.map(([X, Y]) => turn(gx + X * sc, by - Y * sc)), 3));
        for (const st of local) glyphD += nibPolyline(st.map(skew), pen);
        for (const [X, Y, r] of skel.dots) glyphD += nibDot(skew(turn(gx + X * sc, by - Y * sc)), r * sc, pen);
        const jp = skeletonJoinPoints(local);
        entry = jp?.entry ?? null;
        exit = skeletonExit(local);
      } else if (cursive && nibSteps > 1) {
        for (let k = 0; k < nibSteps; k++) {
          const t = k / (nibSteps - 1) - 0.5;
          const ox = Math.cos(-Math.PI / 6) * nibLen * t;
          const oy = Math.sin(-Math.PI / 6) * nibLen * t;
          glyphD += commandsToD(cmds, (x, y) => skew(turn(x + ox, y + oy)));
        }
        const raw = outlineJoinPoints(cmds, half);
        if (raw) ({ entry, exit } = { entry: turn(...raw.entry), exit: turn(...raw.exit) });
      } else {
        glyphD = commandsToD(cmds, (x, y) => skew(turn(x, y)));
        if (cursive) {
          const raw = outlineJoinPoints(cmds, half);
          if (raw) ({ entry, exit } = { entry: turn(...raw.entry), exit: turn(...raw.exit) });
        }
      }

      const joinable = !NO_JOIN.has(p.char);
      // Join from the previous letter, drawn before this one (writing order).
      const near = (a: Pt, b: Pt) => b[0] - a[0] < size * 0.7 && Math.abs(b[1] - a[1]) < size * 0.62;
      if (cursive && prev && entry && joinable && !NO_JOIN.has((prev as { char: string }).char) && near((prev as { exit: Pt }).exit, entry)) {
        const from = (prev as { exit: Pt }).exit;
        const dx = Math.max(entry[0] - from[0], size * 0.08);
        const high = (q: Pt) => q[1] < baseline - size * 0.32;
        // A letter that ends high and a letter that starts low: lift the pen instead of looping.
        if (!(high(from) && !high(entry))) {
          const dip = size * cs.dip * (0.8 + rand() * 0.4);
          const rise = Math.min(from[1], entry[1]) - size * 0.05;
          const chain: Pt[] =
            cs.pen === 'hat'
              ? // keşide: a level, slightly sagging stroke along the baseline
                [from, [from[0] + dx * 0.33, Math.max(from[1], entry[1]) + size * 0.025], [entry[0] - dx * 0.33, Math.max(from[1], entry[1]) + size * 0.025], entry]
              : [from, [from[0] + dx * 0.28, Math.max(from[1], high(from) ? from[1] : baseline) + dip], [entry[0] - dx * 0.42, rise + (entry[1] - rise) * 0.2], entry];
          push('join', nibVariable(sampleChain(chain.map(skew)), joinPen, (k) => 0.85 + 0.15 * Math.abs(1 - 2 * k)));
        }
      }

      push('glyph', glyphD);
      if (!cursive || !exit) return;
      prev = { exit, char: p.char };

      // Word endings: a flourish chosen by the letter's shape (and a little chance).
      const next = s.placed[j + 1];
      const wordEnd = !next || next.char === ' ' || next.char === ' ';
      if (!wordEnd || !joinable || next || i !== shaped.length - 1) return;
      const e = exit;
      const lineEnd = !next;
      const high = e[1] < baseline - size * 0.32;
      const r = rand();
      let chain: Pt[];
      if (lineEnd) {
        // Long swash ending in a small spiral.
        chain = [
          e,
          [e[0] + size * 0.3, e[1] + size * 0.12],
          [e[0] + size * 0.62, baseline + size * 0.08],
          [e[0] + size * 0.78, baseline - size * 0.22],
          [e[0] + size * 0.86, baseline - size * 0.42],
          [e[0] + size * 0.62, baseline - size * 0.46],
          [e[0] + size * 0.6, baseline - size * 0.3],
          [e[0] + size * 0.58, baseline - size * 0.2],
          [e[0] + size * 0.7, baseline - size * 0.2],
          [e[0] + size * 0.72, baseline - size * 0.28],
        ];
      } else if (high || r < 0.3) {
        // Curl: out to the right, hooking back down.
        chain = [e, [e[0] + size * 0.14, e[1] - size * 0.1], [e[0] + size * 0.24, e[1] + size * 0.02], [e[0] + size * 0.14, e[1] + size * 0.1]];
      } else if (r < 0.62) {
        // Descender: falls below the baseline and turns left.
        chain = [e, [e[0] + size * 0.1, e[1] + size * 0.18], [e[0] + size * 0.04, baseline + size * 0.34], [e[0] - size * 0.1, baseline + size * 0.3]];
      } else {
        // Flick: a quick upward release.
        chain = [e, [e[0] + size * 0.08, Math.max(e[1], baseline) + size * 0.05], [e[0] + size * 0.16, baseline + size * 0.01], [e[0] + size * 0.24, baseline - size * 0.13]];
      }
      push('join', nibVariable(sampleChain(chain.map(skew)), joinPen, (k) => 1 - k * 0.75));
    });
  });

  const height = topPad + ascent + descent + (lines.length - 1) * step + (cursive ? size * 0.45 : 0);
  return { d, connectors, ornament, pieces, width, height, lines: lines.length, lineStep: step, firstBaseline: topPad + ascent };
}

// ─────────────────────────────────────────────────────────────
//  Bending a laid-out line onto a circle (handwriting rings)
// ─────────────────────────────────────────────────────────────

/** Applies fn to every coordinate pair of absolute M/L/Q/C/Z path data. */
export function warpPath(d: string, fn: (x: number, y: number) => [number, number]): string {
  const re = /([MLQCZ])([^MLQCZ]*)/g;
  let out = '';
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) {
    const nums = m[2].trim() ? m[2].trim().split(/[\s,]+/).map(Number) : [];
    out += m[1];
    const parts: string[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const [x, y] = fn(nums[i], nums[i + 1]);
      parts.push(`${r2(x)} ${r2(y)}`);
    }
    out += parts.join(' ');
  }
  return out;
}

/**
 * Lays the text out as one handwritten line and bends it round a circle:
 * the baseline follows radius r, letters stand outward, the middle of the
 * line sits at centerDeg (−90 = top). Long text shrinks to fit.
 */
export function blockOnCircle(text: string, stack: FontStack, o: BlockOptions & { cx: number; cy: number; r: number; centerDeg: number }): BlockResult {
  const line = text.replace(/\s+/g, ' ').trim();
  const opts = { ...o, maxWidth: 1e9, initial: false, align: 'left' as const };
  let block = layoutBlock(line, stack, opts);
  const arc = 2 * Math.PI * o.r * 0.94;
  if (block.width > arc) {
    const k = arc / block.width;
    block = layoutBlock(line, stack, { ...opts, size: o.size * k, spacing: o.spacing * k });
  }
  const base = block.firstBaseline;
  const mid = block.width / 2;
  const c0 = (o.centerDeg * Math.PI) / 180;
  const fn = (x: number, y: number): [number, number] => {
    const a = c0 + (x - mid) / o.r;
    const rad = o.r + (base - y);
    return [o.cx + rad * Math.cos(a), o.cy + rad * Math.sin(a)];
  };
  return {
    ...block,
    d: warpPath(block.d, fn),
    connectors: warpPath(block.connectors, fn),
    ornament: '',
    pieces: block.pieces.map((p) => ({ ...p, d: warpPath(p.d, fn) })),
    width: o.cx * 2,
    height: o.cy * 2,
  };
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
