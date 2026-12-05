import { useId } from 'react';
import type { LetterPaper } from '../engine/letterCodec';

// ─────────────────────────────────────────────────────────────
//  Tezhip — Ottoman/Turkish illumination ornaments for frames:
//  cetvel (ruled gold & lapis lines), zencerek (chain border),
//  köşebent (corner pieces with helezon vine and rumi leaves),
//  tepelik / şemse (radiant medallion), hatayi (stylised flower).
// ─────────────────────────────────────────────────────────────

export type OrnamentStyle = 'tezhip' | 'sade';
export const ORNAMENT_LABELS: Record<OrnamentStyle, string> = { tezhip: 'Tezhip', sade: 'Sade' };

export interface Palette {
  gold: string;
  goldLight: string;
  lapis: string;
  red: string;
}

export const TEZHIP_PALETTES: Record<LetterPaper, Palette> = {
  leather: { gold: '#C6A45C', goldLight: '#E6CE92', lapis: '#2c4f96', red: '#a5432e' },
  parchment: { gold: '#a8792b', goldLight: '#c99a45', lapis: '#1d3b78', red: '#8a2a1a' },
};

const f = (n: number) => n.toFixed(1);

/** A rumi: a curved, pointed leaf whose tip curls back (local origin at the stem, pointing +x). */
export function rumiPath(L: number): string {
  return (
    `M0 0C${f(L * 0.22)} ${f(-L * 0.46)} ${f(L * 0.8)} ${f(-L * 0.56)} ${f(L)} ${f(-L * 0.2)}` +
    `C${f(L * 1.04)} ${f(-L * 0.04)} ${f(L * 0.9)} ${f(L * 0.04)} ${f(L * 0.76)} ${f(-L * 0.02)}` +
    `C${f(L * 0.84)} ${f(-L * 0.18)} ${f(L * 0.68)} ${f(-L * 0.3)} ${f(L * 0.54)} ${f(-L * 0.18)}` +
    `C${f(L * 0.42)} ${f(-L * 0.08)} ${f(L * 0.3)} ${f(L * 0.06)} 0 0Z`
  );
}

/** Almond petal, base at origin pointing up. */
function petal(len: number, w: number): string {
  return `M0 0C${f(w)} ${f(-len * 0.3)} ${f(w * 0.7)} ${f(-len * 0.85)} 0 ${f(-len)}C${f(-w * 0.7)} ${f(-len * 0.85)} ${f(-w)} ${f(-len * 0.3)} 0 0Z`;
}

/** Hatayi: an eight-petalled stylised flower. */
export function Hatayi({ x, y, r, p }: { x: number; y: number; r: number; p: Palette }) {
  return (
    <g transform={`translate(${f(x)} ${f(y)})`}>
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={petal(r, r * 0.38)} transform={`rotate(${i * 45})`} fill={i % 2 ? p.goldLight : p.gold} />
      ))}
      <circle r={r * 0.36} fill={p.red} />
      <circle r={r * 0.2} fill={p.goldLight} />
    </g>
  );
}

