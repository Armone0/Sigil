import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { NameInput } from '../components/NameInput';
import { PlanetHours } from '../components/PlanetHours';
import { PlanetPicker } from '../components/PlanetPicker';
import { KAMEAS } from '../engine/magicSquare';
import { MAPPING_LIST, REDUCTIONS, validateName } from '../engine/numerology';
import { METHOD_LIST, defaultSettings } from '../engine/sigilGenerator';
import type { LineStyle, ReductionId, SigilSettings } from '../types/sigil';

interface Props {
  initialName: string;
  initialSettings: SigilSettings | null;
  onForge: (name: string, settings: SigilSettings) => void;
}

export function Generator({ initialName, initialSettings, onForge }: Props) {
  const [name, setName] = useState(initialName);
  const [settings, setSettings] = useState<SigilSettings>(initialSettings ?? defaultSettings('saturn'));
  const [error, setError] = useState<string | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const kamea = KAMEAS[settings.planet];

  const submit = () => {
    const check = validateName(name);
    if (!check.ok) {
      setError(check.reason);
      return;
    }
    setError(null);
    setLeaving(true);
    setTimeout(() => onForge(name, { ...settings, variant: 0 }), 450);
  };

  return (
    <motion.div
      className="mx-auto flex max-w-3xl flex-col items-center px-5 pb-24 pt-10 sm:pt-16"
      animate={leaving ? { opacity: 0, scale: 0.97, filter: 'blur(4px)' } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.45 }}
    >
      <p className="label">Birinci Bölüm</p>
      <h1 className="gold-text mt-3 font-display text-4xl tracking-[0.25em] sm:text-5xl">İSİM</h1>
      <div className="divider mt-6 w-40" />

      <div className="mt-12 w-full max-w-xl">
        <NameInput
          value={name}
          onChange={(v) => {
            setName(v);
            if (error) setError(null);
          }}
          onSubmit={submit}
          error={error}
        />
      </div>

      <div className="mt-12 w-full">
        <p className="label mb-3 text-center">Gezegen karesini seç</p>
        <PlanetPicker value={settings.planet} onChange={(p) => setSettings({ ...defaultSettings(p), method: settings.method, lineStyle: settings.lineStyle })} />
        <p className="mt-3 text-center font-serif text-base italic text-mute">
          {kamea.glyph} {kamea.name} · {kamea.metal} · {kamea.day} — {kamea.lore}
        </p>
        <PlanetHours planet={settings.planet} onPick={(p) => setSettings({ ...defaultSettings(p), method: settings.method, lineStyle: settings.lineStyle })} />
      </div>

      <button onClick={() => setAdvanced((a) => !a)} className="label mt-8 flex items-center gap-2 transition-colors hover:text-gold">
        Gizli ayarlar <ChevronDown size={14} className={`transition-transform ${advanced ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {advanced && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="w-full overflow-hidden"
          >
            <div className="panel mt-4 grid gap-6 p-5 sm:grid-cols-2">
              <OptionGroup
                label="Yapım yöntemi"
                value={settings.method}
                options={METHOD_LIST.map((m) => ({ value: m.id, label: m.label, hint: m.description }))}
                onChange={(method) => setSettings({ ...settings, method })}
              />
              <OptionGroup
                label="Çizgi stili"
                value={settings.lineStyle}
                options={(['straight', 'curved', 'arc'] as LineStyle[]).map((s) => ({ value: s, label: LINE_LABELS[s] }))}
                onChange={(lineStyle) => setSettings({ ...settings, lineStyle })}
              />
              <OptionGroup
                label="Numeroloji"
                value={settings.mapping}
                options={MAPPING_LIST.map((m) => ({ value: m.id, label: m.label, hint: m.description }))}
                onChange={(mapping) => setSettings({ ...settings, mapping })}
              />
              <OptionGroup
                label="Kareye indirgeme"
                value={settings.reduction}
                options={(Object.keys(REDUCTIONS) as ReductionId[]).map((r) => ({ value: r, label: REDUCTIONS[r].label, hint: REDUCTIONS[r].description }))}
                onChange={(reduction) => setSettings({ ...settings, reduction })}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button onClick={submit} className="btn btn-primary mt-12 px-10 py-4 text-[0.75rem]" whileTap={{ scale: 0.98 }}>
        Mührü açığa çıkar
      </motion.button>
    </motion.div>
  );
}

export const LINE_LABELS: Record<LineStyle, string> = { straight: 'Düz', curved: 'Kavisli', arc: 'Yay' };

export function OptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  const hint = options.find((o) => o.value === value)?.hint;
  return (
    <div>
      <p className="label mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.value} type="button" className="chip" data-active={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 font-serif text-sm italic leading-snug text-mute">{hint}</p>}
    </div>
  );
}
