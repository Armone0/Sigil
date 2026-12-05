import { motion } from 'framer-motion';

const GLYPHS = ['♄', '♃', '♂', '☉', '♀', '☿', '☽', '△', '▽', '✶', '☿', '△'].map((g) => g + '\uFE0E');

/** Fixed background: radial light, faint geometric diagrams, alchemical glyphs, grain. */
export function Atmosphere() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 50% 38%, rgba(198,164,92,0.10), transparent 70%), radial-gradient(ellipse 120% 80% at 50% 120%, #11100E, transparent 60%)',
        }}
      />
      <motion.svg
        viewBox="0 0 1000 1000"
        className="absolute left-1/2 top-[38%] h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]"
        animate={{ rotate: 360 }}
        transition={{ duration: 480, repeat: Infinity, ease: 'linear' }}
      >
        <g fill="none" stroke="#C6A45C">
          <circle cx="500" cy="500" r="480" strokeWidth="1" />
          <circle cx="500" cy="500" r="460" strokeWidth="0.5" />
          <circle cx="500" cy="500" r="330" strokeWidth="0.8" />
          <circle cx="500" cy="500" r="200" strokeWidth="0.5" strokeDasharray="2 6" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <line
                key={i}
                x1={500 + 330 * Math.cos(a)}
                y1={500 + 330 * Math.sin(a)}
                x2={500 + 460 * Math.cos(a)}
                y2={500 + 460 * Math.sin(a)}
                strokeWidth="0.6"
              />
            );
          })}
          <path d="M500 170 L785.8 665 L214.2 665 Z" strokeWidth="0.6" />
          <path d="M500 830 L214.2 335 L785.8 335 Z" strokeWidth="0.6" />
        </g>
        <g fill="#C6A45C" fontSize="26" textAnchor="middle" fontFamily="serif">
          {GLYPHS.map((gl, i) => {
            const a = (i / GLYPHS.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <text key={i} x={500 + 395 * Math.cos(a)} y={500 + 395 * Math.sin(a) + 9}>
                {gl}
              </text>
            );
          })}
        </g>
      </motion.svg>
      <div className="absolute inset-3 border border-gold/10 sm:inset-5" />
      <div
        className="absolute inset-0 opacity-[0.16] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.6 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
        }}
      />
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 220px 60px #000' }} />
    </div>
  );
}
