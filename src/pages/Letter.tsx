import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Columns2,
  Copy,
  Download,
  Feather,
  Inbox,
  KeyRound,
  Link2,
  Lock,
  MailOpen,
  Play,
  QrCode,
  Reply,
  Send,
  Share2,
  SquareDashed,
  Stamp,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DatePicker, TimePicker } from '../components/DatePicker';
import { LetterSheet, formatDate, plainSealStyle, sealName } from '../components/LetterSheet';
import { SigilRenderer } from '../components/SigilRenderer';
import { PenSelect } from '../components/PenSelect';
import { PlanetPicker } from '../components/PlanetPicker';
import { SigilQr, qrFits } from '../components/SigilQr';
import { WaxSeal } from '../components/WaxSeal';
import { slugify, svgToPngBlob, triggerDownload } from '../engine/download';
import { NeedsPassword, WrongPassword, decodeLetter, encodeLetter, extractCode, isEncrypted, letterLink, type Letter as LetterData } from '../engine/letterCodec';
import { defaultSettings, generateSigil } from '../engine/sigilGenerator';
import { playSealCrack, unlockAudio } from '../engine/sounds';
import { SCRIPT_FONT_KEY, useFonts } from '../hooks/useFonts';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useMailbox, type MailItem } from '../hooks/useMailbox';

