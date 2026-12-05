import { motion } from 'framer-motion';
import { useMemo } from 'react';
import { MAX_NAME_LETTERS, normalizeName } from '../engine/numerology';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  error: string | null;
}

export function NameInput({ value, onChange, onSubmit, error }: Props) {
  const normalized = useMemo(() => normalizeName(value), [value]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="w-full"
    >
      <label htmlFor="sigil-name" className="label mb-3 block text-center">
        İsmi yaz
      </label>
      <div className="relative">
        <input
          id="sigil-name"
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={64}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Hecate"
          className="w-full border-0 border-b border-gold/40 bg-transparent px-2 pb-3 text-center font-display text-3xl tracking-[0.18em] text-ivory uppercase placeholder:text-mute/30 focus:border-gold focus:outline-none sm:text-5xl"
          aria-invalid={!!error}
          aria-describedby="sigil-name-help"
        />
        <motion.div
          className="absolute -bottom-px left-1/2 h-px -translate-x-1/2 bg-gold shadow-[0_0_12px_#C6A45C]"
          animate={{ width: value ? '100%' : '0%' }}
          transition={{ duration: 0.6 }}
        />
      </div>
      <div id="sigil-name-help" className="mt-3 min-h-6 text-center font-serif text-base italic">
        {error ? (
          <span className="text-[#c9846b]">{error}</span>
        ) : normalized ? (
          <span className="text-mute">
            okunuşu <span className="not-italic tracking-[0.2em] text-gold">{normalized}</span>
            {normalized.length > MAX_NAME_LETTERS && ' — çok uzun'}
          </span>
        ) : (
          <span className="text-mute/60">Yalnızca harfler — Türkçe karakterler otomatik çevrilir.</span>
        )}
      </div>
    </form>
  );
}
