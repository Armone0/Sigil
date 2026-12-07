import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

/** The second level of navigation: a segmented control under the page header. */
export function SubTabs<T extends string>({ id, value, tabs, onChange }: { id: string; value: T; tabs: [T, string, LucideIcon][]; onChange: (v: T) => void }) {
  return (
    <div className="mx-auto flex w-full max-w-xl border border-gold/20 bg-ink/60 backdrop-blur-sm" role="tablist">
      {tabs.map(([v, label, Icon]) => (
        <button
          key={v}
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={`relative flex flex-1 items-center justify-center gap-1.5 py-3 font-display text-[0.58rem] tracking-[0.12em] uppercase transition-colors sm:gap-2 sm:text-[0.65rem] sm:tracking-[0.25em] ${value === v ? 'text-gold' : 'text-mute hover:text-ivory'}`}
        >
          {value === v && <motion.span layoutId={`${id}-subtab`} className="absolute inset-0 bg-gold/10" />}
          <Icon size={14} className="relative" /> <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
}
