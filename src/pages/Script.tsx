import { motion } from 'framer-motion';
import { AlignCenter, AlignLeft, AlignRight, CircleDashed, Download, Feather, FileCode2, Play, Sparkles, SquareDashed, Stamp, Trash2, Upload } from 'lucide-react';
import { InkText, inkTextMarkup } from '../components/InkText';
import { CARD_FORMATS, CardSheet, type CardFormat } from '../components/CardSheet';
import { PAPER_LABELS } from '../components/Paper';
import type { OrnamentStyle } from '../components/Tezhip';
import type { PenKind } from '../engine/calligraphy';
import { PenSelect } from '../components/PenSelect';
import type { LetterPaper } from '../engine/letterCodec';
import { useMemo, useRef, useState } from 'react';
import { downloadText, slugify, svgToPngBlob, triggerDownload } from '../engine/download';
import { GOLD_SHADES } from '../engine/ornaments';
import { SAMPLE_CHARS, blockOnCircle, glyphPreview, layoutBlock, type Align } from '../engine/typography';
import { ACCEPTED_FONTS, SCRIPT_FONT_KEY, useFonts } from '../hooks/useFonts';
import { useLocalStorage } from '../hooks/useLocalStorage';

interface ScriptState {
  text: string;
  fontKey: string;
  size: number;
  spacing: number;
  lineHeight: number;
  align: Align;
  color: string;
  ring: boolean;
  cursive: boolean;
  gold: boolean;
  initial: boolean;
  pen: PenKind;
  cardPaper: LetterPaper;
  cardFormat: CardFormat;
  cardOrnament: OrnamentStyle;
}

const DEFAULTS: ScriptState = {
  text: 'Her isim bir mühür saklar',
  fontKey: SCRIPT_FONT_KEY,
  size: 72,
  spacing: 10,
  lineHeight: 1.6,
  align: 'center',
  color: '#C6A45C',
  ring: false,
  cursive: false,
  gold: true,
  initial: true,
  pen: 'mono',
  cardPaper: 'leather',
  cardFormat: 'square',
  cardOrnament: 'sade',
};

const BLOCK_WIDTH = 1000;
const RING = { size: 800, r: 300 };

interface Props {
  notify: (msg: string) => void;
  hasSeal: boolean;
  onInscribe: (text: string, fontKey: string) => void;
}

