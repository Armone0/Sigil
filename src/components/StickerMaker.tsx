import { Download, Feather, FileImage, Scissors } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { slugify, svgToPngBlob, triggerDownload } from '../engine/download';
import { KAMEAS } from '../engine/magicSquare';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import { layoutBlock } from '../engine/typography';
import { SCRIPT_FONT_KEY, useFonts } from '../hooks/useFonts';
import { useLocalStorage } from '../hooks/useLocalStorage';
import type { PenKind } from '../engine/calligraphy';
import type { PlanetId } from '../types/sigil';
import { PenSelect } from './PenSelect';
import { PlanetPicker } from './PlanetPicker';
import { SigilRenderer } from './SigilRenderer';
import { plainSealStyle } from './sealStyle';

type Kind = 'seal' | 'text';
type Weight = 'thin' | 'mid' | 'bold';

interface StickerState {
  kind: Kind;
  name: string;
  planet: PlanetId;
  ring: boolean;
  text: string;
  latin: boolean;
  cursive: boolean;
  pen: PenKind;
  inverted: boolean;
  border: Weight;
  stroke: Weight;
  cutLine: boolean;
  shape: 'square' | 'rect';
  rounded: boolean;
}

const DEFAULTS: StickerState = {
  kind: 'seal',
  name: '',
  planet: 'saturn',
  ring: true,
  text: '',
  latin: false,
  cursive: true,
  pen: 'mono',
  inverted: false,
  border: 'mid',
  stroke: 'mid',
  cutLine: false,
  shape: 'square',
  rounded: false,
};

const BORDER: Record<Weight, number> = { thin: 50, mid: 100, bold: 170 };
const STROKE: Record<Weight, number> = { thin: 11, mid: 16, bold: 23 };
const WEIGHT_LABEL: Record<Weight, string> = { thin: 'İnce', mid: 'Orta', bold: 'Kalın' };
const LATIN_KEY = 'builtin:cormorant';

