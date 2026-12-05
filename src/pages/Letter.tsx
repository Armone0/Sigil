import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Download, Feather, KeyRound, Link2, Lock, MailOpen, Play, Send, Share2, SquareDashed, Stamp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LetterSheet, formatDate, plainSealStyle, sealName } from '../components/LetterSheet';
import { PlanetPicker } from '../components/PlanetPicker';
import { PenSelect } from '../components/PenSelect';
import { SigilRenderer } from '../components/SigilRenderer';
import { NeedsPassword, WrongPassword, decodeLetter, encodeLetter, extractCode, isEncrypted, letterLink, type Letter as LetterData } from '../engine/letterCodec';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import { SCRIPT_FONT_KEY, useFonts } from '../hooks/useFonts';
import { useLocalStorage } from '../hooks/useLocalStorage';

const LATIN_KEY = 'builtin:cormorant';

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DRAFT: LetterData = {
  to: '',
  from: '',
  subject: '',
  body: '',
  date: today(),
  planet: 'saturn',
  cursive: true,
  paper: 'leather',
  initial: true,
  pen: 'mono',
};

interface Props {
  notify: (msg: string) => void;
}

/** Mektup — write a letter in the runic alphabet, seal it, send the code; the receiver opens and decodes it here. */
export function Letter({ notify }: Props) {
  const [tab, setTab] = useState<'write' | 'read'>(() => (window.location.hash.includes('m=') ? 'read' : 'write'));
  const incoming = useMemo(() => extractCode(decodeURIComponent(window.location.hash)), []);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <div className="text-center">
        <p className="label">Beşinci Bölüm</p>
        <h1 className="gold-text mt-2 font-display text-4xl tracking-[0.2em] sm:text-5xl">MEKTUP</h1>
        <p className="mt-2 font-serif text-lg italic text-mute">Kendi alfabenle yaz, mühürle, gönder. Karşı taraf burada açsın.</p>
      </div>

      <div className="mx-auto mt-8 flex max-w-sm border border-gold/20">
        {(
          [
            ['write', 'Yaz', Feather],
            ['read', 'Oku', MailOpen],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`relative flex flex-1 items-center justify-center gap-2 py-3 font-display text-[0.65rem] tracking-[0.3em] uppercase transition-colors ${
              tab === id ? 'text-gold' : 'text-mute hover:text-ivory'
            }`}
          >
            {tab === id && <motion.span layoutId="letter-tab" className="absolute inset-0 bg-gold/10" />}
            <Icon size={14} className="relative" /> <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          {tab === 'write' ? <Compose notify={notify} /> : <Reader notify={notify} initialCode={incoming} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Compose
// ─────────────────────────────────────────────────────────────

function Compose({ notify }: Props) {
  const fonts = useFonts();
  const [draft, setDraft] = useLocalStorage<LetterData>('sigil-forge:letter-draft:v1', DRAFT, (raw) => ({ ...DRAFT, ...(raw as Partial<LetterData>), date: today() }));
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [latin, setLatin] = useState(false);
  const [replay, setReplay] = useState(0);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<LetterData>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setCode(null);
  };
  const empty = !draft.body.trim() && !draft.subject.trim();

  const seal = async () => {
    if (empty) return notify('Önce bir şeyler yaz');
    if (usePassword && password.length < 4) return notify('Şifre en az 4 karakter olsun');
    setBusy(true);
    try {
      setCode(await encodeLetter({ ...draft, date: today() }, usePassword ? password : undefined));
    } catch {
      notify('Mektup mühürlenemedi');
    } finally {
      setBusy(false);
    }
  };

  const copy = async (what: 'code' | 'link') => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(what === 'code' ? code : letterLink(code));
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      notify('Kopyalanamadı — kodu elle seç');
    }
  };

  const share = async () => {
    if (!code) return;
    const text = `${draft.to ? `${draft.to}, ` : ''}sana mühürlü bir mektup var ✉\nAçmak için: ${letterLink(code)}\n\nya da bu kodu Sigil Forge › Mektup › Oku'ya yapıştır:\n${code}${usePassword ? '\n\n(Şifreyi ayrıca söyleyeceğim.)' : ''}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Mühürlü mektup', text });
      else {
        await navigator.clipboard.writeText(text);
        notify('Mesaj kopyalandı — istediğin yere yapıştır');
      }
    } catch {
      /* user cancelled */
    }
  };

  const png = async () => {
    try {
      const { downloadLetterPng } = await import('../engine/svgExporter');
      await downloadLetterPng(draft, latin ? LATIN_KEY : SCRIPT_FONT_KEY, fonts);
      notify('Mektup görseli indirildi');
    } catch {
      notify('Görsel oluşturulamadı');
    }
  };

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <section className="panel min-w-0 space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3">
          <Field id="l-to" label="Kime" value={draft.to} onChange={(to) => set({ to })} placeholder="Alıcının adı" />
          <Field id="l-from" label="Kimden" value={draft.from} onChange={(from) => set({ from })} placeholder="Senin adın" />
        </div>
        <p className="-mt-2 font-serif text-sm italic text-mute">Mühür, “Kimden” kısmındaki isimden oluşturulur.</p>
        <Field id="l-subject" label="Konu" value={draft.subject} onChange={(subject) => set({ subject })} placeholder="Mektubun konusu" />
        <div>
          <label htmlFor="l-body" className="label mb-1.5 block">
            Mektup
          </label>
          <textarea
            id="l-body"
            className="field min-h-48 resize-y leading-relaxed"
            value={draft.body}
            maxLength={3000}
            onChange={(e) => set({ body: e.target.value })}
            placeholder="Yazdıkların runik alfabeyle çizilecek…"
          />
          <p className="mt-1 text-right font-serif text-xs text-mute">{draft.body.length} / 3000</p>
        </div>
        <div>
          <p className="label mb-2">Mührün gezegeni</p>
          <PlanetPicker value={draft.planet} onChange={(planet) => set({ planet })} />
        </div>
        <div>
          <p className="label mb-2">Kâğıt</p>
          <div className="flex gap-2">
            {(
              [
                ['leather', 'Siyah deri'],
                ['parchment', 'Yanık parşömen'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} className="chip" data-active={draft.paper === v} onClick={() => set({ paper: v })}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="chip flex items-center gap-1.5" data-active={draft.cursive} onClick={() => set({ cursive: !draft.cursive })}>
            <Feather size={12} /> El yazısı
          </button>
          <button className="chip flex items-center gap-1.5" data-active={draft.initial} onClick={() => set({ initial: !draft.initial })}>
            <SquareDashed size={12} /> Süslü baş harf
          </button>
          {draft.cursive && <PenSelect value={draft.pen ?? 'mono'} onChange={(pen) => set({ pen })} />}
          <button className="chip flex items-center gap-1.5" data-active={usePassword} onClick={() => { setUsePassword(!usePassword); setCode(null); }}>
            <Lock size={12} /> Şifreli
          </button>
        </div>
        {usePassword && (
          <div>
            <Field id="l-pass" label="Şifre (karşı tarafa ayrıca söyle)" value={password} onChange={(v) => { setPassword(v); setCode(null); }} type="password" />
            <p className="mt-1 font-serif text-sm italic text-mute">Şifreli mektup, şifreyi bilmeyen biri tarafından açılamaz. Şifreyi unutursan mektup da kaybolur.</p>
          </div>
        )}
        <button className="btn btn-primary w-full py-4" disabled={busy || empty} onClick={() => void seal()}>
          <Stamp size={16} /> {busy ? 'Mühürleniyor…' : 'Mektubu mühürle'}
        </button>

        <AnimatePresence>
          {code && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="space-y-3 border border-gold/40 bg-gold/5 p-4">
                <p className="font-serif text-base text-ivory/90">
                  Mühür basıldı. Bağlantıyı ya da kodu gönder; karşı taraf <span className="text-gold">Mektup › Oku</span> kısmına yapıştırınca açılır.
                </p>
                <textarea readOnly value={code} onFocus={(e) => e.target.select()} className="field h-20 resize-none break-all font-mono text-[0.7rem] text-gold/80" aria-label="Mektup kodu" />
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn btn-primary px-2 text-[0.58rem]" onClick={() => void share()}>
                    <Share2 size={14} /> Paylaş
                  </button>
                  <button className="btn px-2 text-[0.58rem]" onClick={() => void copy('link')}>
                    {copied === 'link' ? <Check size={14} /> : <Link2 size={14} />} {copied === 'link' ? 'Kopyalandı' : 'Bağlantı'}
                  </button>
                  <button className="btn px-2 text-[0.58rem]" onClick={() => void copy('code')}>
                    {copied === 'code' ? <Check size={14} /> : <Copy size={14} />} {copied === 'code' ? 'Kopyalandı' : 'Kod'}
                  </button>
                  <button className="btn px-2 text-[0.58rem]" onClick={() => void png()}>
                    <Download size={14} /> Görsel
                  </button>
                </div>
                <p className="font-serif text-xs italic text-mute">Görsel sadece göstermelik; açılabilmesi için kod ya da bağlantı da gitmeli.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section className="min-w-0">
        <div className="mb-2 flex items-center justify-between">
          <p className="label">Önizleme</p>
          <div className="flex gap-2">
            <button className="chip flex items-center gap-1.5" onClick={() => setReplay((r) => r + 1)}>
              <Play size={11} /> Yazılışı izle
            </button>
            <button className="chip" data-active={latin} onClick={() => setLatin(!latin)}>
              {latin ? 'Runik göster' : 'Latin harfleriyle'}
            </button>
          </div>
        </div>
        <div className="lg:sticky lg:top-24">
          <LetterSheet key={replay} animate={replay > 0} letter={{ ...draft, date: today() }} fontKey={latin ? LATIN_KEY : SCRIPT_FONT_KEY} plain={latin} className="w-full shadow-[0_0_60px_-20px_rgba(198,164,92,0.4)]" idPrefix="compose" />
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Reader
// ─────────────────────────────────────────────────────────────

type Stage = 'input' | 'sealed' | 'open';

function Reader({ notify, initialCode }: Props & { initialCode: string | null }) {
  const [input, setInput] = useState(initialCode ?? '');
  const [password, setPassword] = useState('');
  const [needPass, setNeedPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [letter, setLetter] = useState<LetterData | null>(null);
  const [stage, setStage] = useState<Stage>('input');
  const [latin, setLatin] = useState(false);
  const [breaking, setBreaking] = useState(false);

  const breakSeal = () => {
    if (breaking) return;
    setBreaking(true);
    setTimeout(() => {
      setStage('open');
      setBreaking(false);
    }, 2100);
  };

  const open = async (text = input) => {
    setError(null);
    const code = extractCode(text);
    if (!code) {
      setError('Burada bir mektup kodu bulamadım. SF ile başlayan kodu ya da bağlantıyı yapıştır.');
      return;
    }
    if (isEncrypted(code) && !password) {
      setNeedPass(true);
      return;
    }
    try {
      const l = await decodeLetter(code, password || undefined);
      setLetter(l);
      setLatin(false);
      setStage('sealed');
      if (window.location.hash.includes('m=')) history.replaceState(null, '', '#letter');
    } catch (e) {
      if (e instanceof NeedsPassword) setNeedPass(true);
      else if (e instanceof WrongPassword) setError('Şifre yanlış.');
      else setError(e instanceof Error ? e.message : 'Mektup açılamadı.');
    }
  };

  useEffect(() => {
    if (initialCode) void open(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seal = useMemo(() => {
    if (!letter) return null;
    return generateSigil(sealName(letter), defaultSettings(letter.planet));
  }, [letter]);

  return (
    <div className="mx-auto mt-8 max-w-3xl">
      <AnimatePresence mode="wait">
        {stage === 'input' && (
          <motion.section key="in" className="panel panel-corners space-y-4 p-5" exit={{ opacity: 0, y: -10 }}>
            <label htmlFor="l-code" className="label block">
              Gelen mektubu yapıştır
            </label>
            <textarea
              id="l-code"
              className="field min-h-32 resize-y font-mono text-xs"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError(null);
              }}
              placeholder="Bağlantıyı, kodu (SF1…) ya da gelen mesajın tamamını yapıştırabilirsin."
            />
            {needPass && (
              <div>
                <label htmlFor="l-unlock" className="label mb-1.5 flex items-center gap-2">
                  <KeyRound size={13} /> Bu mektup şifreli
                </label>
                <input id="l-unlock" type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void open()} autoFocus />
              </div>
            )}
            {error && <p className="font-serif text-base italic text-[#d9907a]">{error}</p>}
            <button className="btn btn-primary w-full py-4" onClick={() => void open()} disabled={!input.trim()}>
              <Send size={15} /> Mektubu aç
            </button>
          </motion.section>
        )}

        {stage === 'sealed' && letter && seal && (
          <motion.section key="sealed" className="flex flex-col items-center text-center" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <p className="label">Mühürlü bir mektup geldi</p>
            <p className="mt-2 font-serif text-lg italic text-mute">
              {letter.date && formatDate(letter.date)}
            </p>
            <motion.button
              onClick={breakSeal}
              className="group relative mt-6 w-[min(80vw,22rem)]"
              whileHover={breaking ? undefined : { scale: 1.03 }}
              whileTap={breaking ? undefined : { scale: 0.97 }}
              animate={breaking ? { scale: [1, 0.94, 1.32], rotate: [0, -4, 12], opacity: [1, 1, 0], filter: ['blur(0px)', 'blur(0px)', 'blur(8px)'] } : { scale: 1, rotate: 0, opacity: 1 }}
              transition={breaking ? { duration: 2.2, times: [0, 0.3, 1], ease: 'easeInOut' } : { duration: 0.3 }}
              aria-label="Mührü kır ve mektubu aç"
            >
              <div className="absolute inset-[12%] rounded-full bg-gold/15 blur-3xl transition-opacity group-hover:opacity-100" />
              {breaking && (
                <motion.div
                  className="absolute inset-0 rounded-full"
                  style={{ background: 'radial-gradient(circle, rgba(246,231,184,0.65), rgba(198,164,92,0.15) 45%, transparent 70%)' }}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: [0, 1, 0], scale: [0.4, 1.1, 1.8] }}
                  transition={{ duration: 2.2, times: [0, 0.4, 1] }}
                />
              )}
              <SigilRenderer
                result={seal}
                style={{ ...plainSealStyle('#C6A45C', 11), glow: 0.9 }}
                animate
                className="relative w-full"
              />
            </motion.button>
            <button className="btn btn-primary mt-8 px-8" disabled={breaking} onClick={breakSeal}>
              <Stamp size={15} /> Mührü kır
            </button>
            <button className="label mt-6 hover:text-gold" onClick={() => setStage('input')}>
              ← Başka bir mektup
            </button>
          </motion.section>
        )}

        {stage === 'open' && letter && (
          <motion.section key="open" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <button className="label hover:text-gold" onClick={() => setStage('input')}>
                ← Başka bir mektup
              </button>
              <button className={`btn px-4 py-2.5 text-[0.6rem] ${latin ? '' : 'btn-primary'}`} onClick={() => setLatin(!latin)}>
                {latin ? 'Runik haline dön' : 'Çöz · Latin harfleriyle oku'}
              </button>
            </div>
            <motion.div
              initial={{ clipPath: 'inset(0 0 100% 0)', filter: 'blur(6px)', y: 24, opacity: 0.4 }}
              animate={{ clipPath: 'inset(0 0 0% 0)', filter: 'blur(0px)', y: 0, opacity: 1 }}
              transition={{ duration: 3.4, ease: [0.25, 0.8, 0.3, 1] }}
              className="relative"
            >
              <AnimatePresence mode="wait">
                <motion.div key={latin ? 'lat' : 'run'} initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.5 }}>
                  <LetterSheet letter={letter} fontKey={latin ? LATIN_KEY : SCRIPT_FONT_KEY} plain={latin} animate className="w-full shadow-[0_0_80px_-20px_rgba(198,164,92,0.45)]" idPrefix={latin ? 'rl' : 'rr'} />
                </motion.div>
              </AnimatePresence>
            </motion.div>
            {latin && (
              <div className="panel mt-4 p-5">
                <p className="label">Düz metin</p>
                <p className="mt-2 whitespace-pre-wrap font-serif text-lg leading-relaxed text-ivory/90">
                  {letter.subject && <span className="block font-display text-sm tracking-[0.15em] text-gold">{letter.subject}</span>}
                  {letter.body}
                </p>
                <button
                  className="label mt-3 flex items-center gap-1.5 hover:text-gold"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(`${letter.subject}\n\n${letter.body}\n\n— ${letter.from}`)
                      .then(() => notify('Metin kopyalandı'))
                      .catch(() => notify('Kopyalanamadı'))
                  }
                >
                  <Copy size={12} /> Metni kopyala
                </button>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function Field({ id, label, value, onChange, placeholder, type = 'text' }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="label mb-1.5 block truncate">
        {label}
      </label>
      <input id={id} type={type} className="field" value={value} maxLength={80} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </div>
  );
}
