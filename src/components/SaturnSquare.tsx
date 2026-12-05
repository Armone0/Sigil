import { motion } from 'framer-motion';
import type { Kamea } from '../types/sigil';

interface Props {
  kamea: Kamea;
  /** The full numerical sequence; its cells are highlighted. */
  sequence?: number[];
  /** Highlight only up to this step (construction / animation). */
  activeStep?: number;
  /** Show the step order inside each visited cell. */
  showOrder?: boolean;
  className?: string;
  animateIn?: boolean;
}

/**
 * Renders any planetary kamea (named after the default Saturn square).
 * Visited cells glow gold; the active step pulses.
 */
export function SaturnSquare({ kamea, sequence = [], activeStep, showOrder = true, className = '', animateIn = true }: Props) {
  const n = kamea.order;
  const limit = activeStep === undefined ? sequence.length : activeStep + 1;
  const shown = sequence.slice(0, limit);
  const orderOf = new Map<number, number[]>();
  shown.forEach((v, i) => orderOf.set(v, [...(orderOf.get(v) ?? []), i + 1]));
  const current = activeStep !== undefined ? sequence[activeStep] : undefined;
  const fontSize = n <= 3 ? 'text-2xl sm:text-3xl' : n <= 5 ? 'text-base sm:text-xl' : n <= 7 ? 'text-xs sm:text-base' : 'text-[0.6rem] sm:text-sm';

  return (
    <div className={`relative aspect-square w-full ${className}`}>
      <div
        className="grid h-full w-full border border-gold/40"
        style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)` }}
      >
        {kamea.grid.flatMap((row, r) =>
          row.map((value, c) => {
            const hits = orderOf.get(value);
            const isCurrent = current === value;
            return (
              <motion.div
                key={`${r}-${c}`}
                initial={animateIn ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ delay: animateIn ? (r * n + c) * (0.25 / n) : 0, duration: 0.5 }}
                className={`relative flex items-center justify-center border-gold/15 font-display transition-colors duration-500 ${
                  c < n - 1 ? 'border-r' : ''
                } ${r < n - 1 ? 'border-b' : ''} ${fontSize} ${
                  isCurrent ? 'bg-gold/25 text-ivory' : hits ? 'bg-gold/[0.08] text-gold' : 'text-mute/70'
                }`}
              >
                {isCurrent && (
                  <motion.span
                    layoutId={`pulse-${kamea.id}`}
                    className="absolute inset-0 border border-gold shadow-[0_0_24px_rgba(198,164,92,0.6)]"
                  />
                )}
                <span className="relative">{value}</span>
                {showOrder && hits && n <= 6 && (
                  <span className="absolute right-1 top-0.5 font-serif text-[0.6rem] italic tracking-normal text-gold/80 sm:text-xs">
                    {hits.join('·')}
                  </span>
                )}
              </motion.div>
            );
          }),
        )}
      </div>
    </div>
  );
}
