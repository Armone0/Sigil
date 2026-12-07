import { AnimatePresence, motion } from 'framer-motion';
import { Download, Heart, LocateFixed, Scissors, StickyNote, Sunrise } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { DatePicker, ListPicker, TimePicker } from '../components/DatePicker';
import { PlanetPicker } from '../components/PlanetPicker';
import { SigilRenderer } from '../components/SigilRenderer';
import { StickerMaker } from '../components/StickerMaker';
import { plainSealStyle } from '../components/sealStyle';
import { slugify, svgToPngBlob, triggerDownload } from '../engine/download';
import { KAMEAS } from '../engine/magicSquare';
import { moonInfo, planetaryDay } from '../engine/planetHours';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import { useLocalStorage } from '../hooks/useLocalStorage';
import type { PlanetId, SigilResult } from '../types/sigil';

const GOLD = '#C6A45C';
const RED = '#cf5040';
const IVORY = '#f3e6c4';

interface Props {
  notify: (msg: string) => void;
}

type Tab = 'pair' | 'birth' | 'sticker';

/** Özel mühürler — two people on one square, and the sky of the hour you were born. */
export function Special({ notify }: Props) {
  const [tab, setTab] = useState<Tab>('pair');
  const tabs: [Tab, string, typeof Heart][] = [
    ['pair', 'Çift mühür', Heart],
    ['birth', 'Doğum anı', Sunrise],
    ['sticker', 'Çıkartma', StickyNote],
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <div className="text-center">
        <p className="label">Altıncı Bölüm</p>
        <h1 className="gold-text mt-2 font-display text-4xl tracking-[0.2em] sm:text-5xl">ÖZEL MÜHÜRLER</h1>
        <p className="mt-2 font-serif text-lg italic text-mute">İki ismin buluştuğu yerler, doğduğun saatin göğü, yapıştırılacak mühürler.</p>
      </div>
      <div className="mx-auto mt-8 flex max-w-xl border border-gold/20">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`relative flex flex-1 items-center justify-center gap-1.5 py-3 font-display text-[0.58rem] tracking-[0.12em] uppercase transition-colors sm:gap-2 sm:text-[0.65rem] sm:tracking-[0.25em] ${tab === id ? 'text-gold' : 'text-mute hover:text-ivory'}`}
          >
            {tab === id && <motion.span layoutId="special-tab" className="absolute inset-0 bg-gold/10" />}
            <Icon size={14} className="relative" /> <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          {tab === 'pair' ? <PairSeal notify={notify} /> : tab === 'birth' ? <BirthSeal notify={notify} /> : <StickerMaker notify={notify} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Shared helpers
// ─────────────────────────────────────────────────────────────

async function downloadSvg(svg: SVGSVGElement, filename: string, px = 1600) {
  const markup = new XMLSerializer().serializeToString(svg).replace(/^<svg /, `<svg width="${px}" height="${px}" `);
  const blob = await svgToPngBlob(markup, px, px);
  triggerDownload(blob, filename);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Field({ id, label, value, onChange, type = 'text', placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="label mb-1.5 block">
        {label}
      </label>
      <input id={id} type={type} className="field [color-scheme:dark]" value={value} maxLength={60} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Çift mühür — two names traced on the same square
// ─────────────────────────────────────────────────────────────

type P = { x: number; y: number };

/** Turn one segment's path (M … L | Q | C …) into a short polyline, so bent lanes are followed exactly. */
function sample(d: string): P[] {
  const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const p0 = { x: n[0], y: n[1] };
  const cmd = d.replace(/^M[^A-Z]*/, '').trim()[0];
  if (cmd === 'Q') {
    const c = { x: n[2], y: n[3] };
    const e = { x: n[4], y: n[5] };
    return Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      const u = 1 - t;
      return { x: u * u * p0.x + 2 * u * t * c.x + t * t * e.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * e.y };
    });
  }
  if (cmd === 'C') {
    const [c1, c2, e] = [
      { x: n[2], y: n[3] },
      { x: n[4], y: n[5] },
      { x: n[6], y: n[7] },
    ];
    return Array.from({ length: 21 }, (_, i) => {
      const t = i / 20;
      const u = 1 - t;
      return {
        x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * e.x,
        y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * e.y,
      };
    });
  }
  return [p0, { x: n[2], y: n[3] }];
}

/** Where the two traces cross — the knots of the pair seal. */
function meetings(a: SigilResult, b: SigilResult): P[] {
  const lines = (r: SigilResult) =>
    r.geometry.segments.flatMap((sg) => {
      const pts = sample(sg.d);
      return pts.slice(1).map((q, i) => [pts[i], q] as const);
    });
  const out: P[] = [];
  const add = (p: P) => {
    if (!out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 8)) out.push(p);
  };
  const lb = lines(b);
  for (const [p1, p2] of lines(a)) {
    for (const [p3, p4] of lb) {
      const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
      if (Math.abs(d) < 1e-9) continue;
      const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
      const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
      if (t >= -1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) add({ x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) });
    }
  }
  return out;
}

function PairSeal({ notify }: Props) {
  const [names, setNames] = useLocalStorage<{ a: string; b: string; planet: PlanetId }>('sigil-forge:pair:v1', { a: '', b: '', planet: 'venus' });
  const [split, setSplit] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const settings = useMemo(() => ({ ...defaultSettings(names.planet), lineStyle: 'straight' as const }), [names.planet]);
  const a = useMemo(() => (names.a.trim() ? generateSigil(names.a, settings) : null), [names.a, settings]);
  const b = useMemo(() => (names.b.trim() ? generateSigil(names.b, settings) : null), [names.b, settings]);
  const knots = useMemo(() => (a && b ? meetings(a, b) : []), [a, b]);
  const shared = useMemo(() => {
    if (!a || !b) return [];
    const sb = new Set(b.normalized);
    return [...new Set(a.normalized)].filter((c) => sb.has(c));
  }, [a, b]);

  // the crack that splits the seal — seeded by both names, so each pair always breaks the same way
  const crack = useMemo(() => {
    const r = rng(hash(`${names.a}|${names.b}`));
    const pts: P[] = [{ x: 500, y: 0 }];
    for (let y = 70; y < 1000; y += 55 + r() * 40) pts.push({ x: 500 + (r() - 0.5) * 70, y });
    pts.push({ x: 500, y: 1000 });
    return pts;
  }, [names.a, names.b]);
  const crackD = crack.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const leftClip = `M0 0 ${crack.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} L0 1000 Z`;
  const rightClip = `M1000 0 ${crack.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} L1000 1000 Z`;

  const ready = !!a && !!b;
  const box = { x: -80, y: -80, w: 1160 };
  const map = (p: P) => {
    if (!a) return p;
    const s = box.w / (a.geometry.size + 80);
    return { x: box.x + (p.x + 40) * s, y: box.y + (p.y + 40) * s };
  };
  const fileBase = `cift-muhur-${slugify(names.a || 'a')}-${slugify(names.b || 'b')}`;

  const saveWhole = async () => {
    if (!svgRef.current) return;
    const wasSplit = split;
    if (wasSplit) setSplit(false);
    await new Promise((r) => setTimeout(r, wasSplit ? 700 : 0));
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelector('[data-crack]')?.remove();
    await downloadSvg(clone, `${fileBase}.png`);
    notify('Çift mühür indirildi');
  };

  /** One half of the broken seal, with the other half left transparent — put the two together and they fit. */
  const saveHalf = async (side: 'left' | 'right') => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelector(side === 'left' ? '[data-half="right"]' : '[data-half="left"]')?.remove();
    clone.querySelector('[data-crack]')?.remove();
    clone.querySelectorAll('[data-half]').forEach((g) => g.removeAttribute('style'));
    clone.querySelectorAll('[data-half]').forEach((g) => g.removeAttribute('transform'));
    await downloadSvg(clone, `${fileBase}-yarim-${slugify(side === 'left' ? names.a : names.b)}.png`);
    notify(`${side === 'left' ? names.a : names.b} için yarım indirildi`);
  };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="panel min-w-0 space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3">
          <Field id="pair-a" label="Birinci isim · altın" value={names.a} onChange={(v) => setNames({ ...names, a: v })} placeholder="İsim" />
          <Field id="pair-b" label="İkinci isim · kırmızı" value={names.b} onChange={(v) => setNames({ ...names, b: v })} placeholder="İsim" />
        </div>
        <div>
          <p className="label mb-2">Ortak kare</p>
          <PlanetPicker value={names.planet} onChange={(planet) => setNames({ ...names, planet })} />
          <p className="mt-2 font-serif text-sm italic text-mute">
            {KAMEAS[names.planet].glyph} {KAMEAS[names.planet].name} — {KAMEAS[names.planet].lore}
          </p>
        </div>

        {ready && (
          <div className="space-y-3 border-t border-gold/15 pt-4">
            <p className="font-serif text-lg text-ivory/90">
              {knots.length > 0 ? (
                <>
                  İzleriniz <span className="text-gold">{knots.length}</span> yerde kesişiyor.
                </>
              ) : (
                'İzleriniz bu karede hiç kesişmiyor; yan yana yürüyorlar.'
              )}
            </p>
            {shared.length > 0 && (
              <p className="font-serif text-base text-mute">
                Ortak harfleriniz: <span className="font-display tracking-[0.2em] text-gold">{shared.join(' ')}</span>
              </p>
            )}
            <p className="font-serif text-sm italic text-mute">
              Kesişme yerleri fildişi düğümlerle işaretli. Gezegeni değiştirince izler ve düğümler de değişir.
            </p>
          </div>
        )}

        {ready && (
          <div className="space-y-2 border-t border-gold/15 pt-4">
            <button className={`btn w-full ${split ? 'border-gold/70 text-gold' : ''}`} onClick={() => setSplit(!split)}>
              <Scissors size={15} /> {split ? 'Yarıları birleştir' : 'Mührü ikiye böl'}
            </button>
            <p className="font-serif text-sm italic text-mute">
              Eski Yunan'da iki kişi bir nesneyi kırıp yarısını saklardı (symbolon). Yarılar yan yana gelince birbirini tamamlar.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn px-2 text-[0.58rem]" onClick={() => void saveHalf('left')}>
                <Download size={14} /> {names.a} yarısı
              </button>
              <button className="btn px-2 text-[0.58rem]" onClick={() => void saveHalf('right')}>
                <Download size={14} /> {names.b} yarısı
              </button>
            </div>
            <button className="btn btn-primary w-full" onClick={() => void saveWhole()}>
              <Download size={15} /> Bütün mührü indir
            </button>
          </div>
        )}
      </section>

      <section className="min-w-0">
        {!ready ? (
          <div className="panel flex aspect-square items-center justify-center p-8 text-center font-serif text-lg italic text-mute">İki ismi de yaz; izleriniz aynı karede belirsin.</div>
        ) : (
          <svg ref={svgRef} viewBox="0 0 1000 1000" className="w-full overflow-visible" role="img" aria-label={`${names.a} ve ${names.b} çift mührü`}>
            <defs>
              <clipPath id="pair-left">
                <path d={leftClip} />
              </clipPath>
              <clipPath id="pair-right">
                <path d={rightClip} />
              </clipPath>
              <radialGradient id="pair-bg" cx="50%" cy="45%" r="60%">
                <stop offset="0" stopColor="#1d1912" />
                <stop offset="1" stopColor="#0a0907" />
              </radialGradient>
              <filter id="pair-knot" x="-1" y="-1" width="3" height="3">
                <feGaussianBlur stdDeviation="5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <g id="pair-content">
                <circle cx={500} cy={500} r={480} fill="url(#pair-bg)" />
                <circle cx={500} cy={500} r={470} fill="none" stroke={GOLD} strokeOpacity={0.6} strokeWidth={2} />
                <circle cx={500} cy={500} r={455} fill="none" stroke={RED} strokeOpacity={0.45} strokeWidth={1.2} />
                <circle cx={500} cy={500} r={440} fill="none" stroke={GOLD} strokeOpacity={0.25} strokeWidth={1} strokeDasharray="3 10" />
                <SigilRenderer result={a} style={{ ...plainSealStyle(GOLD, 9), showGrid: true }} animate={false} staticId="pair-a" x={box.x} y={box.y} width={box.w} height={box.w} />
                <SigilRenderer result={b} style={plainSealStyle(RED, 9)} animate={false} staticId="pair-b" x={box.x} y={box.y} width={box.w} height={box.w} />
                {knots.map((k, i) => {
                  const m = map(k);
                  return <rect key={i} x={m.x - 7} y={m.y - 7} width={14} height={14} fill={IVORY} stroke="#0a0907" strokeWidth={2} transform={`rotate(45 ${m.x} ${m.y})`} filter="url(#pair-knot)" />;
                })}
              </g>
            </defs>
            <motion.g data-half="left" animate={split ? { x: -34, rotate: -4 } : { x: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }} style={{ transformOrigin: '250px 500px' }}>
              <use href="#pair-content" clipPath="url(#pair-left)" />
            </motion.g>
            <motion.g data-half="right" animate={split ? { x: 34, rotate: 4 } : { x: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }} style={{ transformOrigin: '750px 500px' }}>
              <use href="#pair-content" clipPath="url(#pair-right)" />
            </motion.g>
            <motion.path data-crack d={crackD} fill="none" stroke={IVORY} strokeWidth={1.5} animate={{ opacity: split ? 0 : 0.35 }} strokeDasharray="1 7" strokeLinecap="round" />
          </svg>
        )}
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Doğum anı mührü — the planetary hour and the moon you were born under
// ─────────────────────────────────────────────────────────────

const CITIES: { label: string; lat: number; lon: number }[] = [
  { label: 'İstanbul', lat: 41.0082, lon: 28.9784 },
  { label: 'Ankara', lat: 39.9334, lon: 32.8597 },
  { label: 'İzmir', lat: 38.4237, lon: 27.1428 },
  { label: 'Konya', lat: 37.8746, lon: 32.4932 },
  { label: 'Bursa', lat: 40.1885, lon: 29.061 },
  { label: 'Antalya', lat: 36.8969, lon: 30.7133 },
  { label: 'Adana', lat: 37.0, lon: 35.3213 },
  { label: 'Gaziantep', lat: 37.0662, lon: 37.3833 },
  { label: 'Diyarbakır', lat: 37.9144, lon: 40.2306 },
  { label: 'Erzurum', lat: 39.9055, lon: 41.2658 },
  { label: 'Trabzon', lat: 41.0027, lon: 39.7168 },
  { label: 'Samsun', lat: 41.2867, lon: 36.33 },
  { label: 'Eskişehir', lat: 39.7767, lon: 30.5206 },
];

interface BirthInput {
  name: string;
  date: string;
  time: string;
  place: string; // city label or "konum"
  lat: number;
  lon: number;
}

function sector(cx: number, cy: number, r1: number, r2: number, a0: number, a1: number): string {
  const p = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(r2, a0)} A${r2} ${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1} ${r1} 0 0 0 ${p(r1, a0)} Z`;
}

function moonPath(cx: number, cy: number, r: number, phase: number): string | null {
  if (phase < 0.02 || phase > 0.98) return null;
  const waxing = phase < 0.5;
  const k = Math.cos(2 * Math.PI * phase);
  const rx = Math.abs(k) * r;
  const sweep = k > 0 ? (waxing ? 0 : 1) : waxing ? 1 : 0;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${waxing ? 1 : 0} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweep} ${cx} ${cy - r} Z`;
}

