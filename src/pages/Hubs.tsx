import { AnimatePresence, motion } from 'framer-motion';
import { Feather, Flame, Heart, PenTool, StickyNote, Sunrise } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { StickerMaker } from '../components/StickerMaker';
import { SubTabs } from '../components/SubTabs';
import { hashParam, setHashParam } from '../hooks/useHashRoute';
import type { SigilSettings, SigilStyle } from '../types/sigil';
import { BirthSeal, PairSeal } from './Special';

type ForgeMode = 'single' | 'pair' | 'birth';
type WriteMode = 'workshop' | 'sticker';

function Header({ eyebrow, title, line }: { eyebrow: string; title: string; line: string }) {
  return (
    <div className="text-center">
      <p className="label">{eyebrow}</p>
      <h1 className="gold-text mt-2 font-display text-4xl tracking-[0.2em] sm:text-5xl">{title}</h1>
      <p className="mt-2 font-serif text-lg italic text-mute">{line}</p>
    </div>
  );
}

const fade = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.3 } };

/** Mühür: one name, two names, or the hour you were born — the same forge, three ways in. */
export function ForgeHub({
  single,
  notify,
  onOpen,
  lastName,
  onShowLast,
  onEditLast,
}: {
  single: ReactNode;
  notify: (m: string) => void;
  onOpen: (name: string, settings: SigilSettings, style: SigilStyle) => void;
  lastName: string | null;
  onShowLast: () => void;
  onEditLast: () => void;
}) {
  const [mode, setMode] = useState<ForgeMode>(() => {
    const m = hashParam('mode');
    return m === 'pair' || m === 'birth' ? m : 'single';
  });
  const change = (m: ForgeMode) => {
    setMode(m);
    setHashParam('forge', 'mode', m === 'single' ? null : m);
  };

  return (
    <div>
      <div className="mx-auto max-w-6xl space-y-3 px-4 pt-6 sm:px-6">
        <SubTabs
          id="forge"
          value={mode}
          onChange={change}
          tabs={[
            ['single', 'Tek isim', Flame],
            ['pair', 'Çift', Heart],
            ['birth', 'Doğum anı', Sunrise],
          ]}
        />
        {lastName && (
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-serif text-sm text-mute">
            <span>
              Son mührün: <span className="text-gold">{lastName}</span>
            </span>
            <button className="label hover:text-gold" onClick={onShowLast}>
              Göster
            </button>
            <button className="label flex items-center gap-1 hover:text-gold" onClick={onEditLast}>
              <PenTool size={11} /> Düzenle
            </button>
          </p>
        )}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={mode} {...fade}>
          {mode === 'single' && single}
          {mode === 'pair' && (
            <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
              <Header eyebrow="İki isim · bir kare" title="ÇİFT MÜHÜR" line="İzlerinizin kesiştiği yerler, ikiye bölünebilen bir mühür." />
              <PairSeal notify={notify} onOpen={onOpen} />
            </div>
          )}
          {mode === 'birth' && (
            <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
              <Header eyebrow="Gezegen saati · ay evresi" title="DOĞUM ANI" line="Doğduğun saatin göğü mühre dönüşsün." />
              <BirthSeal notify={notify} onOpen={onOpen} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Yazı: the writing workshop and the sticker maker. */
export function WriteHub({ workshop, notify }: { workshop: ReactNode; notify: (m: string) => void }) {
  const [mode, setMode] = useState<WriteMode>(() => (hashParam('tab') === 'sticker' ? 'sticker' : 'workshop'));
  const change = (m: WriteMode) => {
    setMode(m);
    setHashParam('script', 'tab', m === 'workshop' ? null : m);
  };
  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <SubTabs
          id="write"
          value={mode}
          onChange={change}
          tabs={[
            ['workshop', 'Atölye', Feather],
            ['sticker', 'Çıkartma', StickyNote],
          ]}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={mode} {...fade}>
          {mode === 'workshop' ? (
            workshop
          ) : (
            <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
              <Header eyebrow="Siyah · beyaz" title="ÇIKARTMA" line="Mührün ya da yazın, kare ya da dikdörtgen bir çıkartmada." />
              <StickerMaker notify={notify} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
