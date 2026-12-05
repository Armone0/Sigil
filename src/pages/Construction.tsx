import { ArrowLeft, Check, Copy, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SaturnSquare } from '../components/SaturnSquare';
import { SigilRenderer } from '../components/SigilRenderer';
import { MAPPINGS, REDUCTIONS } from '../engine/numerology';
import { METHODS } from '../engine/sigilGenerator';
import type { SigilResult, SigilStyle } from '../types/sigil';

interface Props {
  result: SigilResult;
  style: SigilStyle;
  onBack: () => void;
}

export function Construction({ result, style, onBack }: Props) {
  const total = result.sequence.length;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [copied, setCopied] = useState(false);
  const g = result.geometry;

  // Map each sequence index → how many segments are drawn by then.
  const segAt = useMemo(() => {
    const out: number[] = [];
    let runs = 0;
    result.sequence.forEach((v, i) => {
      if (i > 0 && v !== result.sequence[i - 1]) runs++;
      out.push(runs);
    });
    return out;
  }, [result.sequence]);

  useEffect(() => {
    if (!playing) return;
    if (step >= total - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => s + 1), 1100);
    return () => clearTimeout(t);
  }, [playing, step, total]);

  const copyPath = async () => {
    try {
      await navigator.clipboard.writeText(g.pathD);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const m = MAPPINGS[result.settings.mapping];
  const current = result.letters[step];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10">
      <button onClick={onBack} className="label flex items-center gap-2 transition-colors hover:text-gold">
        <ArrowLeft size={14} /> Mühre dön
      </button>
      <div className="mt-4 text-center">
        <p className="label">Yapım aşamaları</p>
        <h1 className="gold-text mt-2 font-display text-3xl tracking-[0.2em] sm:text-5xl">{result.normalized}</h1>
      </div>

      {/* Stage */}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <div className="panel panel-corners min-w-0 p-3 sm:p-5">
          <SigilRenderer
            key={`c-${step}`}
            result={result}
            style={{ ...style, showGrid: true, showNumbers: true, ornaments: [], glow: 0.35 }}
            visibleSegments={segAt[step]}
            animate
            className="aspect-square w-full"
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="panel p-5">
            <div className="flex items-center justify-between">
              <p className="label">
                Adım {step + 1} / {total}
              </p>
              {current && (
                <p className="font-display text-sm tracking-[0.2em] text-ivory">
                  {current.char} → {current.raw}
                  {current.raw !== current.value && <span className="text-mute"> → {current.value}</span>}
                  <span className="ml-2 text-gold">
                    ({g.points[step].row + 1}, {g.points[step].col + 1})
                  </span>
                </p>
              )}
            </div>
            <div className="mx-auto mt-4 max-w-[18rem]">
              <SaturnSquare kamea={result.kamea} sequence={result.sequence} activeStep={step} animateIn={false} />
            </div>
            <div className="mt-5 flex items-center justify-center gap-2">
              <IconBtn label="Baştan başlat" onClick={() => { setStep(0); setPlaying(true); }}><RotateCcw size={16} /></IconBtn>
              <IconBtn label="Önceki" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }}><SkipBack size={16} /></IconBtn>
              <IconBtn label={playing ? 'Duraklat' : 'Oynat'} onClick={() => { if (step >= total - 1) setStep(0); setPlaying((p) => !p); }} primary>
                {playing ? <Pause size={16} /> : <Play size={16} />}
              </IconBtn>
              <IconBtn label="Sonraki" onClick={() => { setPlaying(false); setStep((s) => Math.min(total - 1, s + 1)); }}><SkipForward size={16} /></IconBtn>
            </div>
            <input
              type="range"
              min={0}
              max={total - 1}
              value={step}
              onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }}
              className="mt-3"
              aria-label="Yapım adımı"
            />
          </div>
        </div>
      </div>

      {/* Tables */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="panel min-w-0 p-5">
          <h2 className="label">I · Harf → sayı</h2>
          <p className="mt-1 font-serif text-sm italic text-mute">
            {m.label}: {m.description} İndirgeme — {REDUCTIONS[result.settings.reduction].description}
          </p>
          <div className="scrollbar-thin mt-4 overflow-x-auto">
            <table className="w-full min-w-[20rem] text-left">
              <thead>
                <tr className="label border-b border-gold/15">
                  <th className="py-2 pr-2 font-normal">#</th>
                  <th className="py-2 pr-2 font-normal">Harf</th>
                  <th className="py-2 pr-2 font-normal">Değer</th>
                  <th className="py-2 pr-2 font-normal">Karede</th>
                  <th className="py-2 font-normal">Hücre (s, k)</th>
                </tr>
              </thead>
              <tbody>
                {result.letters.map((l, i) => (
                  <tr
                    key={i}
                    onClick={() => { setPlaying(false); setStep(i); }}
                    className={`cursor-pointer border-b border-gold/5 font-display text-sm transition-colors ${i === step ? 'bg-gold/10 text-gold' : 'text-ivory/80 hover:bg-gold/5'}`}
                  >
                    <td className="py-1.5 pr-2 text-mute">{i + 1}</td>
                    <td className="py-1.5 pr-2">{l.char}</td>
                    <td className="py-1.5 pr-2">{l.raw}</td>
                    <td className="py-1.5 pr-2 text-gold">{l.value}</td>
                    <td className="py-1.5">
                      ({g.points[i].row + 1}, {g.points[i].col + 1})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel min-w-0 p-5">
          <h2 className="label">II · Birleştirilen koordinatlar</h2>
          <p className="mt-1 font-serif text-sm italic text-mute">
            {METHODS[result.settings.method].description} Tuval {g.size}×{g.size}; tekrar eden sayılar küçük bir halka oluşturur.
          </p>
          <ol className="mt-4 space-y-1 font-display text-xs tracking-wider text-ivory/80">
            {g.segments.map((s, i) => (
              <li key={i} className={i < segAt[step] ? 'text-gold' : ''}>
                {String(i + 1).padStart(2, '0')}. {s.from.value} ({Math.round(s.from.x)}, {Math.round(s.from.y)}) → {s.to.value} ({Math.round(s.to.x)}, {Math.round(s.to.y)})
              </li>
            ))}
            {g.segments.length === 0 && <li className="text-mute">Tek nokta — mühür kapalı bir daireden ibaret.</li>}
            {g.loops.map((l, i) => (
              <li key={`l${i}`} className="text-mute">
                ↺ {l.value} üzerinde halka ({l.count} kez tekrar)
              </li>
            ))}
          </ol>
          <div className="mt-5 flex items-center justify-between">
            <h3 className="label">III · SVG yolu</h3>
            <button onClick={copyPath} className="label flex items-center gap-1.5 transition-colors hover:text-gold">
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Kopyalandı' : 'Kopyala'}
            </button>
          </div>
          <pre className="scrollbar-thin mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all border border-gold/10 bg-ink/70 p-3 font-mono text-[0.7rem] leading-relaxed text-gold/80">
            {g.pathD.replace(/ (?=[LQC] )/g, '\n')}
          </pre>
        </section>
      </div>
    </div>
  );
}

function IconBtn({ children, onClick, label, primary }: { children: ReactNode; onClick: () => void; label: string; primary?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`btn h-11 w-11 p-0 ${primary ? 'btn-primary' : ''}`}>
      {children}
    </button>
  );
}