function BirthSeal({ notify }: Props) {
  const [input, setInput] = useLocalStorage<BirthInput>('sigil-forge:birth:v1', { name: '', date: '', time: '12:00', place: 'İstanbul', lat: 41.0082, lon: 28.9784 });
  const [locating, setLocating] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const set = (patch: Partial<BirthInput>) => setInput({ ...input, ...patch });

  const at = useMemo(() => {
    if (!input.date || !input.time) return null;
    const d = new Date(`${input.date}T${input.time}`);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [input.date, input.time]);
  const day = useMemo(() => (at ? planetaryDay(at, input.lat, input.lon) : null), [at, input.lat, input.lon]);
  const moon = useMemo(() => (at ? moonInfo(at) : null), [at]);
  const hour = day ? day.hours[day.index] : null;
  const planet = hour?.planet ?? 'sun';
  const sigil = useMemo(() => (input.name.trim() && hour ? generateSigil(input.name, defaultSettings(planet)) : null), [input.name, hour, planet]);

  const locate = () => {
    if (!navigator.geolocation) return notify('Tarayıcın konum vermiyor');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        set({ place: 'konum', lat: p.coords.latitude, lon: p.coords.longitude });
        setLocating(false);
      },
      () => {
        notify('Konum alınamadı');
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  const ready = !!sigil && !!day && !!moon && !!hour;
  const k = KAMEAS[planet];
  const dayRuler = day ? KAMEAS[day.hours[0].planet] : null;
  const ordinal = day ? (day.index < 12 ? `gündüzün ${day.index + 1}.` : `gecenin ${day.index - 11}.`) : '';
  const hm = (d: Date) => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

  const C = 500;
  const step = (Math.PI * 2) / 24;
  const start = -Math.PI / 2 - step / 2; // the first hour (sunrise) sits at the top

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="panel min-w-0 space-y-4 p-5">
        <Field id="birth-name" label="İsim" value={input.name} onChange={(name) => set({ name })} placeholder="Mührün ismi" />
        <div className="grid grid-cols-2 gap-3">
          <DatePicker id="birth-date" label="Doğum tarihi" value={input.date} onChange={(date) => set({ date })} max={new Date().toISOString().slice(0, 10)} placeholder="Gün seç" />
          <TimePicker id="birth-time" label="Doğum saati" value={input.time} onChange={(time) => set({ time })} />
        </div>
        <div>
          <label htmlFor="birth-place" className="label mb-1.5 block">
            Doğum yeri
          </label>
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <ListPicker
                id="birth-place"
                value={input.place}
                options={[...CITIES.map((c) => ({ value: c.label, label: c.label })), ...(input.place === 'konum' ? [{ value: 'konum', label: 'Şu anki konumum' }] : [])]}
                onChange={(v) => {
                  const c = CITIES.find((x) => x.label === v);
                  if (c) set({ place: c.label, lat: c.lat, lon: c.lon });
                }}
              />
            </div>
            <button className="btn shrink-0 px-3 text-[0.58rem]" onClick={locate} disabled={locating} title="Şu an bulunduğun yeri kullan">
              <LocateFixed size={14} /> {locating ? '…' : 'Konum'}
            </button>
          </div>
          <p className="mt-1 font-serif text-xs italic text-mute">Gezegen saatleri güneşin doğuş ve batışına göre hesaplanır; şehir birkaç dakikalık fark yaratır.</p>
        </div>

        {ready && hour && moon && dayRuler && (
          <div className="space-y-2 border-t border-gold/15 pt-4 font-serif text-base text-ivory/90">
            <p>
              <span className="text-gold">
                {k.glyph} {k.name}
              </span>{' '}
              saatinde doğmuşsun: {ordinal} saati ({hm(hour.start)} – {hm(hour.end)}).
            </p>
            <p className="text-mute">
              Günün yöneticisi {dayRuler.glyph} {dayRuler.name}. Gökte {moon.name.toLocaleLowerCase('tr')} vardı, %{Math.round(moon.fraction * 100)} aydınlık.
            </p>
            <p className="text-sm italic text-mute">
              Mühür {k.name} karesine çizildi. Çevredeki çark o günün 24 saati; seninki parlıyor. Tepedeki ay, o gecenin ayı.
            </p>
            <button className="btn btn-primary mt-2 w-full" onClick={() => svgRef.current && void downloadSvg(svgRef.current, `dogum-muhru-${slugify(input.name)}.png`).then(() => notify('Doğum mührü indirildi'))}>
              <Download size={15} /> Mührü indir
            </button>
          </div>
        )}
        {at && !day && <p className="font-serif text-sm italic text-[#d9907a]">Bu tarih ve yerde güneş doğmuyor ya da batmıyor; saat hesaplanamadı.</p>}
      </section>

      <section className="min-w-0">
        {!ready || !hour || !moon ? (
          <div className="panel flex aspect-square items-center justify-center p-8 text-center font-serif text-lg italic text-mute">İsmini, doğum tarihini ve saatini yaz; doğduğun saatin göğü mühre dönüşsün.</div>
        ) : (
          <motion.svg key={`${input.date}${input.time}${planet}`} ref={svgRef} viewBox="0 0 1000 1000" className="w-full" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }} role="img" aria-label={`${input.name} doğum mührü`}>
            <defs>
              <radialGradient id="birth-bg" cx="50%" cy="45%" r="60%">
                <stop offset="0" stopColor="#1b1812" />
                <stop offset="1" stopColor="#09080a" />
              </radialGradient>
              <filter id="birth-glow" x="-0.5" y="-0.5" width="2" height="2">
                <feGaussianBlur stdDeviation="8" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <circle cx={C} cy={C} r={490} fill="url(#birth-bg)" />

            {/* the 24-hour wheel of the planetary day */}
            {day!.hours.map((h, i) => {
              const a0 = start + i * step;
              const a1 = a0 + step;
              const mid = (a0 + a1) / 2;
              const mine = i === day!.index;
              const gx = C + 437 * Math.cos(mid);
              const gy = C + 437 * Math.sin(mid);
              return (
                <g key={i}>
                  <path
                    d={sector(C, C, 405, 470, a0 + 0.004, a1 - 0.004)}
                    fill={mine ? GOLD : h.night ? '#141a28' : GOLD}
                    fillOpacity={mine ? 0.95 : h.night ? 0.95 : 0.13}
                    stroke={GOLD}
                    strokeOpacity={0.3}
                    strokeWidth={1}
                    filter={mine ? 'url(#birth-glow)' : undefined}
                  />
                  <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" fontSize={mine ? 32 : 24} fill={mine ? '#0a0907' : h.night ? '#8e9ab8' : GOLD} fillOpacity={mine ? 1 : 0.85} fontFamily="'Segoe UI Symbol','DejaVu Sans','Noto Sans Symbols',serif">
                    {KAMEAS[h.planet].glyph}
                  </text>
                </g>
              );
            })}
            <circle cx={C} cy={C} r={480} fill="none" stroke={GOLD} strokeOpacity={0.55} strokeWidth={1.5} />
            <circle cx={C} cy={C} r={395} fill="none" stroke={GOLD} strokeOpacity={0.5} strokeWidth={1.5} />
            <circle cx={C} cy={C} r={383} fill="none" stroke={GOLD} strokeOpacity={0.2} strokeWidth={1} strokeDasharray="2 8" />

            {/* a thread from the birth hour to the centre */}
            {(() => {
              const mid = start + (day!.index + 0.5) * step;
              return (
                <line
                  x1={C + 395 * Math.cos(mid)}
                  y1={C + 395 * Math.sin(mid)}
                  x2={C + 345 * Math.cos(mid)}
                  y2={C + 345 * Math.sin(mid)}
                  stroke={GOLD}
                  strokeWidth={2}
                  strokeOpacity={0.8}
                />
              );
            })()}

            {/* the moon of that night */}
            <circle cx={C} cy={168} r={30} fill="#1a1712" stroke={GOLD} strokeOpacity={0.45} />
            {moonPath(C, 168, 29, moon.phase) && <path d={moonPath(C, 168, 29, moon.phase)!} fill="#ecdcaa" filter="url(#birth-glow)" />}

            <SigilRenderer result={sigil!} style={{ ...plainSealStyle(GOLD, 9), showGrid: true }} animate staticId="birth-sigil" x={60} y={70} width={880} height={880} />
          </motion.svg>
        )}
      </section>
    </div>
  );
}
