import { KAMEA_LIST, magicConstant } from '../engine/magicSquare';
import type { PlanetId } from '../types/sigil';

interface Props {
  value: PlanetId;
  onChange: (p: PlanetId) => void;
}

export function PlanetPicker({ value, onChange }: Props) {
  return (
    <div className="scrollbar-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-2 sm:grid sm:grid-cols-7 sm:overflow-visible">
      {KAMEA_LIST.map((k) => {
        const active = k.id === value;
        return (
          <button
            key={k.id}
            type="button"
            onClick={() => onChange(k.id)}
            className={`group relative flex min-w-[5.4rem] flex-col items-center gap-1 border px-2 py-3 transition-all duration-300 ${
              active ? 'border-gold bg-gold/10' : 'border-gold/15 hover:border-gold/50'
            }`}
            aria-pressed={active}
            title={k.lore}
          >
            <span className={`text-2xl leading-none ${active ? 'text-gold' : 'text-mute group-hover:text-ivory'}`}>{k.glyph}</span>
            <span className={`font-display text-[0.6rem] tracking-[0.2em] uppercase ${active ? 'text-ivory' : 'text-mute'}`}>{k.name}</span>
            <span className="font-serif text-xs italic text-mute">
              {k.order}×{k.order} · {magicConstant(k.order)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
