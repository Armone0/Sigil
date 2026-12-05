import { motion } from 'framer-motion';
import { useMemo } from 'react';
import { inkDefs, inkIds, type InkLook } from '../engine/inkEffects';
import type { BlockResult, PieceKind } from '../engine/typography';

interface Props {
  block: BlockResult;
  look: InkLook;
  color: string;
  /** Unique id prefix for the gradient/filter/clip paths. */
  id: string;
  x?: number;
  y?: number;
  /** Write the text stroke by stroke, ink flowing left to right. */
  animate?: boolean;
  delay?: number;
  /** 1 = letter pace; smaller is faster. */
  speed?: number;
}

const MAX_ANIMATED = 900;

/** Seconds a stroke takes to be written at speed 1. */
export const PIECE_TIME: Record<PieceKind, number> = { glyph: 0.34, join: 0.16, ornament: 0.55 };

export interface Schedule {
  start: number[];
  dur: number[];
  total: number;
}

/** When each stroke of a block starts and how long it takes. */
export function writingSchedule(block: BlockResult, speed = 1): Schedule {
  const start: number[] = [];
  const dur: number[] = [];
  let t = 0;
  for (const p of block.pieces) {
    const d = PIECE_TIME[p.kind] * speed;
    start.push(t);
    dur.push(d);
    t += d * (p.kind === 'glyph' ? 0.9 : 1);
  }
  return { start, dur, total: t };
}

/** How long writing a block takes, in seconds (0 when it is too long to animate). */
export function writingDuration(block: BlockResult, speed = 1): number {
  return block.pieces.length > MAX_ANIMATED ? 0 : writingSchedule(block, speed).total;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Bounding box of absolute path data. */
export function pieceBox(d: string): Box | null {
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 2) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = +nums[i];
    const y = +nums[i + 1];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Where the pen sits after drawing a piece: its right edge, a little above its foot. */
export function pieceAnchor(d: string): [number, number] | null {
  const b = pieceBox(d);
  return b ? [b.x + b.w, b.y + b.h * 0.7] : null;
}

/** A laid-out text block drawn in gold leaf / ink, optionally written out stroke by stroke. */
export function InkText({ block, look, color, id, x = 0, y = 0, animate = false, delay = 0, speed = 1 }: Props) {
  const defs = useMemo(() => inkDefs(id, look, color, block.lineStep, block.firstBaseline), [id, look, color, block.lineStep, block.firstBaseline]);
  const ids = inkIds(id);
  const fill = `url(#${ids.fill})`;
  const filter = look === 'flat' ? undefined : `url(#${ids.filter})`;
  const transform = x || y ? `translate(${x.toFixed(1)} ${y.toFixed(1)})` : undefined;
  const animated = animate && block.pieces.length <= MAX_ANIMATED;
  const plan = useMemo(() => (animated ? { s: writingSchedule(block, speed), boxes: block.pieces.map((p) => pieceBox(p.d)) } : null), [animated, block, speed]);

  return (
    <g transform={transform}>
      <defs dangerouslySetInnerHTML={{ __html: defs }} />
      {plan && (
        <defs>
          {block.pieces.map((_, i) => {
            const b = plan.boxes[i];
            if (!b) return null;
            const pad = 6;
            return (
              <clipPath key={i} id={`${id}-k${i}`}>
                {/* the ink flows in from the left edge of the stroke */}
                <motion.rect
                  x={b.x - pad}
                  y={b.y - pad}
                  height={b.h + pad * 2}
                  initial={{ width: 0 }}
                  animate={{ width: b.w + pad * 2 }}
                  transition={{ delay: delay + plan.s.start[i], duration: plan.s.dur[i], ease: [0.45, 0.05, 0.35, 1] }}
                />
              </clipPath>
            );
          })}
        </defs>
      )}
      <g fill={fill} filter={filter}>
        {plan ? (
          block.pieces.map((p, i) => (
            <path key={i} d={p.d} fillRule={p.kind === 'ornament' ? 'evenodd' : 'nonzero'} clipPath={plan.boxes[i] ? `url(#${id}-k${i})` : undefined} />
          ))
        ) : (
          <>
            {block.ornament && <path d={block.ornament} fillRule="evenodd" />}
            <path d={block.d} />
            {block.connectors && <path d={block.connectors} />}
          </>
        )}
      </g>
    </g>
  );
}

/** The same drawing as a markup string, for exported SVG/PNG files. */
export function inkTextMarkup(block: BlockResult, look: InkLook, color: string, id: string, x = 0, y = 0): string {
  const ids = inkIds(id);
  const filter = look === 'flat' ? '' : ` filter="url(#${ids.filter})"`;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><defs>${inkDefs(id, look, color, block.lineStep, block.firstBaseline)}</defs><g fill="url(#${ids.fill})"${filter}>${
    block.ornament ? `<path fill-rule="evenodd" d="${block.ornament}"/>` : ''
  }<path d="${block.d}"/>${block.connectors ? `<path d="${block.connectors}"/>` : ''}</g></g>`;
}