const LATIN_KEY = 'builtin:cormorant';

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "2026-12-24T20:00" (local, for <input type=datetime-local>) ⇄ ISO string. */
function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d} gün ${h} saat ${m} dakika`;
  if (h > 0) return `${h} saat ${m} dakika ${sec} saniye`;
  return `${m} dakika ${sec} saniye`;
}

function isLocked(letter: { unlockAt?: string }, now = Date.now()): boolean {
  return !!letter.unlockAt && Date.parse(letter.unlockAt) > now;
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

type Tab = 'write' | 'read' | 'box';
type Mailbox = ReturnType<typeof useMailbox>;

/** Mektup — write a letter in the runic alphabet, seal it, send the code; the receiver opens and decodes it here. */
export function Letter({ notify }: Props) {
  const [tab, setTab] = useState<Tab>(() => (window.location.hash.includes('m=') ? 'read' : 'write'));
  const [readRequest, setReadRequest] = useState<{ code: string | null; origin: 'paste' | 'sent' | 'received'; n: number }>(() => ({
    code: extractCode(decodeURIComponent(window.location.hash)),
    origin: 'paste',
    n: 0,
  }));
  const [sound, setSound] = useLocalStorage<boolean>('sigil-forge:sound:v1', false);
  const [reply, setReply] = useState<LetterData | null>(null);
  const mailbox = useMailbox();
  const unread = mailbox.items.filter((m) => m.direction === 'received' && !m.openedAt).length;

  const openFromBox = (item: MailItem) => {
    setReadRequest((r) => ({ code: item.code, origin: item.direction, n: r.n + 1 }));
    setTab('read');
  };

  const tabs: [Tab, string, typeof Feather][] = [
    ['write', 'Yaz', Feather],
    ['read', 'Oku', MailOpen],
    ['box', 'Kutu', Inbox],
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <div className="text-center">
        <p className="label">Beşinci Bölüm</p>
        <h1 className="gold-text mt-2 font-display text-4xl tracking-[0.2em] sm:text-5xl">MEKTUP</h1>
        <p className="mt-2 font-serif text-lg italic text-mute">Kendi alfabenle yaz, mühürle, gönder. Karşı taraf burada açsın.</p>
      </div>

      <div className="mx-auto mt-8 flex max-w-md items-stretch gap-2">
        <div className="flex flex-1 border border-gold/20">
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => {
                if (id === 'read' && tab !== 'read') setReadRequest((r) => ({ code: null, origin: 'paste', n: r.n + 1 }));
                setTab(id);
              }}
              className={`relative flex flex-1 items-center justify-center gap-2 py-3 font-display text-[0.65rem] tracking-[0.25em] uppercase transition-colors ${
                tab === id ? 'text-gold' : 'text-mute hover:text-ivory'
              }`}
            >
              {tab === id && <motion.span layoutId="letter-tab" className="absolute inset-0 bg-gold/10" />}
              <Icon size={14} className="relative" /> <span className="relative">{label}</span>
              {id === 'box' && unread > 0 && (
                <span className="relative min-w-4 rounded-full bg-[#a8241a] px-1 text-[0.55rem] tracking-normal text-ivory">{unread}</span>
              )}
            </button>
          ))}
        </div>
        <button
          className={`flex w-12 items-center justify-center border transition-colors ${sound ? 'border-gold/60 text-gold' : 'border-gold/20 text-mute hover:text-ivory'}`}
          onClick={() => {
            unlockAudio();
            setSound(!sound);
            notify(sound ? 'Sesler kapalı' : 'Sesler açık');
          }}
          aria-label={sound ? 'Sesleri kapat' : 'Sesleri aç'}
          title={sound ? 'Sesleri kapat' : 'Sesleri aç'}
        >
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab === 'read' ? `read-${readRequest.n}` : tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          {tab === 'write' && <Compose notify={notify} mailbox={mailbox} sound={sound} reply={reply} onReplyUsed={() => setReply(null)} />}
          {tab === 'read' && <Reader notify={notify} initialCode={readRequest.code} origin={readRequest.origin} mailbox={mailbox} sound={sound} onReply={(l) => {
                setReply(l);
                setTab('write');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }} />}
          {tab === 'box' && <Box mailbox={mailbox} onOpen={openFromBox} notify={notify} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Compose
// ─────────────────────────────────────────────────────────────

function Compose({ notify, mailbox, sound, reply, onReplyUsed }: Props & { mailbox: Mailbox; sound: boolean; reply: LetterData | null; onReplyUsed: () => void }) {
  const fonts = useFonts();
  const [draft, setDraft] = useLocalStorage<LetterData>('sigil-forge:letter-draft:v1', DRAFT, (raw) => ({ ...DRAFT, ...(raw as Partial<LetterData>), date: today() }));
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [timed, setTimed] = useState(!!draft.unlockAt);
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
  const [showQr, setShowQr] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Opened from "Cevapla": swap the names, keep planet and paper, start a fresh body.
  useEffect(() => {
    if (!reply) return;
    const subj = reply.subject.trim();
    set({
      to: reply.from,
      from: draft.from || reply.to,
      subject: subj ? (/^ynt:/i.test(subj) ? subj : `Ynt: ${subj}`) : 'Ynt:',
      body: '',
      planet: reply.planet,
      paper: reply.paper,
      unlockAt: undefined,
    });
    setTimed(false);
    onReplyUsed();
    setTimeout(() => bodyRef.current?.focus(), 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reply]);

  const seal = async () => {
    if (empty) return notify('Önce bir şeyler yaz');
    if (usePassword && password.length < 4) return notify('Şifre en az 4 karakter olsun');
    if (timed && (!draft.unlockAt || Date.parse(draft.unlockAt) <= Date.now())) return notify('Açılış zamanı ileri bir tarih olmalı');
    setBusy(true);
    try {
      const letter: LetterData = { ...draft, date: today(), unlockAt: timed ? draft.unlockAt : undefined };
      const c = await encodeLetter(letter, usePassword ? password : undefined);
      setCode(c);
      mailbox.save('sent', c, letter);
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
    const when = timed && draft.unlockAt ? `\n\n(Mühür ${formatWhen(draft.unlockAt)} tarihinde açılabilecek.)` : '';
    const text = `${draft.to ? `${draft.to}, ` : ''}sana mühürlü bir mektup var ✉\nAçmak için: ${letterLink(code)}\n\nya da bu kodu Sigil Forge › Mektup › Oku'ya yapıştır:\n${code}${usePassword ? '\n\n(Şifreyi ayrıca söyleyeceğim.)' : ''}${when}`;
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
      await downloadLetterPng(draft, latin ? LATIN_KEY : SCRIPT_FONT_KEY, fonts, 1600, latin);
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
            ref={bodyRef}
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
          <button
            className="chip flex items-center gap-1.5"
            data-active={usePassword}
            onClick={() => {
              setUsePassword(!usePassword);
              setCode(null);
            }}
          >
            <Lock size={12} /> Şifreli
          </button>
          <button
            className="chip flex items-center gap-1.5"
            data-active={timed}
            onClick={() => {
              const next = !timed;
              setTimed(next);
              if (next && !draft.unlockAt) set({ unlockAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString() });
              else setCode(null);
            }}
          >
            <Clock size={12} /> Zamanlı
          </button>
        </div>
        {usePassword && (
          <div>
            <Field
              id="l-pass"
              label="Şifre (karşı tarafa ayrıca söyle)"
              value={password}
              onChange={(v) => {
                setPassword(v);
                setCode(null);
              }}
              type="password"
            />
            <p className="mt-1 font-serif text-sm italic text-mute">Şifreli mektup, şifreyi bilmeyen biri tarafından açılamaz. Şifreyi unutursan mektup da kaybolur.</p>
          </div>
        )}
        {timed && (
          <div>
            <p className="label mb-1.5">Mühür ne zaman açılabilsin?</p>
            <div className="grid grid-cols-[1.4fr_1fr] gap-2">
              <DatePicker
                id="l-when-date"
                value={toLocalInput(draft.unlockAt).slice(0, 10)}
                min={toLocalInput(new Date().toISOString()).slice(0, 10)}
                onChange={(d) => d && set({ unlockAt: new Date(`${d}T${toLocalInput(draft.unlockAt).slice(11) || '20:00'}`).toISOString() })}
              />
              <TimePicker
                id="l-when-time"
                value={toLocalInput(draft.unlockAt).slice(11)}
                onChange={(t) => set({ unlockAt: new Date(`${toLocalInput(draft.unlockAt).slice(0, 10) || toLocalInput(new Date().toISOString()).slice(0, 10)}T${t}`).toISOString() })}
              />
            </div>
            <p className="mt-1 font-serif text-sm italic text-mute">O zamana kadar mektup kilitli bir mühür olarak görünür, geri sayımla bekler.</p>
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
                  Mühür basıldı ve <span className="text-gold">Kutu</span>'ya eklendi. Bağlantıyı ya da kodu gönder; karşı taraf <span className="text-gold">Mektup › Oku</span> kısmına yapıştırınca açılır.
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
                  <button className="btn px-2 text-[0.58rem]" onClick={() => void pairPng(draft, fonts, notify)}>
                    <Columns2 size={14} /> Yan yana
                  </button>
                  <button className={`btn px-2 text-[0.58rem] ${showQr ? 'border-gold/70 text-gold' : ''}`} onClick={() => setShowQr(!showQr)}>
                    <QrCode size={14} /> QR kod
                  </button>
                </div>
                {showQr && <QrBlock link={letterLink(code)} name={draft.to} letter={draft} />}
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
            <button
              className="chip flex items-center gap-1.5"
              onClick={() => {
                unlockAudio();
                setReplay((r) => r + 1);
              }}
            >
              <Play size={11} /> Yazılışı izle
            </button>
            <button className="chip" data-active={latin} onClick={() => setLatin(!latin)}>
              {latin ? 'Runik göster' : 'Latin harfleriyle'}
            </button>
          </div>
        </div>
        <div className="lg:sticky lg:top-24">
          <LetterSheet
            key={replay}
            animate={replay > 0}
            sound={sound && replay > 0}
            letter={{ ...draft, date: today() }}
            fontKey={latin ? LATIN_KEY : SCRIPT_FONT_KEY}
            plain={latin}
            className="w-full shadow-[0_0_60px_-20px_rgba(198,164,92,0.4)]"
            idPrefix="compose"
          />
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  Reader
// ─────────────────────────────────────────────────────────────

type Stage = 'input' | 'sealed' | 'open';

function Reader({
  notify,
  initialCode,
  origin,
  mailbox,
  sound,
  onReply,
}: Props & { initialCode: string | null; origin: 'paste' | 'sent' | 'received'; mailbox: Mailbox; sound: boolean; onReply: (l: LetterData) => void }) {
  const fonts = useFonts();
  const [input, setInput] = useState(initialCode ?? '');
  const [password, setPassword] = useState('');
  const [needPass, setNeedPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [letter, setLetter] = useState<LetterData | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('input');
  const [latin, setLatin] = useState(false);
  const [breaking, setBreaking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const own = origin === 'sent';
  const locked = !!letter && !own && isLocked(letter, now);

  useEffect(() => {
    if (!letter?.unlockAt || own) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [letter, own]);

  const breakSeal = () => {
    if (breaking || locked) return;
    unlockAudio();
    if (sound) playSealCrack();
    setBreaking(true);
    if (code && !own) mailbox.markOpened(code);
    setTimeout(() => {
      setStage('open');
      setBreaking(false);
    }, 2100);
  };

  const open = async (text = input) => {
    setError(null);
    const found = extractCode(text);
    if (!found) {
      setError('Burada bir mektup kodu bulamadım. SF ile başlayan kodu ya da bağlantıyı yapıştır.');
      return;
    }
    if (isEncrypted(found) && !password) {
      setNeedPass(true);
      return;
    }
    try {
      const l = await decodeLetter(found, password || undefined);
      setLetter(l);
      setCode(found);
      setLatin(false);
      setStage('sealed');
      if (!own) mailbox.save('received', found, l);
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

  const seal = useMemo(() => (letter ? generateSigil(sealName(letter), defaultSettings(letter.planet)) : null), [letter]);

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
            <p className="label">{own ? 'Gönderdiğin mektup' : 'Mühürlü bir mektup geldi'}</p>
            <p className="mt-2 font-serif text-lg italic text-mute">{letter.date && formatDate(letter.date)}</p>
            <motion.button
              onClick={breakSeal}
              disabled={locked}
              className="group relative mt-6 w-[min(80vw,22rem)] disabled:cursor-not-allowed"
              whileHover={breaking || locked ? undefined : { scale: 1.03 }}
              whileTap={breaking || locked ? undefined : { scale: 0.97 }}
              animate={
                breaking
                  ? { scale: [1, 0.94, 1.32], rotate: [0, -4, 12], opacity: [1, 1, 0], filter: ['blur(0px)', 'blur(0px)', 'blur(8px)'] }
                  : { scale: 1, rotate: 0, opacity: locked ? 0.85 : 1 }
              }
              transition={breaking ? { duration: 2.2, times: [0, 0.3, 1], ease: 'easeInOut' } : { duration: 0.3 }}
              aria-label={locked ? 'Mühür kilitli' : 'Mührü kır ve mektubu aç'}
            >
              <motion.div
                className="absolute inset-[10%] rounded-full bg-gold/20 blur-3xl"
                animate={breaking ? undefined : { opacity: [0.45, 0.9, 0.45], scale: [0.95, 1.05, 0.95] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              />
              {breaking && (
                <motion.div
                  className="absolute inset-0 rounded-full"
                  style={{ background: 'radial-gradient(circle, rgba(255,236,190,0.75), rgba(198,164,92,0.25) 45%, transparent 70%)' }}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: [0, 1, 0], scale: [0.4, 1.1, 1.8] }}
                  transition={{ duration: 2.2, times: [0, 0.4, 1] }}
                />
              )}
              <svg viewBox="0 0 400 400" className="relative w-full overflow-visible">
                <defs>
                  <radialGradient id="env-disc" cx="45%" cy="40%" r="65%">
                    <stop offset="0" stopColor="#1c1810" />
                    <stop offset="1" stopColor="#0a0907" />
                  </radialGradient>
                </defs>
                <motion.g initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, ease: 'easeOut' }} style={{ transformOrigin: '200px 200px' }}>
                  <circle cx={200} cy={200} r={168} fill="url(#env-disc)" stroke="#C6A45C" strokeOpacity={0.55} strokeWidth={1.5} />
                  <circle cx={200} cy={200} r={156} fill="none" stroke="#C6A45C" strokeOpacity={0.3} strokeWidth={0.8} />
                </motion.g>
                <motion.g animate={{ rotate: 360 }} transition={{ duration: 80, repeat: Infinity, ease: 'linear' }} style={{ transformOrigin: '200px 200px' }}>
                  <circle cx={200} cy={200} r={184} fill="none" stroke="#C6A45C" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2 9" />
                  {Array.from({ length: 12 }, (_, i) => {
                    const a = (i / 12) * Math.PI * 2;
                    return <circle key={i} cx={200 + Math.cos(a) * 184} cy={200 + Math.sin(a) * 184} r={2.2} fill="#C6A45C" opacity={0.7} />;
                  })}
                </motion.g>
                <motion.g animate={{ rotate: -360 }} transition={{ duration: 120, repeat: Infinity, ease: 'linear' }} style={{ transformOrigin: '200px 200px' }}>
                  <circle cx={200} cy={200} r={144} fill="none" stroke="#C6A45C" strokeOpacity={0.25} strokeWidth={0.8} strokeDasharray="14 6 2 6" />
                </motion.g>
                <SigilRenderer result={seal} style={plainSealStyle('#C6A45C', 11)} animate duration={2.6} delay={0.6} x={95} y={95} width={210} height={210} staticId="env-sigil" />
              </svg>
              {locked && (
                <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-gold/60 bg-ink/80 text-gold">
                  <Lock size={22} />
                </span>
              )}
            </motion.button>

            {locked && letter.unlockAt ? (
              <div className="mt-8 space-y-2">
                <p className="label">Bu mühür henüz açılamaz</p>
                <p className="font-serif text-lg text-ivory/90">{formatWhen(letter.unlockAt)}</p>
                <p className="font-display text-sm tracking-[0.15em] text-gold">{countdown(Date.parse(letter.unlockAt) - now)}</p>
              </div>
            ) : (
              <button className="btn btn-primary mt-8 px-8" disabled={breaking} onClick={breakSeal}>
                <Stamp size={15} /> Mührü kır
              </button>
            )}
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
              <div className="flex flex-wrap gap-2">
                {!own && (
                  <button className="btn px-3 py-2.5 text-[0.6rem]" onClick={() => onReply(letter)} title="Bu mektuba cevap yaz">
                    <Reply size={14} /> Cevapla
                  </button>
                )}
                <button className="btn px-3 py-2.5 text-[0.6rem]" onClick={() => void pairPng(letter, fonts, notify)} title="Runik ve Latin halini yan yana tek görsel olarak indir">
                  <Columns2 size={14} /> Yan yana indir
                </button>
                <button className={`btn px-4 py-2.5 text-[0.6rem] ${latin ? '' : 'btn-primary'}`} onClick={() => setLatin(!latin)}>
                  {latin ? 'Runik haline dön' : 'Çöz · Latin harfleriyle oku'}
                </button>
              </div>
            </div>
            <motion.div
              initial={{ clipPath: 'inset(0 0 100% 0)', filter: 'blur(6px)', y: 24, opacity: 0.4 }}
              animate={{ clipPath: 'inset(0 0 0% 0)', filter: 'blur(0px)', y: 0, opacity: 1 }}
              transition={{ duration: 3.4, ease: [0.25, 0.8, 0.3, 1] }}
              className="relative"
            >
              <AnimatePresence mode="wait">
                <motion.div key={latin ? 'lat' : 'run'} initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.5 }}>
                  <LetterSheet
                    letter={letter}
                    fontKey={latin ? LATIN_KEY : SCRIPT_FONT_KEY}
                    plain={latin}
                    animate
                    noSeal
                    sound={sound}
                    className="w-full shadow-[0_0_80px_-20px_rgba(198,164,92,0.45)]"
                    idPrefix={latin ? 'rl' : 'rr'}
                  />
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

// ─────────────────────────────────────────────────────────────
//  Box — letters sent and received in this browser
// ─────────────────────────────────────────────────────────────

function Box({ mailbox, onOpen, notify }: { mailbox: Mailbox; onOpen: (m: MailItem) => void; notify: (msg: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const received = mailbox.items.filter((m) => m.direction === 'received');
  const sent = mailbox.items.filter((m) => m.direction === 'sent');

  const group = (title: string, list: MailItem[], empty: string) => (
    <section className="mt-6">
      <p className="label mb-3">
        {title} · {list.length}
      </p>
      {list.length === 0 ? (
        <p className="panel p-5 font-serif italic text-mute">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {list.map((m) => (
            <MailRow
              key={m.id}
              item={m}
              confirming={confirm === m.id}
              onOpen={() => onOpen(m)}
              onCopy={() =>
                navigator.clipboard
                  .writeText(m.code)
                  .then(() => notify('Kod kopyalandı'))
                  .catch(() => notify('Kopyalanamadı'))
              }
              onAskDelete={() => setConfirm(m.id)}
              onCancelDelete={() => setConfirm(null)}
              onDelete={() => {
                mailbox.remove(m.id);
                setConfirm(null);
                notify('Mektup kutudan çıkarıldı');
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="mx-auto mt-6 max-w-3xl">
      {group('Gelen', received, 'Henüz gelen mektup yok. Bir mektup açtığında burada saklanır.')}
      {group('Giden', sent, 'Henüz mektup göndermedin. Mühürlediğin her mektup burada saklanır.')}
      <p className="mt-6 text-center font-serif text-sm italic text-mute">Kutu yalnızca bu tarayıcıda tutulur.</p>
    </div>
  );
}

function MailRow({
  item,
  confirming,
  onOpen,
  onCopy,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  item: MailItem;
  confirming: boolean;
  onOpen: () => void;
  onCopy: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  const seal = useMemo(() => generateSigil(sealName(item), defaultSettings(item.planet)), [item]);
  const locked = item.direction === 'received' && isLocked(item);
  const unread = item.direction === 'received' && !item.openedAt;
  const who = item.direction === 'received' ? (item.from ? `Kimden: ${item.from}` : 'Gönderen belirtilmemiş') : item.to ? `Kime: ${item.to}` : 'Alıcı belirtilmemiş';

  return (
    <li className={`panel flex items-center gap-3 p-3 transition-colors hover:border-gold/50 ${unread ? 'border-gold/50' : ''}`}>
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label="Mektubu aç">
        <svg viewBox="0 0 120 120" className="h-14 w-14 shrink-0">
          {seal && <WaxSeal seal={seal} cx={60} cy={60} r={48} id={`box-${item.id}`} />}
        </svg>
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-gold shadow-[0_0_8px_#C6A45C]" />}
            <span className={`truncate font-display text-xs tracking-[0.15em] uppercase ${unread ? 'text-gold' : 'text-ivory'}`}>{item.subject || '(konusuz)'}</span>
          </span>
          <span className="block truncate font-serif text-sm text-mute">
            {who} · {formatDate(item.date)}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-2 font-serif text-xs italic text-mute">
            {item.direction === 'received' && (unread ? <span className="text-gold">Yeni</span> : <span>Okundu</span>)}
            {locked && item.unlockAt && (
              <span className="flex items-center gap-1 text-gold">
                <Clock size={11} /> {formatWhen(item.unlockAt)}
              </span>
            )}
            {item.encrypted && (
              <span className="flex items-center gap-1">
                <Lock size={11} /> şifreli
              </span>
            )}
          </span>
        </span>
      </button>
      {confirming ? (
        <div className="flex shrink-0 items-center gap-2">
          <button className="btn border-[#9E3B2E] px-3 py-2 text-[0.55rem] text-[#d9907a]" onClick={onDelete}>
            Sil
          </button>
          <button className="btn px-3 py-2 text-[0.55rem]" onClick={onCancelDelete}>
            Vazgeç
          </button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1 text-mute">
          <button className="p-2 hover:text-gold" onClick={onCopy} aria-label="Kodu kopyala" title="Kodu kopyala">
            <Copy size={15} />
          </button>
          <button className="p-2 hover:text-[#d9907a]" onClick={onAskDelete} aria-label="Kutudan çıkar" title="Kutudan çıkar">
            <Trash2 size={15} />
          </button>
        </div>
      )}
    </li>
  );
}

/** The letter link as a themed QR code — scan with a phone camera and the letter opens. */
function QrBlock({ link, name, letter }: { link: string; name: string; letter: LetterData }) {
  const ref = useRef<SVGSVGElement>(null);
  const seal = useMemo(() => generateSigil(sealName(letter), defaultSettings(letter.planet)), [letter]);
  const fits = useMemo(() => qrFits(link), [link]);

  if (!fits) {
    return <p className="font-serif text-sm italic text-[#d9907a]">Bu mektup QR koda sığmayacak kadar uzun. Bağlantıyı ya da kodu gönder, ya da mektubu biraz kısalt.</p>;
  }

  const download = async () => {
    if (!ref.current) return;
    const px = 1400;
    const svg = new XMLSerializer().serializeToString(ref.current).replace('<svg ', `<svg width="${px}" height="${px}" `);
    const blob = await svgToPngBlob(svg, px, px);
    triggerDownload(blob, `mektup-qr${name ? `-${slugify(name)}` : ''}.png`);
  };

  return (
    <div className="flex flex-col items-center gap-2 pt-1">
      <SigilQr ref={ref} text={link} seal={seal} id="compose" className="w-64 max-w-full shadow-[0_0_40px_-12px_rgba(198,164,92,0.5)]" />
      <p className="text-center font-serif text-xs italic text-mute">Telefon kamerasıyla okutunca mektup doğrudan açılır.</p>
      <button className="label flex items-center gap-1.5 hover:text-gold" onClick={() => void download()}>
        <Download size={12} /> QR kodu indir
      </button>
    </div>
  );
}

/** Runic + Latin, side by side, as one PNG. */
async function pairPng(letter: LetterData, fonts: ReturnType<typeof useFonts>, notify: (m: string) => void) {
  try {
    const { downloadLetterPairPng } = await import('../engine/svgExporter');
    await downloadLetterPairPng(letter, SCRIPT_FONT_KEY, LATIN_KEY, fonts);
    notify('Yan yana görsel indirildi');
  } catch {
    notify('Görsel oluşturulamadı');
  }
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
