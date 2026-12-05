import { useMemo, type Ref } from 'react';
import type { Letter } from '../engine/letterCodec';
import { DEFAULT_STYLE } from '../engine/ornaments';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import { layoutBlock, type BlockResult } from '../engine/typography';
import { useFonts } from '../hooks/useFonts';
import { SigilRenderer } from './SigilRenderer';

interface Props {
  letter: Letter;
  fontKey: string;
  className?: string;
  svgRef?: Ref<SVGSVGElement>;
  /** Hide the seal (e.g. while it is still unbroken on screen). */
  hideSeal?: boolean;
  idPrefix?: string;
}

const W = 1000;
const M = 96;
const INNER = W - M * 2;
const GOLD = '#C6A45C';
const IVORY = '#E9DFC5';

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}.${m}.${y}` : iso;
}

/** The letter as one SVG page: addressee, date, subject, body, signature and the sender's seal. */
export function LetterSheet({ letter, fontKey, className, svgRef, hideSeal, idPrefix = 'letter' }: Props) {
  const { stack, ready } = useFonts();
  const fonts = ready ? stack(fontKey) : null;

  const seal = useMemo(() => {
    const who = letter.from.trim() || letter.to.trim() || 'Sigil';
    return generateSigil(who, defaultSettings(letter.planet)) ?? generateSigil('Sigil', defaultSettings(letter.planet));
  }, [letter.from, letter.to, letter.planet]);

  const layout = useMemo(() => {
    if (!fonts) return null;
    const c = letter.cursive;
    const block = (text: string, size: number, align: 'left' | 'center' | 'right', maxWidth: number, lineHeight = 1.35): BlockResult | null =>
      text.trim() ? layoutBlock(text.trim(), fonts, { size, spacing: size * 0.08, lineHeight, align, maxWidth, cursive: c, seed: text.length }) : null;
    return {
      to: block(letter.to, 34, 'left', 520),
      date: letter.date ? layoutBlock(formatDate(letter.date), fonts, { size: 24, spacing: 2, lineHeight: 1.2, align: 'right', maxWidth: 400 }) : null,
      subject: block(letter.subject, 58, 'center', INNER, 1.3),
      body: block(letter.body, 33, 'left', INNER, 1.85),
      sign: block(letter.from, 40, 'right', 600),
    };
  }, [fonts, letter]);

  if (!layout) return <div className={`${className ?? ''} flex aspect-[3/4] items-center justify-center`}><p className="font-serif italic text-mute">Alfabe yükleniyor…</p></div>;

  const items: { b: BlockResult; x: number; y: number; fill: string }[] = [];
  let y = 104;
  const head = Math.max(layout.to?.height ?? 0, layout.date?.height ?? 0);
  if (layout.to) items.push({ b: layout.to, x: M, y, fill: GOLD });
  if (layout.date) items.push({ b: layout.date, x: W - M - layout.date.width, y: y + 6, fill: '#77736B' });
  y += head + (head ? 56 : 0);
  if (layout.subject) {
    items.push({ b: layout.subject, x: (W - layout.subject.width) / 2, y, fill: GOLD });
    y += layout.subject.height + 34;
  }
  const dividerY = y;
  y += 52;
  if (layout.body) {
    items.push({ b: layout.body, x: M, y, fill: IVORY });
    y += layout.body.height + 56;
  }
  if (layout.sign) {
    items.push({ b: layout.sign, x: W - M - layout.sign.width, y, fill: GOLD });
    y += layout.sign.height + 36;
  }
  const sealSize = 300;
  const sealY = y;
  const H = Math.max(y + sealSize + 90, 900);

  const sealStyle = {
    ...DEFAULT_STYLE,
    showGrid: false,
    showNumbers: false,
    glow: 0.45,
    strokeWidth: 7,
    borderStyle: 'double' as const,
    inscription: { ...DEFAULT_STYLE.inscription, text: letter.from, fontKey, placement: 'outer' as const, size: 50, spacing: 10 },
  };

  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={`${letter.from} tarafından ${letter.to} için mektup`}>
      <defs>
        <radialGradient id={`${idPrefix}-bg`} cx="50%" cy="30%" r="80%">
          <stop offset="0" stopColor="#1a1814" />
          <stop offset="1" stopColor="#0d0c0a" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${idPrefix}-bg)`} />
      <rect x={26} y={26} width={W - 52} height={H - 52} fill="none" stroke={GOLD} strokeWidth={1.6} opacity={0.75} />
      <rect x={38} y={38} width={W - 76} height={H - 76} fill="none" stroke={GOLD} strokeWidth={0.7} opacity={0.45} />
      {[
        [38, 38],
        [W - 38, 38],
        [38, H - 38],
        [W - 38, H - 38],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={9} fill="none" stroke={GOLD} strokeWidth={1.2} opacity={0.8} />
          <rect x={cx - 3} y={cy - 3} width={6} height={6} fill={GOLD} transform={`rotate(45 ${cx} ${cy})`} opacity={0.8} />
        </g>
      ))}
      <g opacity={0.7}>
        <line x1={M + 120} x2={W / 2 - 18} y1={dividerY} y2={dividerY} stroke={GOLD} strokeWidth={1} />
        <line x1={W / 2 + 18} x2={W - M - 120} y1={dividerY} y2={dividerY} stroke={GOLD} strokeWidth={1} />
        <rect x={W / 2 - 6} y={dividerY - 6} width={12} height={12} fill="none" stroke={GOLD} strokeWidth={1.4} transform={`rotate(45 ${W / 2} ${dividerY})`} />
      </g>
      {items.map(({ b, x, y: yy, fill }, i) => (
        <g key={i} transform={`translate(${x.toFixed(1)} ${yy.toFixed(1)})`} fill={fill}>
          <path d={b.d} />
          {b.connectors && <path d={b.connectors} />}
        </g>
      ))}
      {!hideSeal && seal && (
        <SigilRenderer result={seal} style={sealStyle} x={(W - sealSize) / 2} y={sealY} width={sealSize} height={sealSize} staticId={`${idPrefix}-seal`} />
      )}
    </svg>
  );
}
