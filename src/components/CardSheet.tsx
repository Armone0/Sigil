import { useMemo } from 'react';
import type { PenKind } from '../engine/calligraphy';
import type { LetterPaper } from '../engine/letterCodec';
import { layoutBlock } from '../engine/typography';
import { useFonts } from '../hooks/useFonts';
import { InkText } from './InkText';
import { PAPERS, PaperSurface } from './Paper';
import { TezhipDivider, TezhipFrame, type OrnamentStyle } from './Tezhip';

export type CardFormat = 'square' | 'story';

export const CARD_FORMATS: Record<CardFormat, { label: string; W: number; H: number; px: [number, number] }> = {
  square: { label: 'Kare', W: 1000, H: 1000, px: [1080, 1080] },
  story: { label: 'Hikâye', W: 1000, H: 1778, px: [1080, 1920] },
};

export interface CardProps {
  text: string;
  fontKey: string;
  paper: LetterPaper;
  format: CardFormat;
  cursive: boolean;
  pen: PenKind;
  initial: boolean;
  gold: boolean;
  color: string;
  ornament?: OrnamentStyle;
  animate?: boolean;
  idPrefix?: string;
  className?: string;
}

/** A finished keepsake card: the sentence centred on leather or parchment, framed and ornamented. */
export function CardSheet({ text, fontKey, paper, format, cursive, pen, initial, gold, color, ornament = 'sade', animate = false, idPrefix = 'card', className }: CardProps) {
  const { stack, ready } = useFonts();
  const fonts = ready ? stack(fontKey) : null;
  const { W, H } = CARD_FORMATS[format];
  const look = paper === 'parchment' ? 'ink' : gold ? 'gold' : 'flat';
  const ink = paper === 'parchment' ? PAPERS.parchment.body : color;
  const line = PAPERS[paper].line;
  const tezhip = ornament === 'tezhip';
  const M = tezhip ? 175 : 120;

  const block = useMemo(() => {
    if (!fonts || !text.trim()) return null;
    const size = format === 'story' ? 92 : 66;
    const run = (maxWidth: number) =>
      layoutBlock(text.trim(), fonts, {
        size,
        spacing: size * 0.08,
        lineHeight: cursive ? 1.95 : 1.7,
        align: 'center',
        maxWidth,
        cursive,
        initial,
        seed: text.length,
        cursiveStyle: { pen },
      });
    // Use the whole width inside the frame, then balance the lines:
    // the narrowest measure that keeps the same number of lines.
    const full = W - (tezhip ? 260 : 220);
    const first = run(full);
    let lo = full * 0.45;
    let hi = full;
    for (let k = 0; k < 9; k++) {
      const mid = (lo + hi) / 2;
      if (run(mid).lines <= first.lines) hi = mid;
      else lo = mid;
    }
    return run(hi);
  }, [fonts, text, format, cursive, initial, pen, W, tezhip]);

  const pid = `${idPrefix}-p`;
  const boxW = W - (tezhip ? 250 : 200);
  const boxH = H - M * 2 - 220;
  const k = block ? Math.min(1, boxW / block.width, boxH / block.height) : 1;
  const bw = block ? block.width * k : 0;
  const bh = block ? block.height * k : 0;
  const tx = (W - bw) / 2;
  const ty = (H - bh) / 2;
  // Same divider as the letter: two rules and a diamond.
  const orn = (y: number) => (
    <g opacity={0.7} stroke={line} fill="none">
      <line x1={W / 2 - 220} x2={W / 2 - 18} y1={y} y2={y} strokeWidth={1} />
      <line x1={W / 2 + 18} x2={W / 2 + 220} y1={y} y2={y} strokeWidth={1} />
      <rect x={W / 2 - 6} y={y - 6} width={12} height={12} strokeWidth={1.4} transform={`rotate(45 ${W / 2} ${y})`} />
    </g>
  );

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={text}>
      <PaperSurface paper={paper} pid={pid} W={W} H={H} />
      {tezhip && <TezhipFrame W={W} H={H} paper={paper} />}
      {!tezhip && (
      <g fill="none" stroke={line}>
        <rect x={52} y={52} width={W - 104} height={H - 104} strokeWidth={1.4} opacity={0.7} />
        <rect x={62} y={62} width={W - 124} height={H - 124} strokeWidth={0.6} opacity={0.45} />
      </g>
      )}
      {!tezhip && [
        [57, 57],
        [W - 57, 57],
        [57, H - 57],
        [W - 57, H - 57],
      ].map(([cx, cy], i) => (
        <rect key={i} x={cx - 4} y={cy - 4} width={8} height={8} fill={line} opacity={0.8} transform={`rotate(45 ${cx} ${cy})`} />
      ))}
      {block && (
        <>
          {tezhip ? (
            <>
              <TezhipDivider x={W / 2} y={Math.max(ty - 70, M)} width={380} paper={paper} flip />
              <TezhipDivider x={W / 2} y={Math.min(ty + bh + 70, H - M)} width={380} paper={paper} />
            </>
          ) : (
            <>
              {orn(Math.max(ty - 60, 130))}
              {orn(Math.min(ty + bh + 60, H - 130))}
            </>
          )}
          <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${k.toFixed(4)})`}>
            <InkText block={block} look={look} color={ink} id={`${idPrefix}-t`} animate={animate} speed={0.5} />
          </g>
        </>
      )}
    </svg>
  );
}