function Chips<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <button key={v} className="chip" data-active={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/**
 * Black-and-white stickers: the drawing centred on a square or rectangular card.
 */
export function StickerMaker({ notify }: { notify: (m: string) => void }) {
  const [st, setSt] = useLocalStorage<StickerState>('sigil-forge:sticker:v1', DEFAULTS, (raw) => ({ ...DEFAULTS, ...(raw as Partial<StickerState>) }));
  const set = (patch: Partial<StickerState>) => setSt({ ...st, ...patch });
  const { stack, ready } = useFonts();
  const svgRef = useRef<SVGSVGElement>(null);
  const [busy, setBusy] = useState<'one' | 'sheet' | null>(null);

  const ink = st.inverted ? '#ffffff' : '#000000';
  const paper = st.inverted ? '#000000' : '#ffffff';
  const R = BORDER[st.border];

  const sigil = useMemo(() => (st.kind === 'seal' && st.name.trim() ? generateSigil(st.name, defaultSettings(st.planet)) : null), [st.kind, st.name, st.planet]);

  const block = useMemo(() => {
    if (st.kind !== 'text' || !ready || !st.text.trim()) return null;
    const fonts = stack(st.latin ? LATIN_KEY : SCRIPT_FONT_KEY);
    if (!fonts) return null;
    const size = 120;
    return layoutBlock(st.text.trim(), fonts, {
      size,
      spacing: size * (st.latin ? 0.02 : 0.08),
      lineHeight: st.cursive && !st.latin ? 1.75 : 1.4,
      align: 'center',
      maxWidth: 1300,
      cursive: st.cursive && !st.latin,
      seed: st.text.length,
      cursiveStyle: { pen: st.pen },
    });
  }, [st.kind, st.text, st.latin, st.cursive, st.pen, ready, stack]);

  const pad = R;
  let cw = 0;
  let ch = 0;
  let content: React.ReactNode = null;
  if (st.kind === 'seal' && sigil) {
    cw = ch = 900;
    const ringW = STROKE[st.stroke] * 0.9;
    content = (
      <>
        {st.ring && (
          <>
            <circle cx={450} cy={450} r={440 - ringW / 2} fill="none" stroke={ink} strokeWidth={ringW} />
            <circle cx={450} cy={450} r={440 - ringW * 2.6} fill="none" stroke={ink} strokeWidth={ringW * 0.45} />
          </>
        )}
        <SigilRenderer
          result={sigil}
          style={{ ...plainSealStyle(ink, STROKE[st.stroke]), glow: 0 }}
          animate={false}
          staticId="sticker-sigil"
          x={st.ring ? 40 : -60}
          y={st.ring ? 40 : -60}
          width={st.ring ? 820 : 1020}
          height={st.ring ? 820 : 1020}
        />
      </>
    );
  } else if (st.kind === 'text' && block) {
    const scale = Math.min(1, 1300 / block.width);
    cw = block.width * scale;
    ch = block.height * scale;
    // Thicken thin hairlines a little so the border hugs them nicely.
    const thicken = st.stroke === 'thin' ? 0 : st.stroke === 'mid' ? 2.5 : 5;
    content = (
      <g transform={`scale(${scale})`} fill={ink} stroke={thicken ? ink : 'none'} strokeWidth={thicken / scale} strokeLinejoin="round">
        <path d={block.d} />
        {block.connectors && <path d={block.connectors} />}
        {block.ornament && <path d={block.ornament} fillRule="evenodd" />}
      </g>
    );
  }
  // Square: the longer side wins. Rectangle: hugs the content, never narrower than 3:2.
  let VW = cw + pad * 2;
  let VH = ch + pad * 2;
  if (st.shape === 'square') VW = VH = Math.max(VW, VH);
  else if (VW < VH * 1.5) VW = VH * 1.5;
  const ox = (VW - cw) / 2;
  const oy = (VH - ch) / 2;
  const has = !!content;
  const corner = st.rounded ? Math.min(VW, VH) * 0.06 : 0;
  const frameInset = Math.min(VW, VH) * 0.035;

  const fileBase = `cikartma-${slugify(st.kind === 'seal' ? st.name || 'muhur' : st.text.slice(0, 24) || 'yazi')}`;

  const serialize = (el: SVGSVGElement, w: number, h: number) => new XMLSerializer().serializeToString(el).replace(/^<svg /, `<svg width="${w}" height="${h}" `);

  const downloadOne = async () => {
    if (!svgRef.current) return;
    setBusy('one');
    try {
      const long = 1600;
      const k = long / Math.max(VW, VH);
      const w = Math.round(VW * k);
      const h = Math.round(VH * k);
      triggerDownload(await svgToPngBlob(serialize(svgRef.current, w, h), w, h), `${fileBase}.png`);
      notify('Çıkartma indirildi');
    } finally {
      setBusy(null);
    }
  };

  /** A4 at 300 dpi, six copies, white page — ready for sticker paper. */
  const downloadSheet = async () => {
    if (!svgRef.current) return;
    setBusy('sheet');
    try {
      const W = 2480;
      const H = 3508;
      const cols = 2;
      const rows = 3;
      const cellW = (W - 240) / cols;
      const cellH = (H - 240) / rows;
      const k = Math.min((cellW - 80) / VW, (cellH - 80) / VH);
      const inner = svgRef.current.innerHTML;
      const uses = Array.from({ length: cols * rows }, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = 120 + c * cellW + (cellW - VW * k) / 2;
        const y = 120 + r * cellH + (cellH - VH * k) / 2;
        return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(4)})">${i === 0 ? `<g id="st">${inner}</g>` : '<use href="#st"/>'}</g>`;
      }).join('');
      const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${st.inverted ? '#ffffff' : '#ffffff'}"/>${uses}</svg>`;
      triggerDownload(await svgToPngBlob(sheet, W, H), `${fileBase}-a4.png`);
      notify('A4 baskı sayfası indirildi · 6 adet');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="panel min-w-0 space-y-4 p-5">
        <div>
          <p className="label mb-2">Ne olsun?</p>
          <Chips
            value={st.kind}
            options={[
              ['seal', 'Mühür'],
              ['text', 'Yazı'],
            ]}
            onChange={(kind) => set({ kind })}
          />
        </div>

        {st.kind === 'seal' ? (
          <>
            <div>
              <label htmlFor="st-name" className="label mb-1.5 block">
                İsim
              </label>
              <input id="st-name" className="field" value={st.name} maxLength={40} placeholder="Mührün ismi" onChange={(e) => set({ name: e.target.value })} autoComplete="off" />
            </div>
            <div>
              <p className="label mb-2">Kare</p>
              <PlanetPicker value={st.planet} onChange={(planet) => set({ planet })} />
              <p className="mt-1 font-serif text-sm italic text-mute">
                {KAMEAS[st.planet].glyph} {KAMEAS[st.planet].name}
              </p>
            </div>
            <button className="chip" data-active={st.ring} onClick={() => set({ ring: !st.ring })}>
              Çevresinde halka
            </button>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="st-text" className="label mb-1.5 block">
                Yazı
              </label>
              <textarea id="st-text" className="field min-h-24 resize-y" value={st.text} maxLength={120} placeholder="Kısa bir söz, bir isim…" onChange={(e) => set({ text: e.target.value })} />
              <p className="mt-1 font-serif text-xs italic text-mute">Kısa yazılar en güzel çıkartmayı verir. Yeni satır için Enter.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Chips
                value={st.latin ? 'latin' : 'runic'}
                options={[
                  ['runic', 'Runik'],
                  ['latin', 'Latin'],
                ]}
                onChange={(v) => set({ latin: v === 'latin' })}
              />
              {!st.latin && (
                <button className="chip flex items-center gap-1.5" data-active={st.cursive} onClick={() => set({ cursive: !st.cursive })}>
                  <Feather size={12} /> El yazısı
                </button>
              )}
              {!st.latin && st.cursive && <PenSelect value={st.pen} onChange={(pen) => set({ pen })} />}
            </div>
          </>
        )}

        <div className="border-t border-gold/15 pt-4">
          <p className="label mb-2">Biçim</p>
          <div className="flex flex-wrap gap-2">
            <Chips
              value={st.shape}
              options={[
                ['square', 'Kare'],
                ['rect', 'Dikdörtgen'],
              ]}
              onChange={(shape) => set({ shape })}
            />
            <button className="chip" data-active={st.rounded} onClick={() => set({ rounded: !st.rounded })}>
              Yuvarlak köşe
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="label mb-2">Çizgi</p>
            <Chips value={st.stroke} options={(['thin', 'mid', 'bold'] as Weight[]).map((w) => [w, WEIGHT_LABEL[w]])} onChange={(stroke) => set({ stroke })} />
          </div>
          <div>
            <p className="label mb-2">Kenar boşluğu</p>
            <Chips value={st.border} options={(['thin', 'mid', 'bold'] as Weight[]).map((w) => [w, WEIGHT_LABEL[w]])} onChange={(border) => set({ border })} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chips
            value={st.inverted ? 'white' : 'black'}
            options={[
              ['black', 'Beyaz zemin'],
              ['white', 'Siyah zemin'],
            ]}
            onChange={(v) => set({ inverted: v === 'white' })}
          />
          <button className="chip flex items-center gap-1.5" data-active={st.cutLine} onClick={() => set({ cutLine: !st.cutLine })}>
            <Scissors size={12} /> İnce çerçeve
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-gold/15 pt-4">
          <button className="btn btn-primary px-2 text-[0.6rem]" disabled={!has || busy !== null} onClick={() => void downloadOne()}>
            <Download size={14} /> {busy === 'one' ? 'Hazırlanıyor…' : 'Çıkartma (PNG)'}
          </button>
          <button className="btn px-2 text-[0.6rem]" disabled={!has || busy !== null} onClick={() => void downloadSheet()}>
            <FileImage size={14} /> {busy === 'sheet' ? 'Hazırlanıyor…' : 'A4 sayfa · 6 adet'}
          </button>
        </div>
        <p className="font-serif text-xs italic text-mute">A4 sayfası çıkartma kâğıdına basmak için; çıkartmaların arasında kesmeye yetecek boşluk var.</p>
      </section>

      <section className="min-w-0">
        <div
          className="flex aspect-square items-center justify-center border border-gold/15 p-6"
          style={{
            backgroundColor: '#3a3631',
            backgroundImage: 'linear-gradient(45deg,#2e2b27 25%,transparent 25%,transparent 75%,#2e2b27 75%),linear-gradient(45deg,#2e2b27 25%,transparent 25%,transparent 75%,#2e2b27 75%)',
            backgroundSize: '28px 28px',
            backgroundPosition: '0 0,14px 14px',
          }}
        >
          {has ? (
            <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${VW.toFixed(1)} ${VH.toFixed(1)}`} className="max-h-full w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)]" role="img" aria-label="Çıkartma önizlemesi">
              <rect width={VW} height={VH} rx={corner} fill={paper} />
              {st.cutLine && (
                <rect
                  x={frameInset}
                  y={frameInset}
                  width={VW - frameInset * 2}
                  height={VH - frameInset * 2}
                  rx={corner ? Math.max(0, corner - frameInset) : 0}
                  fill="none"
                  stroke={ink}
                  strokeWidth={Math.max(3, Math.min(VW, VH) * 0.006)}
                />
              )}
              <g transform={`translate(${ox.toFixed(1)} ${oy.toFixed(1)})`}>{content}</g>
            </svg>
          ) : (
            <p className="text-center font-serif text-lg italic text-ivory/70">{st.kind === 'seal' ? 'Bir isim yaz, mühür çıkartmaya dönüşsün.' : 'Bir şeyler yaz, yazı çıkartmaya dönüşsün.'}</p>
          )}
        </div>
      </section>
    </div>
  );
}
