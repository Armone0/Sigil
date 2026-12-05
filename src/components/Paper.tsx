import type { LetterPaper } from '../engine/letterCodec';

// ─────────────────────────────────────────────────────────────
//  Paper surfaces shared by letters and cards:
//  black leather (gold leaf) and burnt parchment (iron-gall ink).
// ─────────────────────────────────────────────────────────────

export const PAPERS = {
  leather: { accent: '#C6A45C', body: '#DCC48E', muted: '#8C826F', line: '#C6A45C', look: 'gold' as const },
  parchment: { accent: '#5E1B0E', body: '#2A1A0C', muted: '#6E5A3C', line: '#6E4A25', look: 'ink' as const },
};

export const PAPER_LABELS: Record<LetterPaper, string> = { leather: 'Siyah deri', parchment: 'Yanık parşömen' };

/** Defs + background for a W×H sheet. Ids are prefixed with pid; the wax gradient/filter are `${pid}-wax(edge)`. */
export function PaperSurface({ paper, pid, W, H }: { paper: LetterPaper; pid: string; W: number; H: number }) {
  const parchment = paper === 'parchment';
  return (
    <>
      <defs>
        {parchment ? (
          <>
            <radialGradient id={`${pid}-bg`} cx="50%" cy="42%" r="75%">
              <stop offset="0" stopColor="#f3e6c6" />
              <stop offset="0.7" stopColor="#e2cc9c" />
              <stop offset="1" stopColor="#c9a76b" />
            </radialGradient>
            <filter id={`${pid}-edge`} x="-3%" y="-3%" width="106%" height="106%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" seed="9" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="26" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id={`${pid}-burn`} x="-3%" y="-3%" width="106%" height="106%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" seed="9" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="26" xChannelSelector="R" yChannelSelector="G" result="d" />
              <feGaussianBlur in="d" stdDeviation="10" />
            </filter>
            <filter id={`${pid}-tex`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" seed="5" result="fine" />
              <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="12" result="stain" />
              <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.08  0 0 0 0.22 -0.02" result="fineC" />
              <feColorMatrix in="stain" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.28  0 0 0 0 0.1  0 0 0 0.55 -0.2" result="stainC" />
              <feMerge>
                <feMergeNode in="stainC" />
                <feMergeNode in="fineC" />
              </feMerge>
            </filter>
            <radialGradient id={`${pid}-wax`} cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#c8382c" />
              <stop offset="0.6" stopColor="#8e1d15" />
              <stop offset="1" stopColor="#5a0e09" />
            </radialGradient>
            <filter id={`${pid}-waxedge`} x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d" />
              <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#3a1a08" floodOpacity="0.45" />
            </filter>
          </>
        ) : (
          <>
            <radialGradient id={`${pid}-bg`} cx="50%" cy="35%" r="80%">
              <stop offset="0" stopColor="#1d1813" />
              <stop offset="1" stopColor="#0b0907" />
            </radialGradient>
            <filter id={`${pid}-tex`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="21" result="g" />
              <feDiffuseLighting in="g" surfaceScale="1.4" lightingColor="#3a2e22" result="lit">
                <feDistantLight azimuth="235" elevation="55" />
              </feDiffuseLighting>
              <feColorMatrix in="lit" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 0.16" />
            </filter>
            <radialGradient id={`${pid}-vig`} cx="50%" cy="45%" r="75%">
              <stop offset="0.55" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.55" />
            </radialGradient>
          </>
        )}
      </defs>

      {/* ── Paper ── */}
      {parchment ? (
        <g>
          <rect x={18} y={18} width={W - 36} height={H - 36} fill={`url(#${pid}-bg)`} filter={`url(#${pid}-edge)`} />
          <rect x={18} y={18} width={W - 36} height={H - 36} filter={`url(#${pid}-tex)`} />
          <rect x={30} y={30} width={W - 60} height={H - 60} fill="none" stroke="#3b200b" strokeWidth={34} opacity={0.55} filter={`url(#${pid}-burn)`} />
        </g>
      ) : (
        <g>
          <rect width={W} height={H} fill={`url(#${pid}-bg)`} />
          <rect width={W} height={H} filter={`url(#${pid}-tex)`} />
          <rect width={W} height={H} fill={`url(#${pid}-vig)`} />
        </g>
      )}

    </>
  );
}