/** Yazı Atölyesi — write sentences in any font (built-in Runik Alfabe by default). */
export function Script({ notify, hasSeal, onInscribe }: Props) {
  const fontsCtx = useFonts();
  const { fonts, ready, stack, add, remove } = fontsCtx;
  const [s, setS] = useLocalStorage<ScriptState>('sigil-forge:script:v1', DEFAULTS, (raw) => ({ ...DEFAULTS, ...(raw as Partial<ScriptState>), cardOrnament: 'sade' }));
  const [busy, setBusy] = useState(false);
  const [replay, setReplay] = useState(0);
  const [cardBusy, setCardBusy] = useState(false);
  const exportCard = async () => {
    setCardBusy(true);
    try {
      const { downloadCardPng } = await import('../engine/svgExporter');
      await downloadCardPng(
        { text: s.text, fontKey: activeKey, paper: s.cardPaper, format: s.cardFormat, cursive: s.cursive, pen: s.pen, initial: s.initial, gold: s.gold, color: s.color, ornament: s.cardOrnament },
        fontsCtx,
      );
      notify('Kart indirildi');
    } catch {
      notify('Kart oluşturulamadı');
    } finally {
      setCardBusy(false);
    }
  };
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ScriptState>) => setS((prev) => ({ ...prev, ...patch }));

  const activeKey = fonts.some((f) => f.key === s.fontKey) ? s.fontKey : SCRIPT_FONT_KEY;
  const fontStack = useMemo(() => (ready ? stack(activeKey) : null), [ready, stack, activeKey]);

  // ── Layout ────────────────────────────────────────────────
  const art = useMemo(() => {
    if (!fontStack || !s.text.trim()) return null;
    if (s.ring) {
      const block = blockOnCircle(s.text, fontStack, {
        cx: RING.size / 2,
        cy: RING.size / 2,
        r: RING.r,
        centerDeg: -90,
        size: s.size * 0.7,
        spacing: s.spacing,
        lineHeight: 1,
        align: 'left',
        maxWidth: 1e9,
        cursive: s.cursive,
        seed: s.text.length,
        cursiveStyle: { pen: s.pen },
      });
      return { block, w: RING.size, h: RING.size, pad: 0 };
    }
    const block = layoutBlock(s.text, fontStack, { size: s.size, spacing: s.spacing, lineHeight: s.lineHeight, align: s.align, maxWidth: BLOCK_WIDTH, cursive: s.cursive, initial: s.initial, seed: s.text.length, cursiveStyle: { pen: s.pen } });
    const pad = s.size * 0.5;
    return { block, w: block.width + pad * 2, h: block.height + pad * 2, pad };
  }, [fontStack, s]);

  const svgString = (px?: number) => {
    if (!art) return '';
    const scale = px ? px / Math.max(art.w, art.h) : 1;
    const W = Math.round(art.w * scale);
    const H = Math.round(art.h * scale);
    const ring = s.ring
      ? `<circle cx="${RING.size / 2}" cy="${RING.size / 2}" r="${RING.r - 22}" fill="none" stroke="${s.color}" stroke-width="1.5" opacity="0.6"/><circle cx="${RING.size / 2}" cy="${RING.size / 2}" r="${RING.r + s.size * 0.7 + 18}" fill="none" stroke="${s.color}" stroke-width="1.5" opacity="0.6"/>`
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${art.w.toFixed(1)} ${art.h.toFixed(1)}">${ring}${inkTextMarkup(art.block, s.gold ? 'gold' : 'flat', s.color, 'sx', art.pad, art.pad)}</svg>`;
  };

  const name = slugify(s.text);
  const exportPng = async () => {
    setBusy(true);
    try {
      const px = 2400;
      const scale = px / Math.max(art!.w, art!.h);
      triggerDownload(await svgToPngBlob(svgString(px), Math.round(art!.w * scale), Math.round(art!.h * scale)), `${name}.png`);
      notify('PNG indirildi');
    } catch {
      notify('PNG oluşturulamadı');
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: File) => {
    try {
      const rec = await add(file);
      set({ fontKey: rec.key });
      notify(`“${rec.name}” eklendi`);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Font eklenemedi');
    }
  };

  // ── Glyph map for the active font ─────────────────────────
  const glyphs = useMemo(() => {
    const rec = fonts.find((f) => f.key === activeKey);
    if (!rec) return [];
    const font = rec.parts[0];
    const seen = new Set<number>();
    return SAMPLE_CHARS.flatMap((ch) => {
      const idx = font.charToGlyphIndex(ch);
      if (idx <= 0 || seen.has(idx)) return [];
      seen.add(idx);
      const g = glyphPreview(ch, font, 60);
      return g ? [{ ch, ...g }] : [];
    });
  }, [fonts, activeKey]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <div className="text-center">
        <p className="label">Dördüncü Bölüm</p>
        <h1 className="gold-text mt-2 font-display text-4xl tracking-[0.2em] sm:text-5xl">YAZI ATÖLYESİ</h1>
        <p className="mt-2 font-serif text-lg italic text-mute">Cümleni yaz, seçtiğin alfabeyle çizilsin.</p>
      </div>

      {/* Preview */}
      <div className="relative panel panel-corners mt-8 flex min-h-[14rem] items-center justify-center p-4 sm:min-h-[20rem] sm:p-8">
        {!ready ? (
          <p className="font-serif italic text-mute">Fontlar yükleniyor…</p>
        ) : art ? (
          <motion.svg
            key={`${activeKey}-${s.ring}-${s.cursive}-${s.initial}-${replay}`}
            viewBox={`0 0 ${art.w} ${art.h}`}
            className={s.ring ? 'w-full max-w-[28rem]' : 'max-h-[60vh] w-full'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            role="img"
            aria-label={s.text}
          >
            {s.ring && (
              <g fill="none" stroke={s.color} strokeWidth={1.5} opacity={0.6}>
                <circle cx={RING.size / 2} cy={RING.size / 2} r={RING.r - 22} />
                <circle cx={RING.size / 2} cy={RING.size / 2} r={RING.r + s.size * 0.7 + 18} />
              </g>
            )}
            <g style={{ filter: `drop-shadow(0 0 ${s.size / 10}px ${s.color}44)` }}>
              <InkText block={art.block} look={s.gold ? 'gold' : 'flat'} color={s.color} id="sp" x={art.pad} y={art.pad} animate={replay > 0 || s.cursive} speed={0.55} />
            </g>
          </motion.svg>
        ) : (
          <p className="font-serif italic text-mute">Aşağıya bir cümle yaz.</p>
        )}
        {art && (
          <button className="absolute right-3 top-3 flex items-center gap-1.5 font-display text-[0.55rem] tracking-[0.2em] text-mute uppercase hover:text-gold" onClick={() => setReplay((r) => r + 1)}>
            <Play size={12} /> Yeniden yaz
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="chip flex items-center gap-1.5" data-active={s.gold} onClick={() => set({ gold: !s.gold })}>
          <Sparkles size={12} /> Altın varak
        </button>
        <button className="chip flex items-center gap-1.5 disabled:opacity-30" data-active={s.initial && !s.ring} disabled={s.ring} title={s.ring ? 'Halka yazıda baş harf süsü kullanılmaz' : undefined} onClick={() => set({ initial: !s.initial })}>
          <SquareDashed size={12} /> Süslü baş harf
        </button>
        {s.cursive && <PenSelect value={s.pen} onChange={(pen) => set({ pen })} />}
      </div>

      {/* Card */}
      <section className="panel mt-6 grid gap-5 p-5 sm:grid-cols-[1fr_1.1fr]">
        <div className="min-w-0 space-y-4">
          <p className="label">Kart olarak dışa aktar</p>
          <p className="font-serif text-base italic text-mute">Cümlen çerçeveli bir kart olur; paylaşmak ya da saklamak için PNG indir.</p>
          <div>
            <p className="label mb-2">Kâğıt</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PAPER_LABELS) as LetterPaper[]).map((p) => (
                <button key={p} className="chip" data-active={s.cardPaper === p} onClick={() => set({ cardPaper: p })}>
                  {PAPER_LABELS[p]}
                </button>
              ))}

            </div>
          </div>
          <div>
            <p className="label mb-2">Boyut</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CARD_FORMATS) as CardFormat[]).map((f) => (
                <button key={f} className="chip" data-active={s.cardFormat === f} onClick={() => set({ cardFormat: f })}>
                  {CARD_FORMATS[f].label} · {CARD_FORMATS[f].px.join('×')}
                </button>
              ))}
            </div>
          </div>
          <button className="btn btn-primary w-full" disabled={!s.text.trim() || cardBusy} onClick={() => void exportCard()}>
            <Download size={14} /> {cardBusy ? 'Hazırlanıyor…' : 'Kartı indir (PNG)'}
          </button>
        </div>
        <div className="mx-auto w-full max-w-[22rem] min-w-0">
          {ready && s.text.trim() && (
            <CardSheet
              text={s.text}
              fontKey={activeKey}
              paper={s.cardPaper}
              format={s.cardFormat}
              cursive={s.cursive}
              pen={s.pen}
              initial={s.initial}
              gold={s.gold}
              color={s.color}
              ornament={s.cardOrnament}
              idPrefix="cardpv"
              className="w-full shadow-[0_0_50px_-20px_rgba(198,164,92,0.5)]"
            />
          )}
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <button className={`btn px-2 text-[0.58rem] ${s.cursive ? 'btn-primary' : ''}`} onClick={() => set({ cursive: !s.cursive })} title="Deneysel: harfleri el yazısı gibi birleştirir">
          <Feather size={14} /> {s.cursive ? 'Düz harfler' : 'El yazısı'}
        </button>
        <button className="btn px-2 text-[0.58rem]" disabled={!art || busy} onClick={() => void exportPng()}>
          <Download size={14} /> {busy ? 'Hazırlanıyor…' : 'PNG indir'}
        </button>
        <button
          className="btn px-2 text-[0.58rem]"
          disabled={!art}
          onClick={() => {
            downloadText(svgString(), `${name}.svg`, 'image/svg+xml;charset=utf-8');
            notify('SVG indirildi');
          }}
        >
          <FileCode2 size={14} /> SVG indir
        </button>
        <button className="btn px-2 text-[0.58rem]" data-active={s.ring} onClick={() => set({ ring: !s.ring })}>
          <CircleDashed size={14} /> {s.ring ? 'Düz yazı' : 'Halka yazı'}
        </button>
        <button
          className="btn btn-primary px-2 text-[0.58rem]"
          disabled={!hasSeal || !s.text.trim()}
          title={hasSeal ? 'Cümleyi mührün etrafına yaz' : 'Önce bir mühür oluştur'}
          onClick={() => onInscribe(s.text, activeKey)}
        >
          <Stamp size={14} /> Mühre yazıt ekle
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Text & style */}
        <section className="panel min-w-0 space-y-5 p-5">
          <div>
            <label htmlFor="script-text" className="label mb-2 block">
              Cümle
            </label>
            <textarea
              id="script-text"
              className="field min-h-28 resize-y font-display text-lg tracking-[0.08em]"
              value={s.text}
              maxLength={600}
              onChange={(e) => set({ text: e.target.value })}
              placeholder="Bir cümle yaz…"
            />
          </div>
          <Range label="Harf boyutu" value={s.size} min={24} max={160} step={2} onChange={(size) => set({ size })} />
          <Range label="Harf aralığı" value={s.spacing} min={0} max={60} step={1} onChange={(spacing) => set({ spacing })} />
          {!s.ring && (
            <>
              <Range label="Satır aralığı" value={s.lineHeight} min={1} max={2.6} step={0.05} onChange={(lineHeight) => set({ lineHeight })} />
              <div>
                <p className="label mb-2">Hizalama</p>
                <div className="flex gap-2">
                  {(
                    [
                      ['left', AlignLeft, 'Sola'],
                      ['center', AlignCenter, 'Ortaya'],
                      ['right', AlignRight, 'Sağa'],
                    ] as const
                  ).map(([v, Icon, l]) => (
                    <button key={v} className="chip flex items-center gap-1.5" data-active={s.align === v} onClick={() => set({ align: v })} aria-label={l}>
                      <Icon size={13} /> {l}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          <div>
            <p className="label mb-2">Renk</p>
            <div className="flex flex-wrap items-center gap-3.5 pl-1">
              {GOLD_SHADES.map((g) => (
                <button
                  key={g.value}
                  title={g.label}
                  aria-label={g.label}
                  onClick={() => set({ color: g.value })}
                  className={`h-8 w-8 rotate-45 border transition-transform hover:scale-110 ${s.color.toLowerCase() === g.value.toLowerCase() ? 'border-ivory' : 'border-transparent'}`}
                  style={{ background: g.value }}
                />
              ))}
              <input type="color" value={s.color} onChange={(e) => set({ color: e.target.value })} className="ml-2 h-8 w-10 cursor-pointer border border-gold/30 bg-transparent" aria-label="Özel renk" />
            </div>
          </div>
        </section>

        {/* Fonts */}
        <section className="panel min-w-0 p-5">
          <div className="flex items-center justify-between">
            <p className="label">Alfabeler</p>
            <button className="btn px-3 py-2 text-[0.58rem]" onClick={() => fileRef.current?.click()}>
              <Upload size={13} /> Font yükle
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED_FONTS}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
                e.target.value = '';
              }}
            />
          </div>
          <ul className="mt-3 space-y-2">
            {fonts.map((f) => (
              <li key={f.key}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => set({ fontKey: f.key })}
                  onKeyDown={(e) => e.key === 'Enter' && set({ fontKey: f.key })}
                  className={`flex cursor-pointer items-center justify-between border px-3 py-2.5 transition-colors ${
                    activeKey === f.key ? 'border-gold bg-gold/10' : 'border-gold/15 hover:border-gold/40'
                  }`}
                >
                  <span className="min-w-0">
                    <span className={`block truncate font-display text-xs tracking-[0.18em] uppercase ${activeKey === f.key ? 'text-gold' : 'text-ivory'}`}>{f.name}</span>
                    <span className="font-serif text-xs italic text-mute">{f.builtin ? 'hazır' : `senin fontun${f.size ? ` · ${Math.round(f.size / 1024)} KB` : ''}`}</span>
                  </span>
                  {!f.builtin && (
                    <button
                      aria-label={`${f.name} fontunu sil`}
                      className="p-1 text-mute hover:text-[#d9907a]"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(f.key);
                        if (s.fontKey === f.key) set({ fontKey: SCRIPT_FONT_KEY });
                        notify('Font silindi');
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 font-serif text-sm italic leading-snug text-mute">
            TTF, OTF veya WOFF yükleyebilirsin; fontlar yalnızca bu tarayıcıda saklanır. Fontta olmayan harfler Cinzel ile yazılır.
          </p>
        </section>
      </div>

      {/* Glyph map */}
      {glyphs.length > 0 && (
        <section className="panel mt-6 p-5">
          <p className="label">Harf tablosu — dokunarak ekle</p>
          <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(4.2rem,1fr))] gap-2">
            {glyphs.map((g) => (
              <button
                key={g.ch}
                onClick={() => set({ text: s.text + g.ch })}
                className="group flex flex-col items-center border border-gold/10 px-1 pb-1.5 pt-2 transition-colors hover:border-gold/50"
                title={`${g.ch} ekle`}
              >
                <svg viewBox={`-8 -4 ${Math.max(g.width, 30) + 16} 88`} className="h-12 w-full">
                  <path d={g.d} fill={s.color} className="opacity-85 transition-opacity group-hover:opacity-100" />
                </svg>
                <span className="font-display text-[0.65rem] text-mute group-hover:text-ivory">{g.ch}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Range({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="font-display text-xs text-gold">{Number.isInteger(step) ? value : value.toFixed(2)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
