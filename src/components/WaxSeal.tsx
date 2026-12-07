import type { SigilResult } from '../types/sigil';
import { plainSealStyle } from './sealStyle';
import { SigilRenderer } from './SigilRenderer';

interface Props {
  seal: SigilResult;
  cx: number;
  cy: number;
  r: number;
  id: string;
}

/**
 * A red wax seal: irregular poured edge, a raised rim, gloss, and the
 * sigil pressed into the wax (shadow + highlight make it look debossed).
 */
export function WaxSeal({ seal, cx, cy, r, id }: Props) {
  const s = r * 1.7; // sigil box size
  const sx = cx - s / 2;
  const sy = cy - s / 2;
  const sw = 15;
  const o = r * 0.014; // emboss offset
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-wax`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#d9473a" />
          <stop offset="0.45" stopColor="#a8241a" />
          <stop offset="1" stopColor="#5a0c07" />
        </radialGradient>
        <filter id={`${id}-pour`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={r * 0.16} xChannelSelector="R" yChannelSelector="G" result="d" />
          <feDropShadow dx="0" dy={r * 0.05} stdDeviation={r * 0.05} floodColor="#000" floodOpacity="0.55" />
        </filter>
        <radialGradient id={`${id}-face`} cx="42%" cy="38%" r="70%">
          <stop offset="0" stopColor="#b8332a" />
          <stop offset="0.7" stopColor="#951c14" />
          <stop offset="1" stopColor="#6d100a" />
        </radialGradient>
        <linearGradient id={`${id}-bevel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9806c" />
          <stop offset="0.5" stopColor="#8f1d14" />
          <stop offset="1" stopColor="#3f0704" />
        </linearGradient>
      </defs>

      {/* poured wax */}
      <g filter={`url(#${id}-pour)`}>
        <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-wax)`} />
        <circle cx={cx + r * 0.62} cy={cy + r * 0.55} r={r * 0.24} fill="#8f1d14" />
        <circle cx={cx - r * 0.7} cy={cy + r * 0.38} r={r * 0.17} fill="#9c2117" />
      </g>

      {/* stamped face: a bevelled ring around a slightly sunken disc */}
      <circle cx={cx} cy={cy} r={r * 0.8} fill="none" stroke={`url(#${id}-bevel)`} strokeWidth={r * 0.07} />
      <circle cx={cx} cy={cy} r={r * 0.765} fill={`url(#${id}-face)`} />
      <circle cx={cx} cy={cy} r={r * 0.765} fill="none" stroke="#4a0805" strokeWidth={r * 0.02} opacity={0.7} />
      <circle cx={cx} cy={cy} r={r * 0.69} fill="none" stroke="#5e0c07" strokeWidth={r * 0.01} opacity={0.45} />

      {/* sigil pressed into the wax */}
      <SigilRenderer result={seal} style={{ ...plainSealStyle('#3d0603', sw), glow: 0 }} x={sx + o * 1.6} y={sy + o * 1.6} width={s} height={s} staticId={`${id}-s1`} />
      <SigilRenderer result={seal} style={{ ...plainSealStyle('#e4796a', sw), glow: 0 }} x={sx - o} y={sy - o} width={s} height={s} staticId={`${id}-s2`} />
      <SigilRenderer result={seal} style={{ ...plainSealStyle('#80150e', sw), glow: 0 }} x={sx} y={sy} width={s} height={s} staticId={`${id}-s3`} />

      {/* soft highlight */}
      <ellipse cx={cx - r * 0.35} cy={cy - r * 0.42} rx={r * 0.32} ry={r * 0.16} fill="#fff" opacity={0.09} transform={`rotate(-30 ${cx - r * 0.35} ${cy - r * 0.42})`} />
    </g>
  );
}
