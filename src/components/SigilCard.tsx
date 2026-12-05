import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { useMemo } from 'react';
import { generateSigil } from '../engine/sigilGenerator';
import { KAMEAS } from '../engine/magicSquare';
import type { GrimoireEntry } from '../types/sigil';
import { SigilRenderer } from './SigilRenderer';

interface Props {
  entry: GrimoireEntry;
  onOpen: () => void;
  index: number;
}

export function SigilCard({ entry, onOpen, index }: Props) {
  const result = useMemo(() => generateSigil(entry.name, entry.settings), [entry.name, entry.settings]);
  const kamea = KAMEAS[entry.settings.planet];
  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: Math.min(index * 0.04, 0.4), duration: 0.45 }}
      onClick={onOpen}
      className="panel group flex flex-col text-left transition-all duration-500 hover:border-gold/60 hover:shadow-[0_0_40px_-16px_rgba(198,164,92,0.6)]"
    >
      <div className="relative aspect-square w-full border-b border-gold/10 p-3">
        {result ? (
          <SigilRenderer result={result} style={{ ...entry.style, showNumbers: false }} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center text-mute">—</div>
        )}
        {entry.favorite && <Star className="absolute right-3 top-3 fill-gold text-gold" size={14} />}
        <span className="absolute left-3 top-2 text-lg text-gold/70">{kamea.glyph}</span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="truncate font-display text-xs tracking-[0.2em] text-ivory uppercase">{entry.title}</h3>
        <p className="truncate font-serif text-sm italic text-mute">{entry.name}</p>
        <p className="mt-auto truncate font-display text-[0.6rem] tracking-[0.15em] text-gold/80">{entry.sequence.join(' · ')}</p>
        <p className="font-serif text-xs text-mute">{new Date(entry.createdAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
      </div>
    </motion.button>
  );
}
