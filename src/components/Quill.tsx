import { motion } from 'framer-motion';
import { useMemo } from 'react';

export interface QuillStop {
  t: number; // seconds from mount
  x: number;
  y: number;
}

/** A feather quill, nib at the origin, leaning up and to the right. */
function QuillShape({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-vane`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#d9cba8" />
          <stop offset="0.5" stopColor="#f6efdc" />
          <stop offset="1" stopColor="#e8dcc0" />
        </linearGradient>
        <linearGradient id={`${id}-nib`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1c1712" />
          <stop offset="1" stopColor="#8f7a4f" />
        </linearGradient>
      </defs>
      <g filter="drop-shadow(-6px 10px 8px rgba(0,0,0,0.45))">
        {/* vane */}
        <path
          d="M14 -22 C 34 -70, 70 -120, 118 -168 C 132 -182, 150 -196, 168 -204 C 160 -184, 150 -160, 132 -134 C 112 -106, 84 -76, 60 -56 C 82 -88, 112 -128, 140 -160 C 104 -132, 66 -96, 40 -60 C 30 -46, 22 -34, 14 -22 Z"
          fill={`url(#${id}-vane)`}
          opacity={0.96}
        />
        {/* barbs */}
        <g stroke="#b9a77f" strokeWidth={0.8} opacity={0.6} fill="none">
          {Array.from({ length: 9 }, (_, i) => {
            const t = 0.25 + i * 0.08;
            const x = 14 + (168 - 14) * t;
            const y = -22 + (-204 + 22) * t;
            return <path key={i} d={`M${x} ${y} q ${-18 + i} ${6} ${-28 + i * 1.5} ${18 - i}`} />;
          })}
        </g>
        {/* rachis */}
        <path d="M2 -4 C 40 -60, 100 -140, 172 -208" stroke="#8c7a55" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        {/* nib */}
        <path d="M0 0 L 6 -16 L 16 -24 L 18 -12 Z" fill={`url(#${id}-nib)`} />
        <path d="M0 0 L 11 -18" stroke="#C6A45C" strokeWidth={0.8} />
      </g>
    </g>
  );
}

/**
 * Glides a quill over the page, reaching each stop at its time,
 * then lifts away. Stops must be sorted by time.
 */
export function Quill({ stops, scale = 1, id = 'quill' }: { stops: QuillStop[]; scale?: number; id?: string }) {
  const track = useMemo(() => {
    if (stops.length < 2) return null;
    const max = 900;
    const step = Math.max(1, Math.ceil(stops.length / max));
    const s = stops.filter((_, i) => i % step === 0 || i === stops.length - 1);
    const t0 = s[0].t;
    const T = Math.max(0.1, s[s.length - 1].t - t0);
    let last = 0;
    const times = s.map((p) => {
      last = Math.max(last, Math.min(1, (p.t - t0) / T));
      return last;
    });
    return { xs: s.map((p) => p.x), ys: s.map((p) => p.y), times, t0, T };
  }, [stops]);
  if (!track) return null;
  const { xs, ys, times, t0, T } = track;
  return (
    <motion.g
      style={{ pointerEvents: 'none' }}
      initial={{ x: xs[0], y: ys[0], opacity: 0 }}
      animate={{ x: xs, y: ys, opacity: [0, 1, 1, 0] }}
      transition={{
        x: { duration: T, times, ease: 'easeInOut', delay: t0 },
        y: { duration: T, times, ease: 'easeInOut', delay: t0 },
        opacity: { duration: T + 1.2, times: [0, 0.03, (T + 0.4) / (T + 1.2), 1], delay: Math.max(0, t0 - 0.3) },
      }}
    >
      <motion.g animate={{ rotate: [-1.5, 2, -1.5] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
        <g transform={`scale(${scale})`}>
          <QuillShape id={id} />
        </g>
      </motion.g>
    </motion.g>
  );
}
