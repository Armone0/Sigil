import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Grid3x3, PenTool } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SigilRenderer } from '../components/SigilRenderer';
import { DEFAULT_STYLE } from '../engine/ornaments';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import type { PlanetId } from '../types/sigil';

const SHOWCASE: { name: string; planet: PlanetId }[] = [
  { name: 'Hecate', planet: 'saturn' },
  { name: 'Hermes', planet: 'mercury' },
  { name: 'Selene', planet: 'moon' },
  { name: 'Orpheus', planet: 'sun' },
  { name: 'Ishtar', planet: 'venus' },
];

interface Props {
  onStart: () => void;
  onGrimoire: () => void;
}

export function Home({ onStart, onGrimoire }: Props) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % SHOWCASE.length), 7000);
    return () => clearInterval(id);
  }, []);
  const sample = SHOWCASE[i];
  const result = useMemo(() => generateSigil(sample.name, defaultSettings(sample.planet)), [sample]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-5 pb-20 pt-8 sm:pt-12">
      <motion.p lang="la" className="label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2, duration: 1 }}>
        Liber Sigillorum · Anno MMXXVI
      </motion.p>

      <motion.h1
        className="gold-text mt-4 text-center font-display text-[2.6rem] leading-none tracking-[0.12em] sm:text-7xl"
        initial={{ opacity: 0, letterSpacing: '0.4em' }}
        animate={{ opacity: 1, letterSpacing: '0.12em' }}
        transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
      >
        SIGIL FORGE
      </motion.h1>
      <motion.p
        className="mt-4 text-center font-serif text-xl italic text-ivory/85 sm:text-2xl"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 1 }}
      >
        “Her isim bir mühür saklar.”
      </motion.p>

      <div className="relative my-6 aspect-square w-full max-w-[min(88vw,30rem)] sm:my-10">
        <div className="absolute inset-[12%] rounded-full bg-gold/10 blur-3xl" />
        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key={sample.name}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 0.96, rotate: -4 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(6px)' }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
            >
              <SigilRenderer
                result={result}
                style={{ ...DEFAULT_STYLE, showNumbers: true, glow: 0.8, strokeWidth: 5.5 }}
                animate
                duration={3.2}
                delay={0.3}
                className="h-full w-full"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {result && (
          <motion.p
            key={sample.name}
            className="font-display text-[0.65rem] tracking-[0.3em] text-mute uppercase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {result.normalized} <span className="text-gold">{result.kamea.glyph}</span> {result.sequence.join(' → ')}
          </motion.p>
        )}
      </AnimatePresence>

      <p className="mt-6 max-w-md text-center font-serif text-lg text-ivory/75">
        İsminin içine gizlenmiş geometrik sembolü keşfet.
      </p>

      <motion.button
        onClick={onStart}
        className="btn btn-primary mt-8 px-8 py-4 text-[0.75rem]"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        Mührünü oluştur
      </motion.button>

      <div className="divider mt-20 w-full max-w-3xl" />

      <section className="mt-12 grid w-full max-w-5xl gap-4 sm:grid-cols-3">
        {[
          {
            Icon: Grid3x3,
            title: 'Yedi Kamea',
            text: 'Satürn, Jüpiter, Mars, Güneş, Venüs, Merkür ve Ay — her kare kendi numerolojisi, indirgeme kuralı ve karakteriyle.',
          },
          {
            Icon: PenTool,
            title: 'Editör',
            text: 'Çizgileri, kavisleri, halkaları ve kutsal figürleri yeniden şekillendir. Pentagram, heksagram ve nokta halkaları ekle. Her adımı geri al.',
          },
          {
            Icon: BookOpen,
            title: 'Grimoire',
            text: 'Mühürlerinin kişisel arşivi — isimlendirilmiş, açıklanmış, etiketlenmiş ve bu tarayıcıda saklanan.',
            onClick: onGrimoire,
          },
        ].map(({ Icon, title, text, onClick }) => (
          <motion.div
            key={title}
            className={`panel panel-corners p-6 ${onClick ? 'cursor-pointer transition-colors hover:border-gold/50' : ''}`}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            onClick={onClick}
          >
            <Icon className="text-gold" size={22} strokeWidth={1.2} />
            <h3 className="mt-4 font-display text-xs tracking-[0.3em] text-ivory uppercase">{title}</h3>
            <p className="mt-2 font-serif text-base leading-relaxed text-mute">{text}</p>
          </motion.div>
        ))}
      </section>

      <footer className="mt-20 text-center">
        <p lang="la" className="label">Ex nomine sigillum</p>
        <p className="mt-2 font-serif text-sm italic text-mute/70">Tefekkür ve sanat için yapıldı. Hiçbir veri bir yere gönderilmez — mühürlerin bu tarayıcıda kalır.</p>
      </footer>
    </div>
  );
}
