import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Download, FileCode2, FileDown, FileUp, PenTool, Search, Star, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/Modal';
import { parseTags } from '../components/SaveModal';
import { SigilCard } from '../components/SigilCard';
import { SigilRenderer } from '../components/SigilRenderer';
import { KAMEAS, KAMEA_LIST } from '../engine/magicSquare';
import { MAPPINGS } from '../engine/numerology';
import { METHODS, generateSigil } from '../engine/sigilGenerator';
import type { GrimoireEntry, PlanetId } from '../types/sigil';

interface Props {
  entries: GrimoireEntry[];
  onUpdate: (id: string, patch: Partial<GrimoireEntry>) => void;
  onDelete: (id: string) => void;
  onOpen: (entry: GrimoireEntry) => void;
  onEdit: (entry: GrimoireEntry) => void;
  onPng: (entry: GrimoireEntry) => Promise<void>;
  onSvg: (entry: GrimoireEntry) => void;
  onExport: () => void;
  onImport: (raw: unknown) => number;
  onForge: () => void;
  notify: (msg: string) => void;
}

type Sort = 'newest' | 'oldest' | 'title' | 'updated';

/** The Digital Grimoire — a personal archive of seals. */
export function Collection({ entries, onUpdate, onDelete, onOpen, onEdit, onPng, onSvg, onExport, onImport, onForge, notify }: Props) {
  const [query, setQuery] = useState('');
  const [planet, setPlanet] = useState<PlanetId | 'all' | 'fav'>('all');
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('newest');
  const [openId, setOpenId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => [...new Set(entries.flatMap((e) => e.tags))].sort(), [entries]);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    const list = entries.filter((e) => {
      if (planet === 'fav' && !e.favorite) return false;
      if (planet !== 'all' && planet !== 'fav' && e.settings.planet !== planet) return false;
      if (tag && !e.tags.includes(tag)) return false;
      if (!q) return true;
      return [e.title, e.name, e.description, ...e.tags].some((s) => s.toLocaleLowerCase('tr-TR').includes(q));
    });
    const sorted = [...list];
    if (sort === 'newest') sorted.sort((a, b) => b.createdAt - a.createdAt);
    if (sort === 'oldest') sorted.sort((a, b) => a.createdAt - b.createdAt);
    if (sort === 'updated') sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  }, [entries, query, planet, tag, sort]);

  const openEntry = entries.find((e) => e.id === openId) ?? null;

  const importFile = async (file: File) => {
    try {
      const n = onImport(JSON.parse(await file.text()));
      notify(n ? `${n} mühür içe aktarıldı` : 'Bu dosyada mühür bulunamadı');
    } catch {
      notify('Bu dosya bir grimoire değil');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <div className="text-center">
        <p className="label">Üçüncü Bölüm</p>
        <h1 className="gold-text mt-2 font-display text-4xl tracking-[0.22em] sm:text-5xl">GRIMOIRE</h1>
        <p className="mt-2 font-serif text-lg italic text-mute">
          {entries.length ? `Bu kitapta ${entries.length} mühür var` : 'Boş bir kitap ilk mührünü bekliyor'}
        </p>
      </div>

      {entries.length > 0 && (
        <div className="panel mt-8 space-y-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
              <input className="field pl-9" placeholder="Başlık, isim, not, etiket ara…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <select className="field sm:w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sırala">
              <option value="newest">Önce en yeni</option>
              <option value="oldest">Önce en eski</option>
              <option value="updated">Son düzenlenen</option>
              <option value="title">Başlığa göre</option>
            </select>
          </div>
          <div className="scrollbar-thin flex gap-2 overflow-x-auto pb-1">
            <button className="chip shrink-0" data-active={planet === 'all'} onClick={() => setPlanet('all')}>
              Tümü
            </button>
            <button className="chip flex shrink-0 items-center gap-1" data-active={planet === 'fav'} onClick={() => setPlanet('fav')}>
              <Star size={11} /> Favoriler
            </button>
            {KAMEA_LIST.filter((k) => entries.some((e) => e.settings.planet === k.id)).map((k) => (
              <button key={k.id} className="chip shrink-0" data-active={planet === k.id} onClick={() => setPlanet(k.id)}>
                {k.glyph} {k.name}
              </button>
            ))}
          </div>
          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {allTags.map((t) => (
                <button key={t} onClick={() => setTag(tag === t ? null : t)} className={`font-serif text-sm italic transition-colors ${tag === t ? 'text-gold' : 'text-mute hover:text-ivory'}`}>
                  #{t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button className="btn px-3 text-[0.58rem]" onClick={() => fileRef.current?.click()}>
          <FileUp size={14} /> İçe aktar
        </button>
        <button className="btn px-3 text-[0.58rem]" disabled={!entries.length} onClick={onExport}>
          <FileDown size={14} /> Dışa aktar
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {entries.length === 0 ? (
        <div className="panel panel-corners mx-auto mt-10 flex max-w-md flex-col items-center p-10 text-center">
          <BookOpen className="text-gold" size={28} strokeWidth={1} />
          <p className="mt-4 font-serif text-lg text-ivory/80">Bir mühür oluştur, sonra “Grimoire'a kaydet”i seçerek başlık, niyet ve etiketlerle buraya ekle.</p>
          <button className="btn btn-primary mt-6" onClick={onForge}>
            <Wand2 size={14} /> Mühür oluştur
          </button>
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-16 text-center font-serif text-lg italic text-mute">Bu aramayla eşleşen sayfa yok.</p>
      ) : (
        <motion.div layout className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          <AnimatePresence>
            {visible.map((e, i) => (
              <SigilCard key={e.id} entry={e} index={i} onOpen={() => setOpenId(e.id)} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <EntryModal
        entry={openEntry}
        onClose={() => setOpenId(null)}
        onUpdate={onUpdate}
        onDelete={(id) => {
          onDelete(id);
          setOpenId(null);
          notify('Sayfa grimoire\'dan koparıldı');
        }}
        onOpen={onOpen}
        onEdit={onEdit}
        onPng={onPng}
        onSvg={onSvg}
      />
    </div>
  );
}

function EntryModal({
  entry,
  onClose,
  onUpdate,
  onDelete,
  onOpen,
  onEdit,
  onPng,
  onSvg,
}: {
  entry: GrimoireEntry | null;
  onClose: () => void;
  onUpdate: Props['onUpdate'];
  onDelete: (id: string) => void;
  onOpen: Props['onOpen'];
  onEdit: Props['onEdit'];
  onPng: Props['onPng'];
  onSvg: Props['onSvg'];
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [confirm, setConfirm] = useState(false);
  const result = useMemo(() => (entry ? generateSigil(entry.name, entry.settings) : null), [entry]);

  useEffect(() => {
    if (entry) {
      setTitle(entry.title);
      setDescription(entry.description);
      setTags(entry.tags.join(', '));
      setConfirm(false);
    }
  }, [entry?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!entry) return <Modal open={false} onClose={onClose} title="" children={null} />;

  const dirty = title !== entry.title || description !== entry.description || tags !== entry.tags.join(', ');
  const k = KAMEAS[entry.settings.planet];

  return (
    <Modal open={!!entry} onClose={onClose} title={entry.title} wide>
      <div className="grid gap-6 sm:grid-cols-[1fr_1.1fr]">
        <div>
          {result && <SigilRenderer result={result} style={entry.style} animate className="aspect-square w-full" />}
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 font-serif text-sm">
            <dt className="text-mute">İsim</dt>
            <dd className="text-ivory">{entry.name}</dd>
            <dt className="text-mute">Kare</dt>
            <dd className="text-ivory">
              {k.glyph} {k.name}
            </dd>
            <dt className="text-mute">Yöntem</dt>
            <dd className="text-ivory">{METHODS[entry.settings.method].label}</dd>
            <dt className="text-mute">Numeroloji</dt>
            <dd className="text-ivory">{MAPPINGS[entry.settings.mapping].label}</dd>
            <dt className="text-mute">Dizi</dt>
            <dd className="font-display text-xs text-gold">{entry.sequence.join(' · ')}</dd>
            <dt className="text-mute">Oluşturma</dt>
            <dd className="text-ivory">{new Date(entry.createdAt).toLocaleString('tr-TR')}</dd>
            {entry.updatedAt !== entry.createdAt && (
              <>
                <dt className="text-mute">Düzenleme</dt>
                <dd className="text-ivory">{new Date(entry.updatedAt).toLocaleString('tr-TR')}</dd>
              </>
            )}
          </dl>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label className="label mb-1.5 block">Başlık</label>
            <input className="field font-display tracking-[0.1em]" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="label mb-1.5 block">Açıklama / niyet</label>
            <textarea className="field min-h-32 resize-y" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} placeholder="Notlar, niyetler, kutsama tarihi…" />
          </div>
          <div>
            <label className="label mb-1.5 block">Etiketler</label>
            <input className="field" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="virgülle, ayrılmış" />
          </div>
          <div className="flex gap-2">
            <button
              className="btn btn-primary flex-1"
              disabled={!dirty}
              onClick={() => onUpdate(entry.id, { title: title.trim() || entry.name, description: description.trim(), tags: parseTags(tags) })}
            >
              Değişiklikleri kaydet
            </button>
            <button
              className={`btn w-12 p-0 ${entry.favorite ? 'border-gold text-gold' : ''}`}
              onClick={() => onUpdate(entry.id, { favorite: !entry.favorite })}
              aria-label="Favori yap"
              title="Favori"
            >
              <Star size={16} className={entry.favorite ? 'fill-gold' : ''} />
            </button>
          </div>
          <div className="divider" />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn px-2 text-[0.58rem]" onClick={() => onOpen(entry)}>
              <Wand2 size={14} /> Mührü aç
            </button>
            <button className="btn px-2 text-[0.58rem]" onClick={() => onEdit(entry)}>
              <PenTool size={14} /> Tasarımı düzenle
            </button>
            <button className="btn px-2 text-[0.58rem]" onClick={() => void onPng(entry)}>
              <Download size={14} /> PNG
            </button>
            <button className="btn px-2 text-[0.58rem]" onClick={() => onSvg(entry)}>
              <FileCode2 size={14} /> SVG
            </button>
          </div>
          {confirm ? (
            <div className="flex items-center gap-2 border border-[#9E3B2E]/60 p-3">
              <p className="flex-1 font-serif text-sm text-ivory/85">Bu sayfa kalıcı olarak silinsin mi?</p>
              <button className="btn border-[#9E3B2E] px-3 text-[0.58rem] text-[#d9907a]" onClick={() => onDelete(entry.id)}>
                Sil
              </button>
              <button className="btn px-3 text-[0.58rem]" onClick={() => setConfirm(false)}>
                Vazgeç
              </button>
            </div>
          ) : (
            <button className="label flex items-center justify-center gap-2 py-2 transition-colors hover:text-[#d9907a]" onClick={() => setConfirm(true)}>
              <Trash2 size={13} /> Sayfayı sil
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
