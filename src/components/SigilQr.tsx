import QRCode from 'qrcode';
import { forwardRef, useMemo } from 'react';
import type { SigilResult } from '../types/sigil';
import { WaxSeal } from './WaxSeal';

const QUIET = 4; // quiet zone in modules (QR spec)
const INK = '#1d130a';
const PAPER = '#efe3c4';
const RING = '#5E1B0E';

interface Built {
  n: number;
  get: (r: number, c: number) => boolean;
  /** Size of the cleared centre, in modules (0 = no seal). */
  logo: number;
}

/** Smallest code that fits; the seal sits in the middle when error correction can cover it. */
function build(text: string): Built | null {
  const tries: ['Q' | 'M' | 'L', number][] = [
    ['Q', 0.22],
    ['M', 0.17],
    ['L', 0],
  ];
  for (const [level, share] of tries) {
    try {
      const q = QRCode.create(text, { errorCorrectionLevel: level });
      const n = q.modules.size;
      let logo = share ? Math.round(n * share) : 0;
      if (logo && logo % 2 !== n % 2) logo += 1;
      return { n, get: (r: number, c: number) => !!q.modules.get(r, c), logo };
    } catch {
      /* too long at this level */
    }
  }
  return null;
}

interface Props {
  text: string;
  seal: SigilResult | null;
  id: string;
  className?: string;
}

/**
 * A QR code dressed as the app: iron-gall ink dots on parchment, the three
 * position markers drawn as seal rings, the letter's wax seal in the centre.
 * Still a normal QR — any phone camera reads it.
 */
export const SigilQr = forwardRef<SVGSVGElement, Props>(function SigilQr({ text, seal, id, className }, ref) {
  const qr = useMemo(() => build(text), [text]);
  if (!qr) return null;
  const { n, get, logo } = qr;
  const S = n + QUIET * 2;
  const finders: [number, number][] = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ];
  const inFinder = (r: number, col: number) => finders.some(([fr, fc]) => r >= fr - 1 && r <= fr + 7 && col >= fc - 1 && col <= fc + 7);
  const lo = (n - logo) / 2 - 1;
  const hi = (n + logo) / 2;
  const inLogo = (r: number, col: number) => logo > 0 && r >= lo && r <= hi && col >= lo && col <= hi;

  const dots: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (!get(r, col) || inFinder(r, col) || inLogo(r, col)) continue;
      const x = col + QUIET + 0.5;
      const y = r + QUIET + 0.5;
      // a tiny circle as a path keeps the SVG light
      dots.push(`M${x - 0.44} ${y}a0.44 0.44 0 1 0 0.88 0a0.44 0.44 0 1 0 -0.88 0`);
    }
  }

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${S} ${S}`} className={className} role="img" aria-label="Mektubun QR kodu">
      <rect width={S} height={S} rx={1.2} fill={PAPER} />
      <rect x={0.7} y={0.7} width={S - 1.4} height={S - 1.4} rx={0.8} fill="none" stroke={RING} strokeOpacity={0.55} strokeWidth={0.14} />
      <rect x={1.05} y={1.05} width={S - 2.1} height={S - 2.1} rx={0.6} fill="none" stroke={RING} strokeOpacity={0.3} strokeWidth={0.07} />
      {[
        [S / 2, 0.7],
        [S / 2, S - 0.7],
        [0.7, S / 2],
        [S - 0.7, S / 2],
      ].map(([x, y], i) => (
        <rect key={i} x={x - 0.32} y={y - 0.32} width={0.64} height={0.64} fill={PAPER} stroke={RING} strokeOpacity={0.6} strokeWidth={0.1} transform={`rotate(45 ${x} ${y})`} />
      ))}

      <path d={dots.join('')} fill={INK} />

      {finders.map(([fr, fc], i) => {
        const cx = fc + QUIET + 3.5;
        const cy = fr + QUIET + 3.5;
        return (
          <g key={i}>
            <rect x={cx - 3} y={cy - 3} width={6} height={6} rx={1.6} fill="none" stroke={INK} strokeWidth={1} />
            <rect x={cx - 1.5} y={cy - 1.5} width={3} height={3} rx={0.9} fill={RING} />
          </g>
        );
      })}

      {logo > 0 && seal && (
        <WaxSeal seal={seal} cx={S / 2} cy={S / 2} r={(logo / 2) * 0.92} id={`${id}-qrwax`} />
      )}
    </svg>
  );
});

/** Rough check used by the UI before drawing. */
export function qrFits(text: string): boolean {
  return build(text) !== null;
}
