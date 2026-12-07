import { AnimatePresence, motion } from 'framer-motion';
import {
  BookmarkPlus,
  CircleDot,
  Copy,
  Download,
  Eye,
  FileCode2,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Shapes,
  Spline,
  Trash2,
  Type,
  Undo2,
  Wand2,
  Heart,
} from 'lucide-react';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { PlanetPicker } from '../components/PlanetPicker';
import { SigilRenderer } from '../components/SigilRenderer';
import { MAPPING_LIST, REDUCTIONS } from '../engine/numerology';
import { DEFAULT_STYLE, GOLD_SHADES, ORNAMENT_SHAPES, newOrnament } from '../engine/ornaments';
import { METHOD_LIST, defaultSettings } from '../engine/sigilGenerator';
import type { BorderStyle, LineStyle, MarkerStyle, Ornament, ReductionId, SigilResult, SigilSettings, SigilStyle } from '../types/sigil';
import { LINE_LABELS, OptionGroup } from './Generator';
import { useFonts } from '../hooks/useFonts';

interface Snapshot {
  settings: SigilSettings;
  style: SigilStyle;
}

interface Props {
  result: SigilResult;
  style: SigilStyle;
  entryTitle: string | null;
  onApply: (settings: SigilSettings, style: SigilStyle) => void;
  onSave: () => void;
  onPng: () => Promise<void>;
  onSvg: () => void;
  onConstruction: () => void;
  /** Show the private runic alphabet. */
}

const MARKER_LABELS: Record<MarkerStyle, string> = { classic: 'Klasik', 'circle-arrow': 'Daire & ok', minimal: 'Sade', none: 'Yok' };
const BORDER_LABELS: Record<BorderStyle, string> = { none: 'Yok', single: 'Tek', double: 'Çift', runic: 'Runik', zodiac: 'Zodyak' };

type Tab = 'lines' | 'circles' | 'shapes' | 'script' | 'display' | 'seal' | 'pair';
const PARTNER_COLORS: [string, string][] = [
  ['#cf5040', 'Kırmızı'],
  ['#d8dde6', 'Gümüş'],
  ['#6f8fd8', 'Gece mavisi'],
  ['#4fb08a', 'Zümrüt'],
  ['#a77ad6', 'Mor'],
];

const TABS: { id: Tab; label: string; Icon: typeof Spline }[] = [
  { id: 'lines', label: 'Çizgiler', Icon: Spline },
  { id: 'circles', label: 'Daireler', Icon: CircleDot },
  { id: 'shapes', label: 'Şekiller', Icon: Shapes },
  { id: 'script', label: 'Yazıt', Icon: Type },
  { id: 'display', label: 'Görünüm', Icon: Eye },
  { id: 'seal', label: 'Mühür', Icon: Wand2 },
  { id: 'pair', label: 'Çift', Icon: Heart },
];