/** Logarithmic helezon (spiral vine) as path data, starting at origin heading +x. */
function helezon(R: number, turns = 1.6): { d: string; pts: [number, number, number][] } {
  const pts: [number, number, number][] = [];
  const N = 60;
  const end = turns * Math.PI * 2;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * end;
    const r = R * Math.exp(-0.32 * t);
    pts.push([R + -r * Math.cos(t) + (R - R), -r * Math.sin(t) + 0, t]);
  }
  // shift so the spiral starts at the origin
  const [sx, sy] = pts[0];
  const moved = pts.map(([x, y, t]) => [x - sx, y - sy, t] as [number, number, number]);
  return { d: `M${moved.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, pts: moved };
}

/** Helezon vine with rumi leaves budding off it. */
export function RumiScroll({ x, y, R, rotate = 0, flip = false, p }: { x: number; y: number; R: number; rotate?: number; flip?: boolean; p: Palette }) {
  const { d, pts } = helezon(R);
  const leaves = [12, 26, 40].map((i) => {
    const [px, py] = pts[i];
    const [qx, qy] = pts[i + 1];
    const ang = (Math.atan2(qy - py, qx - px) * 180) / Math.PI;
    return { px, py, ang, L: R * (0.75 - i * 0.008) };
  });
  return (
    <g transform={`translate(${f(x)} ${f(y)}) rotate(${rotate}) scale(${flip ? -1 : 1} 1)`}>
      <path d={d} fill="none" stroke={p.gold} strokeWidth={R * 0.07} strokeLinecap="round" />
      {leaves.map((l, i) => (
        <path key={i} d={rumiPath(l.L)} transform={`translate(${f(l.px)} ${f(l.py)}) rotate(${f(l.ang + (i % 2 ? 50 : -40))})`} fill={i % 2 ? p.goldLight : p.gold} />
      ))}
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={R * 0.08} fill={p.red} />
    </g>
  );
}

/** Şemse: a radiant medallion with tığ rays and a hatayi heart. */
export function Semse({ x, y, r, p }: { x: number; y: number; r: number; p: Palette }) {
  return (
    <g transform={`translate(${f(x)} ${f(y)})`}>
      {Array.from({ length: 24 }, (_, i) => {
        const long = i % 2 === 0;
        const a = (i / 24) * 360;
        const len = r * (long ? 0.62 : 0.38);
        return <path key={i} d={`M${f(-r * 0.05)} ${f(-r)}L0 ${f(-r - len)}L${f(r * 0.05)} ${f(-r)}Z`} fill={long ? p.gold : p.goldLight} transform={`rotate(${a})`} />;
      })}
      <circle r={r} fill={p.lapis} stroke={p.gold} strokeWidth={r * 0.08} />
      <circle r={r * 0.82} fill="none" stroke={p.goldLight} strokeWidth={r * 0.03} strokeDasharray={`${f(r * 0.06)} ${f(r * 0.08)}`} />
      <Hatayi x={0} y={0} r={r * 0.62} p={p} />
    </g>
  );
}

/** Köşebent: lapis quarter field with a gold helezon and rumi leaves, for the top-left corner (mirror for others). */
function Kosebent({ R, p }: { R: number; p: Palette }) {
  const clip = `kb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const quarter = `M0 0L${f(R)} 0A${f(R)} ${f(R)} 0 0 1 0 ${f(R)}Z`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <path d={quarter} />
        </clipPath>
      </defs>
      <path d={quarter} fill={p.lapis} opacity={0.92} />
      <path d={`M${f(R)} 0A${f(R)} ${f(R)} 0 0 1 0 ${f(R)}`} fill="none" stroke={p.gold} strokeWidth={2.4} />
      <path d={`M${f(R * 0.86)} 0A${f(R * 0.86)} ${f(R * 0.86)} 0 0 1 0 ${f(R * 0.86)}`} fill="none" stroke={p.goldLight} strokeWidth={0.8} strokeDasharray="3 4" />
      <g clipPath={`url(#${clip})`}>
        <RumiScroll x={R * 0.12} y={R * 0.52} R={R * 0.3} rotate={-10} p={p} />
        <RumiScroll x={R * 0.52} y={R * 0.12} R={R * 0.3} rotate={100} flip p={p} />
      </g>
      <Hatayi x={R * 0.2} y={R * 0.2} r={R * 0.14} p={p} />
    </g>
  );
}

