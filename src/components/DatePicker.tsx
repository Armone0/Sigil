import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const DAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'];

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
function parse(v: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}

/** Closes on outside tap and Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function Shell({ id, label, display, placeholder, icon, open, onToggle, children, boxRef }: { id: string; label?: string; display: string; placeholder: string; icon: ReactNode; open: boolean; onToggle: () => void; children: ReactNode; boxRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div className="relative min-w-0" ref={boxRef}>
      {label && (
        <label htmlFor={id} className="label mb-1.5 block">
          {label}
        </label>
      )}
      <button id={id} type="button" className={`field flex items-center justify-between gap-2 text-left ${open ? 'border-gold/60' : ''}`} onClick={onToggle} aria-haspopup="dialog" aria-expanded={open}>
        <span className={`truncate ${display ? '' : 'text-mute/60'}`}>{display || placeholder}</span>
        <span className="shrink-0 text-gold/70">{icon}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute left-0 top-full z-40 mt-2 border border-gold/30 bg-[#0d0c0a]/95 p-3 shadow-[0_16px_50px_rgba(0,0,0,0.7)] backdrop-blur-md"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface DateProps {
  id: string;
  label?: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
}

/** A themed date picker: days → months → years, Monday first, Turkish names. */
export function DatePicker({ id, label, value, onChange, min, max, placeholder = 'Tarih seç' }: DateProps) {
  const { open, setOpen, ref } = usePopover();
  const sel = parse(value);
  const now = new Date();
  const [view, setView] = useState<'days' | 'months' | 'years'>('days');
  const [cursor, setCursor] = useState(() => ({ y: sel?.y ?? now.getFullYear(), m: sel?.m ?? now.getMonth() }));

  useEffect(() => {
    if (!open) return;
    const s = parse(value);
    setCursor({ y: s?.y ?? now.getFullYear(), m: s?.m ?? now.getMonth() });
    setView('days');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const allowed = (v: string) => (!min || v >= min) && (!max || v <= max);
  const display = sel ? `${sel.d} ${MONTHS[sel.m]} ${sel.y}` : '';
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate());

  const move = (delta: number) => {
    if (view === 'days') {
      const m = cursor.m + delta;
      setCursor({ y: cursor.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
    } else if (view === 'months') setCursor({ ...cursor, y: cursor.y + delta });
    else setCursor({ ...cursor, y: cursor.y + delta * 12 });
  };

  const first = new Date(cursor.y, cursor.m, 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const inMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: { y: number; m: number; d: number; out: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(cursor.y, cursor.m, i - lead + 1);
    cells.push({ y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate(), out: dt.getMonth() !== cursor.m });
  }
  const rows = Math.ceil((lead + inMonth) / 7);
  const yearStart = cursor.y - (((cursor.y % 12) + 12) % 12);

  const cellBase = 'flex items-center justify-center font-serif transition-colors';
  const title = view === 'days' ? `${MONTHS[cursor.m]} ${cursor.y}` : view === 'months' ? `${cursor.y}` : `${yearStart} – ${yearStart + 11}`;

  return (
    <Shell id={id} label={label} display={display} placeholder={placeholder} icon={<CalendarDays size={16} />} open={open} onToggle={() => setOpen(!open)} boxRef={ref}>
      <div className="w-[17.5rem] max-w-[calc(100vw-3rem)]">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" className="p-1.5 text-mute hover:text-gold" onClick={() => move(-1)} aria-label="Önceki">
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="font-display text-[0.7rem] tracking-[0.22em] text-gold uppercase hover:text-ivory"
            onClick={() => setView(view === 'days' ? 'months' : view === 'months' ? 'years' : 'days')}
            title="Ay ve yıl seç"
          >
            {title}
          </button>
          <button type="button" className="p-1.5 text-mute hover:text-gold" onClick={() => move(1)} aria-label="Sonraki">
            <ChevronRight size={16} />
          </button>
        </div>

        {view === 'days' && (
          <>
            <div className="grid grid-cols-7 border-b border-gold/15 pb-1">
              {DAYS.map((d) => (
                <span key={d} className="text-center font-display text-[0.55rem] tracking-[0.15em] text-mute uppercase">
                  {d}
                </span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-0.5">
              {cells.slice(0, rows * 7).map((c) => {
                const v = iso(c.y, c.m, c.d);
                const on = v === value;
                const ok = allowed(v);
                return (
                  <button
                    key={v}
                    type="button"
                    disabled={!ok}
                    onClick={() => {
                      onChange(v);
                      setOpen(false);
                    }}
                    className={`${cellBase} h-9 text-base ${
                      on ? 'bg-gold font-semibold text-ink' : c.out ? 'text-mute/40 hover:text-mute' : 'text-ivory/90 hover:bg-gold/15'
                    } ${v === todayIso && !on ? 'ring-1 ring-gold/50 ring-inset' : ''} disabled:cursor-not-allowed disabled:opacity-25`}
                  >
                    {c.d}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {view === 'months' && (
          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map((name, m) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setCursor({ ...cursor, m });
                  setView('days');
                }}
                className={`${cellBase} h-11 text-sm ${sel && sel.y === cursor.y && sel.m === m ? 'bg-gold text-ink' : 'text-ivory/90 hover:bg-gold/15'}`}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {view === 'years' && (
          <div className="grid grid-cols-3 gap-1">
            {Array.from({ length: 12 }, (_, i) => yearStart + i).map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => {
                  setCursor({ ...cursor, y });
                  setView('months');
                }}
                className={`${cellBase} h-11 text-base ${sel?.y === y ? 'bg-gold text-ink' : y === now.getFullYear() ? 'text-gold ring-1 ring-gold/40 ring-inset' : 'text-ivory/90 hover:bg-gold/15'}`}
              >
                {y}
              </button>
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center justify-between border-t border-gold/15 pt-2">
          <button
            type="button"
            className="label hover:text-[#d9907a]"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
          >
            Temizle
          </button>
          <button
            type="button"
            className="label text-gold/80 hover:text-gold disabled:opacity-30"
            disabled={!allowed(todayIso)}
            onClick={() => {
              onChange(todayIso);
              setOpen(false);
            }}
          >
            Bugün
          </button>
        </div>
      </div>
    </Shell>
  );
}

interface TimeProps {
  id: string;
  label?: string;
  value: string; // HH:MM or ''
  onChange: (v: string) => void;
  placeholder?: string;
}

/** Two scrolling columns, hours and minutes. */
export function TimePicker({ id, label, value, onChange, placeholder = 'Saat seç' }: TimeProps) {
  const { open, setOpen, ref } = usePopover();
  const [h, m] = /^\d{2}:\d{2}$/.test(value) ? value.split(':').map(Number) : [NaN, NaN];
  const hRef = useRef<HTMLDivElement>(null);
  const mRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    for (const col of [hRef.current, mRef.current]) {
      const on = col?.querySelector<HTMLElement>('[data-on="true"]');
      if (col && on) col.scrollTop = on.offsetTop - col.clientHeight / 2 + on.clientHeight / 2;
    }
  }, [open]);

  const set = (nh: number, nm: number) => onChange(`${pad(nh)}:${pad(nm)}`);
  const col = (n: number, cur: number, pick: (v: number) => void, colRef: React.RefObject<HTMLDivElement | null>, aria: string) => (
    <div ref={colRef} className="h-56 w-16 overflow-y-auto overscroll-contain [scrollbar-width:thin]" aria-label={aria}>
      {Array.from({ length: n }, (_, v) => (
        <button
          key={v}
          type="button"
          data-on={v === cur}
          onClick={() => pick(v)}
          className={`flex h-9 w-full items-center justify-center font-serif text-base transition-colors ${v === cur ? 'bg-gold font-semibold text-ink' : 'text-ivory/85 hover:bg-gold/15'}`}
        >
          {pad(v)}
        </button>
      ))}
    </div>
  );

  return (
    <Shell id={id} label={label} display={Number.isNaN(h) ? '' : value} placeholder={placeholder} icon={<Clock size={16} />} open={open} onToggle={() => setOpen(!open)} boxRef={ref}>
      <div className="flex items-stretch gap-2">
        {col(24, h, (v) => set(v, Number.isNaN(m) ? 0 : m), hRef, 'Saat')}
        <span className="self-center font-display text-gold">:</span>
        {col(60, m, (v) => set(Number.isNaN(h) ? 12 : h, v), mRef, 'Dakika')}
      </div>
      <button type="button" className="label mt-2 w-full border-t border-gold/15 pt-2 text-center text-gold/80 hover:text-gold" onClick={() => setOpen(false)}>
        Tamam
      </button>
    </Shell>
  );
}

/** A themed single-choice list (replaces the browser's grey <select>). */
export function ListPicker<T extends string>({ id, label, value, options, onChange, icon }: { id: string; label?: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; icon?: ReactNode }) {
  const { open, setOpen, ref } = usePopover();
  const current = options.find((o) => o.value === value);
  return (
    <Shell id={id} label={label} display={current?.label ?? ''} placeholder="Seç" icon={icon ?? <ChevronRight size={16} className={`transition-transform ${open ? 'rotate-90' : ''}`} />} open={open} onToggle={() => setOpen(!open)} boxRef={ref}>
      <div className="max-h-64 w-56 max-w-[calc(100vw-3rem)] overflow-y-auto overscroll-contain [scrollbar-width:thin]" role="listbox">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="option"
            aria-selected={o.value === value}
            onClick={() => {
              onChange(o.value);
              setOpen(false);
            }}
            className={`flex w-full items-center px-3 py-2 text-left font-serif text-base transition-colors ${o.value === value ? 'bg-gold font-semibold text-ink' : 'text-ivory/90 hover:bg-gold/15'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Shell>
  );
}
