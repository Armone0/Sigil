import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { SigilResult, SigilStyle } from '../types/sigil';
import { SaturnSquare } from './SaturnSquare';
import { SigilRenderer } from './SigilRenderer';

interface Props {
  result: SigilResult;
  style: SigilStyle;
  onComplete: () => void;
}

const STAGES = [
  { title: 'İsim çözümleniyor', ms: 1500 },
  { title: 'Harfler sayılara çevriliyor', ms: 1800 },
  { title: 'Sayılar kareye yerleştiriliyor', ms: 2000 },
  { title: 'Sayı dizisi birleştiriliyor', ms: 2300 },
  { title: 'Mühür açığa çıkıyor', ms: 1900 },
];

export function GenerationAnimation({ result, style, onComplete }: Props) {
  const [stage, setStage] = useState(0);
  const [step, setStep] = useState(0);
  const segCount = result.geometry.segments.length;

  useEffect(() => {
    if (stage >= STAGES.length) {
      onComplete();
      return;
    }
    const t = setTimeout(() => setStage((s) => s + 1), STAGES[stage].ms);
    return () => clearTimeout(t);
  }, [stage, onComplete]);

  // Inner step counters for stages that reveal one item at a time.
  useEffect(() => {
    setStep(0);
    if (stage !== 2 && stage !== 3) return;
    const total = stage === 2 ? result.sequence.length : segCount;
    if (total === 0) return;
    const every = (STAGES[stage].ms * 0.8) / total;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, total)), every);
    return () => clearInterval(id);
  }, [stage, result.sequence.length, segCount]);

  const k = result.kamea;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink/95 px-5 backdrop-blur"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
    >
      <div className="relative flex aspect-square w-[min(82vw,26rem)] items-center justify-center">
        {/* rotating ritual circle */}
        <motion.svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}>
          <circle cx="100" cy="100" r="98" fill="none" stroke="#C6A45C" strokeWidth="0.4" opacity="0.5" />
          <circle cx="100" cy="100" r="93" fill="none" stroke="#C6A45C" strokeWidth="0.2" opacity="0.5" strokeDasharray="1 3" />
          {Array.from({ length: 36 }, (_, i) => {
            const a = (i / 36) * Math.PI * 2;
            return <line key={i} x1={100 + 93 * Math.cos(a)} y1={100 + 93 * Math.sin(a)} x2={100 + 98 * Math.cos(a)} y2={100 + 98 * Math.sin(a)} stroke="#C6A45C" strokeWidth="0.3" opacity="0.6" />;
          })}
        </motion.svg>

        <div className="relative w-[78%]">
          <AnimatePresence mode="wait">
            {stage === 0 && (
              <motion.div key="s0" className="flex flex-wrap justify-center gap-x-2 gap-y-3" exit={{ opacity: 0, y: -10 }}>
                {[...result.normalized].map((ch, i) => (
                  <motion.span
                    key={i}
                    className="font-display text-3xl text-ivory sm:text-4xl"
                    initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{ delay: i * (1 / result.normalized.length), duration: 0.5 }}
                  >
                    {ch}
                  </motion.span>
                ))}
              </motion.div>
            )}
            {stage === 1 && (
              <motion.div key="s1" className="flex flex-wrap justify-center gap-x-3 gap-y-4" exit={{ opacity: 0, y: -10 }}>
                {result.letters.map((l, i) => (
                  <div key={i} className="flex flex-col items-center">
                    <span className="font-display text-xl text-mute sm:text-2xl">{l.char}</span>
                    <motion.span
                      className="font-display text-2xl text-gold sm:text-3xl"
                      initial={{ opacity: 0, scale: 1.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.15 + i * (1.1 / result.letters.length), duration: 0.4 }}
                    >
                      {l.value}
                    </motion.span>
                  </div>
                ))}
              </motion.div>
            )}
            {stage === 2 && (
              <motion.div key="s2" exit={{ opacity: 0 }} className="mx-auto w-[82%]">
                <SaturnSquare kamea={k} sequence={result.sequence} activeStep={Math.max(0, step - 1)} showOrder={false} />
              </motion.div>
            )}
            {stage >= 3 && (
              <motion.div key="s3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
                {stage === 3 ? (
                  <SigilRenderer
                    result={result}
                    style={{ ...style, borderStyle: 'none', ringCount: 0, ornaments: [], glow: 0.4, showNumbers: true }}
                    visibleSegments={step}
                    animate
                    bare
                    className="h-full w-full"
                  />
                ) : (
                  <motion.div initial={{ scale: 0.92, opacity: 0, filter: 'blur(8px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 1.2 }}>
                    <SigilRenderer result={result} style={{ ...style, showNumbers: false, showGrid: false, glow: 0.9 }} className="h-full w-full drop-shadow-[0_0_30px_rgba(198,164,92,0.35)]" />
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <ol className="mt-8 w-full max-w-sm space-y-2">
        {STAGES.map((s, i) => (
          <li key={s.title} className={`flex items-center gap-3 transition-all duration-700 ${i === stage ? 'opacity-100' : i < stage ? 'opacity-45' : 'opacity-15'}`}>
            <span className={`flex h-5 w-5 shrink-0 rotate-45 items-center justify-center border ${i <= stage ? 'border-gold' : 'border-mute'}`}>
              {i < stage && <span className="h-1.5 w-1.5 bg-gold" />}
              {i === stage && <motion.span className="h-1.5 w-1.5 bg-gold" animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 1.2, repeat: Infinity }} />}
            </span>
            <span className={`font-display text-[0.62rem] tracking-[0.25em] uppercase ${i === stage ? 'text-gold' : 'text-ivory'}`}>
              {['I', 'II', 'III', 'IV', 'V'][i]}. {s.title}
            </span>
          </li>
        ))}
      </ol>

      <button onClick={onComplete} className="label mt-8 transition-colors hover:text-gold">
        Ritüeli atla →
      </button>
    </motion.div>
  );
}