/** Zencerek: an interlaced chain running along a straight edge. */
function Zencerek({ x1, y1, x2, y2, p }: { x1: number; y1: number; x2: number; y2: number; p: Palette }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const step = 22;
  const n = Math.max(0, Math.floor(len / step));
  const off = (len - n * step) / 2;
  return (
    <g transform={`translate(${f(x1)} ${f(y1)}) rotate(${f(ang)})`}>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${f(off + step * (i + 0.5))} 0)`}>
          <ellipse rx={step * 0.62} ry={4.2} fill="none" stroke={p.gold} strokeWidth={1.3} />
          <circle r={1.8} fill={i % 2 ? p.red : p.lapis} />
        </g>
      ))}
    </g>
  );
}

/** Full illuminated frame for a W×H sheet. */
export function TezhipFrame({ W, H, paper }: { W: number; H: number; paper: LetterPaper }) {
  const p = TEZHIP_PALETTES[paper];
  const o = 44; // outer cetvel inset
  const band = 30; // zencerek band width
  const i1 = o + 8;
  const i2 = o + band + 10;
  const K = Math.min(W, H) * 0.14;
  return (
    <g>
      {/* cetvel: gold – lapis – gold rules */}
      <rect x={o} y={o} width={W - o * 2} height={H - o * 2} fill="none" stroke={p.gold} strokeWidth={5} />
      <rect x={i1} y={i1} width={W - i1 * 2} height={H - i1 * 2} fill="none" stroke={p.lapis} strokeWidth={2} />
      <rect x={i2} y={i2} width={W - i2 * 2} height={H - i2 * 2} fill="none" stroke={p.lapis} strokeWidth={2} />
      <rect x={i2 + 5} y={i2 + 5} width={W - (i2 + 5) * 2} height={H - (i2 + 5) * 2} fill="none" stroke={p.gold} strokeWidth={1.2} />
      {/* zencerek band */}
      {(() => {
        const m = o + 4 + band / 2 + 2;
        return (
          <>
            <Zencerek x1={m + K * 0.55} y1={m} x2={W - m - K * 0.55} y2={m} p={p} />
            <Zencerek x1={m + K * 0.55} y1={H - m} x2={W - m - K * 0.55} y2={H - m} p={p} />
            <Zencerek x1={m} y1={m + K * 0.55} x2={m} y2={H - m - K * 0.55} p={p} />
            <Zencerek x1={W - m} y1={m + K * 0.55} x2={W - m} y2={H - m - K * 0.55} p={p} />
          </>
        );
      })()}
      {/* köşebentler */}
      {(
        [
          [i2 + 5, i2 + 5, 1, 1],
          [W - i2 - 5, i2 + 5, -1, 1],
          [i2 + 5, H - i2 - 5, 1, -1],
          [W - i2 - 5, H - i2 - 5, -1, -1],
        ] as const
      ).map(([x, y, sx, sy], i) => (
        <g key={i} transform={`translate(${f(x)} ${f(y)}) scale(${sx} ${sy})`}>
          <Kosebent R={K} p={p} />
        </g>
      ))}
      {/* tepelik: şemse on the top and bottom rules */}
      <Semse x={W / 2} y={o + band / 2 + 6} r={20} p={p} />
      <Semse x={W / 2} y={H - o - band / 2 - 6} r={20} p={p} />
    </g>
  );
}

/** Divider: hatayi in the middle with rumi leaves and fading rules. */
export function TezhipDivider({ x, y, width, paper, flip = false }: { x: number; y: number; width: number; paper: LetterPaper; flip?: boolean }) {
  const p = TEZHIP_PALETTES[paper];
  const h = width / 2;
  return (
    <g transform={`translate(${f(x)} ${f(y)}) scale(1 ${flip ? -1 : 1})`}>
      <line x1={-h} x2={-34} y1={0} y2={0} stroke={p.gold} strokeWidth={1.2} />
      <line x1={34} x2={h} y1={0} y2={0} stroke={p.gold} strokeWidth={1.2} />
      <circle cx={-h - 6} cy={0} r={2.6} fill={p.lapis} />
      <circle cx={h + 6} cy={0} r={2.6} fill={p.lapis} />
      <path d={rumiPath(30)} transform="translate(-18 4) rotate(200)" fill={p.gold} />
      <path d={rumiPath(30)} transform="translate(18 4) scale(-1 1) rotate(200)" fill={p.gold} />
      <path d={rumiPath(18)} transform="translate(-14 -6) rotate(160)" fill={p.goldLight} />
      <path d={rumiPath(18)} transform="translate(14 -6) scale(-1 1) rotate(160)" fill={p.goldLight} />
      <Hatayi x={0} y={0} r={13} p={p} />
    </g>
  );
}
