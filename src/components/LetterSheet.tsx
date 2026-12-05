import { motion } from 'framer-motion';
import { useMemo, type Ref } from 'react';
import type { Letter } from '../engine/letterCodec';
import { normalizeName } from '../engine/numerology';
import { DEFAULT_STYLE } from '../engine/ornaments';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import { layoutBlock, type BlockResult } from '../engine/typography';
import { useFonts } from '../hooks/useFonts';
import type { SigilStyle } from '../types/sigil';
import { InkText, pieceBox, writingDuration, writingSchedule } from './InkText';
import { Quill, type QuillStop } from './Quill';
import { PAPERS, PaperSurface } from './Paper';
import { TezhipDivider, TezhipFrame } from './Tezhip';
import { SigilRenderer } from './SigilRenderer';

interface Props {
  letter: Letter;
  fontKey: string;
  className?: string;
  svgRef?: Ref<SVGSVGElement>;
  /** Write the letter out stroke by stroke. */
  animate?: boolean;
  /** Plain, easy-to-read rendering (used for the Latin translation). */
  plain?: boolean;
  idPrefix?: string;
}

const W = 1000;
/** Writing speed multiplier: 0.54 ≈ 4 letters per second (letter 0.34 s + join 0.16 s at 1). */
const SPEED = 0.54;