export function Editor({ result, style, entryTitle, onApply, onSave, onPng, onSvg, onConstruction }: Props) {
  const settings = result.settings;
  const [tab, setTab] = useState<Tab>('lines');
  const { fonts } = useFonts();
  const ins = style.inscription;
  const setIns = (patch: Partial<SigilStyle['inscription']>, key: string) => setStyle({ inscription: { ...ins, ...patch } }, `ins-${key}`);
  const [hist, setHist] = useState<{ list: Snapshot[]; cursor: number }>({ list: [{ settings, style }], cursor: 0 });
  const { list: history, cursor } = hist;
  const last = useRef<{ key: string; t: number }>({ key: '', t: 0 });

  const commit = useCallback(
    (next: Snapshot, key: string) => {
      const now = Date.now();
      const coalesce = last.current.key === key && now - last.current.t < 600;
      last.current = { key, t: now };
      setHist((h) => {
        const base = h.list.slice(0, h.cursor + 1);
        if (coalesce && base.length > 1) base[base.length - 1] = next;
        else base.push(next);
        const list = base.slice(-80);
        return { list, cursor: list.length - 1 };
      });
      onApply(next.settings, next.style);
    },
    [onApply],
  );

  const setStyle = (patch: Partial<SigilStyle>, key: string) => commit({ settings, style: { ...style, ...patch } }, key);
  const setSettings = (patch: Partial<SigilSettings>, key: string) => commit({ settings: { ...settings, ...patch }, style }, key);
  const setOrn = (id: string, patch: Partial<Ornament>, key: string) =>
    setStyle({ ornaments: style.ornaments.map((o) => (o.id === id ? { ...o, ...patch } : o)) }, `${key}-${id}`);

  const jump = (to: number) => {
    const snap = history[to];
    if (!snap) return;
    setHist((h) => ({ ...h, cursor: to }));
    last.current = { key: '', t: 0 };
    onApply(snap.settings, snap.style);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">Editör</p>
          <h1 className="gold-text mt-1 font-display text-2xl tracking-[0.2em] sm:text-4xl">{result.originalName}</h1>
          {entryTitle && <p className="mt-1 font-serif text-sm italic text-mute">“{entryTitle}” sayfası düzenleniyor</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn h-10 w-10 p-0" disabled={cursor === 0} onClick={() => jump(cursor - 1)} aria-label="Geri al" title="Geri al">
            <Undo2 size={16} />
          </button>
          <button className="btn h-10 w-10 p-0" disabled={cursor >= history.length - 1} onClick={() => jump(cursor + 1)} aria-label="Yinele" title="Yinele">
            <Redo2 size={16} />
          </button>
          <button className="btn h-10 px-3 text-[0.58rem]" onClick={() => commit(resetTab(tab, settings, style), `reset-${tab}`)} title="Sadece bu sekmedeki ayarları sıfırla">
            <RotateCcw size={14} /> Sekmeyi sıfırla
          </button>
          <button
            className="btn h-10 px-3 text-[0.58rem]"
            onClick={() => commit({ settings: defaultSettings(settings.planet), style: { ...DEFAULT_STYLE, ornaments: [...DEFAULT_STYLE.ornaments] } }, 'reset-all')}
            title="Mühür ayarları ve görünüm varsayılana döner"
          >
            <RotateCcw size={14} /> Hepsini sıfırla
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Preview — sticky on desktop, top on mobile */}
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="panel panel-corners relative p-3 sm:p-5">
            <SigilRenderer result={result} style={style} className="aspect-square w-full" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button className="btn btn-primary px-2 text-[0.58rem]" onClick={onSave}>
              <BookmarkPlus size={14} /> Kaydet
            </button>
            <button className="btn px-2 text-[0.58rem]" onClick={() => void onPng()}>
              <Download size={14} /> PNG
            </button>
            <button className="btn px-2 text-[0.58rem]" onClick={onSvg}>
              <FileCode2 size={14} /> SVG
            </button>
            <button className="btn px-2 text-[0.58rem]" onClick={onConstruction}>
              <Eye size={14} /> Yapım
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="panel min-w-0">
          <div className="scrollbar-thin flex overflow-x-auto border-b border-gold/15">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`relative flex flex-1 items-center justify-center gap-1.5 px-3 py-3.5 font-display text-[0.58rem] tracking-[0.2em] uppercase transition-colors ${
                  tab === id ? 'text-gold' : 'text-mute hover:text-ivory'
                }`}
              >
                <Icon size={14} strokeWidth={1.4} /> {label}
                {tab === id && <motion.span layoutId="editor-tab" className="absolute inset-x-0 -bottom-px h-px bg-gold" />}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="space-y-6 p-5">
              {tab === 'lines' && (
                <>
                  <OptionGroup
                    label="Çizgi stili"
                    value={settings.lineStyle}
                    options={(['straight', 'curved', 'arc'] as LineStyle[]).map((v) => ({ value: v, label: LINE_LABELS[v] }))}
                    onChange={(lineStyle) => setSettings({ lineStyle }, 'lineStyle')}
                  />
                  <Slider label="Kalınlık" value={style.strokeWidth} min={1.5} max={14} step={0.5} onChange={(strokeWidth) => setStyle({ strokeWidth }, 'sw')} />
                  <div>
                    <p className="label mb-2">Altın tonu</p>
                    <div className="flex flex-wrap items-center gap-3.5 pl-1">
                      {GOLD_SHADES.map((s) => (
                        <button
                          key={s.value}
                          title={s.label}
                          aria-label={s.label}
                          onClick={() => setStyle({ color: s.value }, 'color')}
                          className={`h-8 w-8 rotate-45 border transition-transform hover:scale-110 ${style.color.toLowerCase() === s.value.toLowerCase() ? 'border-ivory' : 'border-transparent'}`}
                          style={{ background: s.value }}
                        />
                      ))}
                      <label className="ml-2 flex items-center gap-2 font-serif text-sm italic text-mute">
                        özel
                        <input type="color" value={style.color} onChange={(e) => setStyle({ color: e.target.value }, 'color')} className="h-8 w-10 cursor-pointer border border-gold/30 bg-transparent" />
                      </label>
                    </div>
                  </div>
                  <OptionGroup
                    label="Çizgi uçları"
                    value={style.lineCap}
                    options={[
                      { value: 'round' as const, label: 'Yuvarlak' },
                      { value: 'square' as const, label: 'Köşeli' },
                    ]}
                    onChange={(lineCap) => setStyle({ lineCap }, 'cap')}
                  />
                  <OptionGroup
                    label="Başlangıç / bitiş işaretleri"
                    value={style.markerStyle}
                    options={(['classic', 'circle-arrow', 'minimal', 'none'] as MarkerStyle[]).map((v) => ({ value: v, label: MARKER_LABELS[v] }))}
                    onChange={(markerStyle) => setStyle({ markerStyle }, 'marker')}
                  />
                  <div>
                    <p className="label mb-2">Kavis varyantı</p>
                    <div className="flex items-center gap-3">
                      <button className="btn h-9 w-9 p-0" disabled={settings.variant === 0} onClick={() => setSettings({ variant: settings.variant - 1 }, 'variant')} aria-label="Önceki varyant">
                        <Minus size={14} />
                      </button>
                      <span className="w-10 text-center font-display text-gold">{settings.variant}</span>
                      <button className="btn h-9 w-9 p-0" onClick={() => setSettings({ variant: settings.variant + 1 }, 'variant')} aria-label="Sonraki varyant">
                        <Plus size={14} />
                      </button>
                      <span className="font-serif text-sm italic text-mute">{settings.variant === 0 ? 'klasik biçim' : 'sabit varyasyon'}</span>
                    </div>
                  </div>
                </>
              )}

              {tab === 'circles' && (
                <>
                  <OptionGroup
                    label="Dış kenarlık"
                    value={style.borderStyle}
                    options={(['none', 'single', 'double', 'runic', 'zodiac'] as BorderStyle[]).map((v) => ({ value: v, label: BORDER_LABELS[v] }))}
                    onChange={(borderStyle) => setStyle({ borderStyle }, 'border')}
                  />
                  <Slider label="İç halkalar" value={style.ringCount} min={0} max={3} step={1} onChange={(ringCount) => setStyle({ ringCount }, 'rings')} />
                  <Slider label="Altın parıltı" value={style.glow} min={0} max={1} step={0.05} onChange={(glow) => setStyle({ glow }, 'glow')} />
                  <button className="btn w-full" onClick={() => setStyle({ ornaments: [...style.ornaments, { ...newOrnament('circle'), radius: 0.5 }] }, 'add')}>
                    <Plus size={14} /> Serbest daire ekle
                  </button>
                </>
              )}

              {tab === 'shapes' && (
                <>
                  <div>
                    <p className="label mb-2">Kutsal figür ekle</p>
                    <div className="grid grid-cols-3 gap-2">
                      {ORNAMENT_SHAPES.map((s) => (
                        <button key={s.shape} className="chip" onClick={() => setStyle({ ornaments: [...style.ornaments, newOrnament(s.shape)] }, 'add')}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {style.ornaments.length === 0 && <p className="font-serif italic text-mute">Henüz figür yok. Her figür mührün arkasına çizilir; boyutu, açısı ve saydamlığı ayarlanabilir.</p>}
                  <div className="space-y-3">
                    {style.ornaments.map((o, idx) => (
                      <div key={o.id} className="border border-gold/15 p-4">
                        <div className="flex items-center justify-between">
                          <p className="font-display text-[0.65rem] tracking-[0.25em] text-gold uppercase">
                            {idx + 1}. {ORNAMENT_SHAPES.find((s) => s.shape === o.shape)?.label}
                          </p>
                          <div className="flex gap-3 text-mute">
                            <button aria-label="Çoğalt" title="Çoğalt" className="hover:text-ivory" onClick={() => setStyle({ ornaments: [...style.ornaments, { ...o, id: newOrnament(o.shape).id, rotation: (o.rotation + 15) % 360 }] }, 'dup')}>
                              <Copy size={14} />
                            </button>
                            <button aria-label="Kaldır" title="Kaldır" className="hover:text-[#c9846b]" onClick={() => setStyle({ ornaments: style.ornaments.filter((x) => x.id !== o.id) }, 'rm')}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 grid gap-1 sm:grid-cols-2 sm:gap-x-5">
                          <Slider label="Boyut" value={o.radius} min={0.05} max={1.06} step={0.01} onChange={(radius) => setOrn(o.id, { radius }, 'r')} compact />
                          <Slider label="Dönüş" value={o.rotation} min={0} max={359} step={1} onChange={(rotation) => setOrn(o.id, { rotation }, 'rot')} compact suffix="°" />
                          <Slider label="Çizgi" value={o.strokeWidth} min={0.5} max={6} step={0.25} onChange={(strokeWidth) => setOrn(o.id, { strokeWidth }, 'sw')} compact />
                          <Slider label="Opaklık" value={o.opacity} min={0.05} max={1} step={0.05} onChange={(opacity) => setOrn(o.id, { opacity }, 'op')} compact />
                        </div>
                        <Toggle label="Kesikli" checked={o.dashed} onChange={(dashed) => setOrn(o.id, { dashed }, 'dash')} />
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tab === 'script' && (
                <>
                  <div>
                    <label htmlFor="ins-text" className="label mb-2 block">
                      Mührün etrafına yazılacak cümle
                    </label>
                    <input id="ins-text" className="field font-display tracking-[0.08em]" value={ins.text} maxLength={160} placeholder="Ör. Her isim bir mühür saklar" onChange={(e) => setIns({ text: e.target.value, placement: ins.placement === 'none' ? 'outer' : ins.placement }, 'text')} />
                  </div>
                  <div>
                    <p className="label mb-2">Alfabe</p>
                    <div className="flex flex-wrap gap-2">
                      {fonts.map((f) => (
                        <button key={f.key} className="chip" data-active={ins.fontKey === f.key} onClick={() => setIns({ fontKey: f.key }, 'font')}>
                          {f.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <OptionGroup
                    label="Yerleşim"
                    value={ins.placement}
                    options={[
                      { value: 'outer' as const, label: 'Dış halka' },
                      { value: 'inner' as const, label: 'İç halka' },
                      { value: 'none' as const, label: 'Gizle' },
                    ]}
                    onChange={(placement) => setIns({ placement }, 'place')}
                  />
                  <Slider label="Harf boyutu" value={ins.size} min={16} max={60} step={1} onChange={(size) => setIns({ size }, 'size')} />
                  <Slider label="Harf aralığı" value={ins.spacing} min={0} max={30} step={1} onChange={(spacing) => setIns({ spacing }, 'spacing')} />
                  <Slider label="Konum" value={ins.rotation} min={0} max={359} step={1} onChange={(rotation) => setIns({ rotation }, 'rot')} suffix="°" />
                  <p className="font-serif text-sm italic text-mute">Yazı, harflerin çizgisine dönüştürülür; PNG ve SVG'de font olmadan da aynen görünür. Kendi fontunu Yazı sayfasından yükleyebilirsin.</p>
                </>
              )}

              {tab === 'display' && (
                <>
                  <Toggle label="Kare ızgarasını göster" checked={style.showGrid} onChange={(showGrid) => setStyle({ showGrid }, 'grid')} />
                  <Toggle label="Sayıları göster" checked={style.showNumbers} onChange={(showNumbers) => setStyle({ showNumbers }, 'nums')} />
                  <Slider label="Dönüş" value={style.rotation} min={0} max={359} step={1} onChange={(rotation) => setStyle({ rotation }, 'rotation')} suffix="°" />
                  <p className="font-serif text-sm italic text-mute">Saf bir mühür için ızgarayı ve sayıları gizle — dışa aktarım tam olarak burada gördüğünü kullanır.</p>
                </>
              )}

              {tab === 'seal' && (
                <>
                  <div>
                    <p className="label mb-2">Gezegen karesi</p>
                    <PlanetPicker value={settings.planet} onChange={(p) => commit({ settings: { ...defaultSettings(p), method: settings.method, lineStyle: settings.lineStyle }, style }, 'planet')} />
                  </div>
                  <OptionGroup
                    label="Yapım yöntemi"
                    value={settings.method}
                    options={METHOD_LIST.map((m) => ({ value: m.id, label: m.label, hint: m.description }))}
                    onChange={(method) => setSettings({ method }, 'method')}
                  />
                  <OptionGroup
                    label="Numeroloji"
                    value={settings.mapping}
                    options={MAPPING_LIST.map((m) => ({ value: m.id, label: m.label, hint: m.description }))}
                    onChange={(mapping) => setSettings({ mapping }, 'mapping')}
                  />
                  <OptionGroup
                    label="İndirgeme"
                    value={settings.reduction}
                    options={(Object.keys(REDUCTIONS) as ReductionId[]).map((r) => ({ value: r, label: REDUCTIONS[r].label, hint: REDUCTIONS[r].description }))}
                    onChange={(reduction) => setSettings({ reduction }, 'reduction')}
                  />
                  <p className="font-display text-[0.65rem] tracking-[0.2em] text-gold">{result.sequence.join(' · ')}</p>
                </>
              )}

              {tab === 'pair' && (
                <>
                  <div>
                    <label htmlFor="ed-partner" className="label mb-1.5 block">
                      İkinci isim
                    </label>
                    <input
                      id="ed-partner"
                      className="field"
                      value={style.partner?.name ?? ''}
                      maxLength={40}
                      placeholder="Aynı karede ikinci iz"
                      autoComplete="off"
                      onChange={(e) =>
                        setStyle({ partner: e.target.value ? { color: PARTNER_COLORS[0][0], knots: true, ...style.partner, name: e.target.value } : undefined }, 'partner-name')
                      }
                    />
                    <p className="mt-1 font-serif text-sm italic text-mute">İkinci isim aynı gezegen karesinde, kendi renginde çizilir. Çizgi, çerçeve ve süsler ikisine birden uygulanır.</p>
                  </div>
                  {style.partner && (
                    <>
                      <div>
                        <p className="label mb-2">İkinci izin rengi</p>
                        <div className="flex flex-wrap gap-2">
                          {PARTNER_COLORS.map(([c, l]) => (
                            <button
                              key={c}
                              className="chip flex items-center gap-1.5"
                              data-active={style.partner?.color === c}
                              onClick={() => style.partner && setStyle({ partner: { ...style.partner, color: c } }, 'partner-color')}
                            >
                              <span className="h-3 w-3 rounded-full" style={{ background: c }} /> {l}
                            </button>
                          ))}
                        </div>
                      </div>
                      <Toggle label="Kesişme düğümleri" checked={style.partner.knots} onChange={(knots) => style.partner && setStyle({ partner: { ...style.partner, knots } }, 'partner-knots')} />
                      <button className="label hover:text-[#d9907a]" onClick={() => setStyle({ partner: undefined }, 'partner-remove')}>
                        Tek mühre dön
                      </button>
                    </>
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  compact,
  suffix = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  compact?: boolean;
  suffix?: string;
}) {
  return (
    <label className={`block ${compact ? '' : 'pt-1'}`}>
      <span className="flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="font-display text-xs text-gold">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {suffix}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }): ReactNode {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="mt-2 flex w-full items-center justify-between py-1">
      <span className="label">{label}</span>
      <span className={`relative h-5 w-10 border transition-colors ${checked ? 'border-gold bg-gold/20' : 'border-gold/25'}`}>
        <motion.span className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 bg-gold" animate={{ left: checked ? 23 : 3, opacity: checked ? 1 : 0.4 }} />
      </span>
    </button>
  );
}


/** Puts back only what the given tab controls. */
function resetTab(tab: Tab, settings: SigilSettings, style: SigilStyle): Snapshot {
  const d = DEFAULT_STYLE;
  const ds = defaultSettings(settings.planet);
  const isRing = (o: Ornament) => o.shape === 'circle';
  switch (tab) {
    case 'lines':
      return {
        settings: { ...settings, lineStyle: ds.lineStyle, variant: ds.variant },
        style: { ...style, strokeWidth: d.strokeWidth, color: d.color, lineCap: d.lineCap, markerStyle: d.markerStyle },
      };
    case 'circles':
      return {
        settings,
        style: { ...style, borderStyle: d.borderStyle, ringCount: d.ringCount, glow: d.glow, ornaments: [...style.ornaments.filter((o) => !isRing(o)), ...d.ornaments.filter(isRing)] },
      };
    case 'shapes':
      return { settings, style: { ...style, ornaments: [...style.ornaments.filter(isRing), ...d.ornaments.filter((o) => !isRing(o))] } };
    case 'script':
      return { settings, style: { ...style, inscription: { ...d.inscription } } };
    case 'display':
      return { settings, style: { ...style, showGrid: d.showGrid, showNumbers: d.showNumbers, rotation: d.rotation } };
    case 'pair':
      return { settings, style: { ...style, partner: undefined } };
    case 'seal':
      return { settings: { ...settings, method: ds.method, mapping: ds.mapping, reduction: ds.reduction }, style };
  }
}

