import { motion } from 'framer-motion';
import { BookmarkPlus, Download, Eye, FileCode2, PenTool, RefreshCw, Smartphone, StickyNote } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SaturnSquare } from '../components/SaturnSquare';
import { SigilRenderer } from '../components/SigilRenderer';
import { KAMEA_LIST, magicConstant } from '../engine/magicSquare';
import { MAPPINGS, REDUCTIONS } from '../engine/numerology';
import { METHODS, defaultSettings, generateSigil } from '../engine/sigilGenerator';
import type { PlanetId, SigilResult, SigilStyle } from '../types/sigil';

interface Props {
  result: SigilResult;
  style: SigilStyle;
  onRegenerate: () => void;
  onSwitchPlanet: (p: PlanetId) => void;
  onSave: () => void;
  onConstruction: () => void;
  onEditor: () => void;
  onPng: () => Promise<void>;
  onSvg: () => void;
  onWallpaper: (paper: 'leather' | 'parchment') => Promise<void>;
  onSticker: () => void;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function Results({ result, style, onRegenerate, onSwitchPlanet, onSave, onConstruction, onEditor, onPng, onSvg, onWallpaper, onSticker }: Props) {
  const [busy, setBusy] = useState(false);
  const [wallBusy, setWallBusy] = useState<'leather' | 'parchment' | null>(null);
  const wallpaper = async (paper: 'leather' | 'parchment') => {
    setWallBusy(paper);
    try {
      await onWallpaper(paper);
    } finally {
      setWallBusy(null);
    }
  };
  const { kamea, settings } = result;
  const drawKey = `${result.geometry.pathD}`;

  const siblings = useMemo(
    () =>
      KAMEA_LIST.map((k) => ({
        k,
        r: generateSigil(result.originalName, { ...defaultSettings(k.id), method: settings.method, lineStyle: settings.lineStyle }),
      })),
    [result.originalName, settings.method, settings.lineStyle],
  );

  const actions = [
    { label: 'Yeniden üret', Icon: RefreshCw, onClick: onRegenerate },
    {
      label: busy ? 'Hazırlanıyor…' : 'PNG indir',
      Icon: Download,
      onClick: async () => {
        setBusy(true);
        try {
          await onPng();
        } finally {
          setBusy(false);
        }
      },
    },
    { label: 'SVG indir', Icon: FileCode2, onClick: onSvg },
    { label: "Grimoire'a kaydet", Icon: BookmarkPlus, onClick: onSave, primary: true },
    { label: 'Yapımı göster', Icon: Eye, onClick: onConstruction },
    { label: 'Editörde aç', Icon: PenTool, onClick: onEditor },
    { label: 'Çıkartma yap', Icon: StickyNote, onClick: onSticker },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <div className="text-center">
        <p className="label">Mührün sahibi</p>
        <motion.h1
          className="gold-text mt-2 break-words font-display text-4xl tracking-[0.18em] sm:text-6xl"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9 }}
        >
          {result.originalName}
        </motion.h1>
        <p className="mt-2 font-serif text-lg italic text-mute">
          {kamea.glyph} {kamea.name} karesiyle
          {settings.variant > 0 && <> · {ROMAN[settings.variant] ?? settings.variant}. varyant</>}
        </p>
      </div>

      <div className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
        {/* Centerpiece */}
        <div className="relative mx-auto w-full min-w-0 max-w-[40rem]">
          <div className="absolute inset-[15%] rounded-full bg-gold/10 blur-3xl" />
          <SigilRenderer key={drawKey} result={result} style={style} animate className="relative aspect-square w-full" />
        </div>

        {/* Data column */}
        <div className="flex min-w-0 flex-col gap-6">
          <section className="panel panel-corners p-5">
            <p className="label">Sayı dizisi</p>
            <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-2">
              {result.letters.map((l, i) => (
                <motion.div
                  key={i}
                  className="flex flex-col items-center"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.06 }}
                >
                  <span className="font-display text-sm text-mute">{l.char}</span>
                  <span className="font-display text-2xl text-gold">{l.value}</span>
                </motion.div>
              ))}
            </div>
            <p className="mt-3 font-serif text-sm italic text-mute">
              {MAPPINGS[settings.mapping].label} · {REDUCTIONS[settings.reduction].label} · {METHODS[settings.method].label}
            </p>
          </section>

          <section className="panel min-w-0 p-5">
            <div className="flex items-baseline justify-between">
              <p className="label">{kamea.name} karesi</p>
              <p className="font-serif text-sm italic text-mute">
                {kamea.order}×{kamea.order} · her satırın toplamı {magicConstant(kamea.order)}
              </p>
            </div>
            <div className="mx-auto mt-4 max-w-[20rem]">
              <SaturnSquare key={drawKey} kamea={kamea} sequence={result.sequence} />
            </div>
          </section>

          <section className="grid grid-cols-2 gap-2">
            {actions.map(({ label, Icon, onClick, primary }) => (
              <button key={label} onClick={onClick} disabled={busy && label.startsWith('Hazır')} className={`btn ${primary ? 'btn-primary' : ''} px-2 text-[0.6rem]`}>
                <Icon size={15} strokeWidth={1.4} />
                {label}
              </button>
            ))}
          </section>
          <section className="panel p-4">
            <p className="label flex items-center gap-2">
              <Smartphone size={13} /> Telefon duvar kâğıdı
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  ['leather', 'Siyah deri'],
                  ['parchment', 'Parşömen'],
                ] as const
              ).map(([p, l]) => (
                <button key={p} className="btn px-2 text-[0.6rem]" disabled={wallBusy !== null} onClick={() => void wallpaper(p)}>
                  <Download size={14} strokeWidth={1.4} /> {wallBusy === p ? 'Hazırlanıyor…' : l}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Feature 1: the same name across all seven kameas */}
      <section className="mt-16">
        <div className="text-center">
          <p className="label">Aynı isim yedi gezegen altında</p>
          <div className="divider mx-auto mt-3 w-40" />
        </div>
        <div className="scrollbar-thin mt-6 flex gap-3 overflow-x-auto pb-3 sm:grid sm:grid-cols-7 sm:overflow-visible">
          {siblings.map(({ k, r }) => (
            <button
              key={k.id}
              onClick={() => onSwitchPlanet(k.id)}
              className={`panel group min-w-[7.5rem] p-2 transition-all hover:border-gold/60 ${k.id === kamea.id ? 'border-gold' : ''}`}
            >
              {r && (
                <SigilRenderer
                  result={r}
                  style={{ ...style, showNumbers: false, showGrid: false, ornaments: [], ringCount: 0, borderStyle: 'single', glow: 0.3, strokeWidth: 7 }}
                  className="aspect-square w-full"
                />
              )}
              <p className={`mt-1 font-display text-[0.6rem] tracking-[0.2em] uppercase ${k.id === kamea.id ? 'text-gold' : 'text-mute group-hover:text-ivory'}`}>
                {k.glyph} {k.name}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