export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}.${m}.${y}` : iso;
}

/** Which name the seal is made from: the sender, or sender + addressee when the name is too short. */
export function sealName(letter: Pick<Letter, 'from' | 'to'>): string {
  const from = letter.from.trim();
  if (normalizeName(from).length >= 3) return from;
  const both = `${from}${letter.to.trim()}`;
  return normalizeName(both).length >= 3 ? both : 'Sigil';
}

export function plainSealStyle(color: string, strokeWidth = 10): SigilStyle {
  return {
    ...DEFAULT_STYLE,
    color,
    strokeWidth,
    glow: 0.35,
    showGrid: false,
    showNumbers: false,
    borderStyle: 'none',
    ringCount: 0,
    ornaments: [],
    markerStyle: 'classic',
    inscription: { ...DEFAULT_STYLE.inscription, placement: 'none', text: '' },
  };
}

/** The letter as one SVG page: addressee, date, subject, body, signature and the sender's seal. */
export function LetterSheet({ letter, fontKey, className, svgRef, animate = false, plain = false, idPrefix = 'letter' }: Props) {
  const { stack, ready } = useFonts();
  const fonts = ready ? stack(fontKey) : null;
  const paper = PAPERS[letter.paper ?? 'leather'];
  const parchment = letter.paper === 'parchment';
  const tezhip = false; // letters keep their classic frame
  const M = tezhip ? 150 : 104;
  const INNER = W - M * 2;

  const seal = useMemo(() => generateSigil(sealName(letter), defaultSettings(letter.planet)), [letter.from, letter.to, letter.planet]); // eslint-disable-line react-hooks/exhaustive-deps

  const layout = useMemo(() => {
    if (!fonts) return null;
    const c = letter.cursive && !plain;
    const zoom = plain ? 1.12 : 1;
    const block = (text: string, size: number, align: 'left' | 'center' | 'right', maxWidth: number, lineHeight = 1.4, initial = false): BlockResult | null =>
      text.trim()
        ? layoutBlock(text.trim(), fonts, { size, spacing: size * (plain ? 0.015 : 0.08), lineHeight, align, maxWidth, cursive: c, seed: text.length, initial, cursiveStyle: { pen: letter.pen ?? 'mono' } })
        : null;
    return {
      to: block(letter.to, 34 * zoom, 'left', 520),
      date: letter.date ? layoutBlock(formatDate(letter.date), fonts, { size: 24, spacing: 2, lineHeight: 1.2, align: 'right', maxWidth: 400 }) : null,
      subject: block(letter.subject, 58 * zoom, 'center', INNER, 1.35),
      body: block(letter.body, 33 * zoom, 'left', INNER, c ? 2 : 1.7, letter.initial && !plain),
      sign: block(letter.from, 42 * zoom, 'right', 600),
    };
  }, [fonts, letter, plain]);

  if (!layout) {
    return (
      <div className={`${className ?? ''} flex aspect-[3/4] items-center justify-center`}>
        <p className="font-serif italic text-mute">Alfabe yükleniyor…</p>
      </div>
    );
  }

  // ── Page layout & writing order ───────────────────────────
  type Item = { b: BlockResult; x: number; y: number; color: string; id: string; delay: number };
  const items: Item[] = [];
  let t = 0.3;
  const add = (b: BlockResult, x: number, y: number, color: string, id: string) => {
    items.push({ b, x, y, color, id: `${idPrefix}-${id}`, delay: t });
    t += writingDuration(b, SPEED) + 0.25;
  };
  let y = tezhip ? 250 : 110;
  const head = Math.max(layout.to?.height ?? 0, layout.date?.height ?? 0);
  if (layout.to) add(layout.to, M, y, paper.accent, 'to');
  if (layout.date) add(layout.date, W - M - layout.date.width, y + 6, paper.muted, 'date');
  y += head + (head ? 56 : 0);
  if (layout.subject) {
    add(layout.subject, (W - layout.subject.width) / 2, y, paper.accent, 'subj');
    y += layout.subject.height + 30;
  }
  const dividerY = y;
  y += 56;
  if (layout.body) {
    add(layout.body, M, y, paper.body, 'body');
    y += layout.body.height + 50;
  }
  if (layout.sign) {
    add(layout.sign, W - M - layout.sign.width, y, paper.accent, 'sign');
    y += layout.sign.height + 30;
  }
  const sealSize = 250;
  const sealY = y;
  const H = Math.max(y + sealSize + (tezhip ? 170 : 100), 900);
  const sealDelay = animate ? t : 0;
  // Quill path: one stop per stroke, at the moment that stroke is written.
  const quillStops: QuillStop[] = [];
  if (animate) {
    const raw: QuillStop[] = [];
    for (const it of items) {
      const sch = writingSchedule(it.b, SPEED);
      it.b.pieces.forEach((p, i) => {
        if (p.kind === 'ornament') return;
        const b = pieceBox(p.d);
        if (!b) return;
        // The nib travels with the ink: from the stroke's left edge to its right edge.
        const yy = it.y + b.y + b.h * 0.72;
        const t0 = it.delay + sch.start[i];
        if (p.kind === 'glyph') raw.push({ t: t0, x: it.x + b.x, y: yy });
        raw.push({ t: t0 + sch.dur[i], x: it.x + b.x + b.w, y: yy });
      });
    }
    raw.sort((a, b) => a.t - b.t);
    // Glide in from the top-right corner, and lift the pen in an arc between words and lines.
    if (raw.length) quillStops.push({ t: Math.max(0, raw[0].t - 0.9), x: raw[0].x + 160, y: raw[0].y - 140 });
    raw.forEach((s, i) => {
      const prev = raw[i - 1];
      if (prev) {
        const dist = Math.hypot(s.x - prev.x, s.y - prev.y);
        if (dist > 90) quillStops.push({ t: (prev.t + s.t) / 2, x: (prev.x + s.x) / 2, y: Math.min(prev.y, s.y) - Math.min(60, 18 + dist * 0.08) });
      }
      quillStops.push(s);
    });
  }
  const pid = `${idPrefix}-paper`;

  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label="Mühürlü mektup">
      <PaperSurface paper={letter.paper ?? 'leather'} pid={pid} W={W} H={H} />

      {/* ── Frame ── */}
      {tezhip ? (
        <>
          <TezhipFrame W={W} H={H} paper={letter.paper ?? 'leather'} />
          <TezhipDivider x={W / 2} y={dividerY} width={INNER - 120} paper={letter.paper ?? 'leather'} />
        </>
      ) : (
        <>
          <g fill="none" stroke={paper.line}>
            <rect x={52} y={52} width={W - 104} height={H - 104} strokeWidth={1.4} opacity={0.7} />
            <rect x={62} y={62} width={W - 124} height={H - 124} strokeWidth={0.6} opacity={0.45} />
          </g>
          {[
            [57, 57],
            [W - 57, 57],
            [57, H - 57],
            [W - 57, H - 57],
          ].map(([cx, cy], i) => (
            <rect key={i} x={cx - 4} y={cy - 4} width={8} height={8} fill={paper.line} opacity={0.8} transform={`rotate(45 ${cx} ${cy})`} />
          ))}
          <g opacity={0.7} stroke={paper.line}>
            <line x1={M + 110} x2={W / 2 - 18} y1={dividerY} y2={dividerY} strokeWidth={1} />
            <line x1={W / 2 + 18} x2={W - M - 110} y1={dividerY} y2={dividerY} strokeWidth={1} />
            <rect x={W / 2 - 6} y={dividerY - 6} width={12} height={12} fill="none" strokeWidth={1.4} transform={`rotate(45 ${W / 2} ${dividerY})`} />
          </g>
        </>
      )}

      {/* ── Writing ── */}
      {items.map((it) => (
        <InkText key={it.id} block={it.b} look={paper.look} color={it.color} id={it.id} x={it.x} y={it.y} animate={animate} delay={it.delay} speed={SPEED} />
      ))}

      {/* ── Seal: just the seal ── */}
      {seal && (
        <motion.g
          initial={animate ? { opacity: 0, scale: 1.25 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: sealDelay, duration: 0.7, ease: [0.2, 1.4, 0.4, 1] }}
          style={{ transformOrigin: `${W / 2}px ${sealY + sealSize / 2}px` }}
        >
          {parchment && <circle cx={W / 2} cy={sealY + sealSize / 2} r={sealSize * 0.43} fill={`url(#${pid}-wax)`} filter={`url(#${pid}-waxedge)`} />}
          <SigilRenderer
            result={seal}
            style={plainSealStyle(parchment ? '#f2c6a6' : '#C6A45C', parchment ? 11 : 10)}
            x={(W - sealSize) / 2 + (parchment ? sealSize * 0.1 : 0)}
            y={sealY + (parchment ? sealSize * 0.1 : 0)}
            width={parchment ? sealSize * 0.8 : sealSize}
            height={parchment ? sealSize * 0.8 : sealSize}
            staticId={`${idPrefix}-seal`}
          />
        </motion.g>
      )}
      {animate && quillStops.length > 1 && <Quill stops={quillStops} id={`${idPrefix}-quill`} />}
    </svg>
  );
}
