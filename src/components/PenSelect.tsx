import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PEN_LABELS, type PenKind } from '../engine/calligraphy';

/** Compact pen chooser styled like the rest of the app (no white native menu). */
export function PenSelect({ value, onChange }: { value: PenKind; onChange: (p: PenKind) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" className="chip flex items-center gap-1.5" data-active="true" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="text-mute">Kalem:</span> {PEN_LABELS[value]}
        <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-full z-30 mt-1 min-w-full border border-gold/40 bg-coal/95 py-1 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)] backdrop-blur"
          >
            {(Object.keys(PEN_LABELS) as PenKind[]).map((k) => (
              <li key={k}>
                <button
                  type="button"
                  role="option"
                  aria-selected={k === value}
                  onClick={() => {
                    onChange(k);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 whitespace-nowrap px-3 py-2 text-left font-display text-[0.62rem] tracking-[0.2em] uppercase transition-colors ${
                    k === value ? 'text-gold' : 'text-ivory/80 hover:bg-gold/10 hover:text-gold'
                  }`}
                >
                  {PEN_LABELS[k]}
                  {k === value && <Check size={12} />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
