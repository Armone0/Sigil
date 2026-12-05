import { useEffect, useState } from 'react';
import { Modal } from './Modal';

export interface SaveMeta {
  title: string;
  description: string;
  tags: string[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  defaultTitle: string;
  /** If set, the sigil came from this grimoire page — allow updating it. */
  existingTitle?: string | null;
  onSaveNew: (meta: SaveMeta) => void;
  onUpdate?: () => void;
}

export function parseTags(raw: string): string[] {
  return [...new Set(raw.split(',').map((t) => t.trim().toLocaleLowerCase('tr-TR')).filter(Boolean))].slice(0, 12);
}

export function SaveModal({ open, onClose, defaultTitle, existingTitle, onSaveNew, onUpdate }: Props) {
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle);
      setDescription('');
      setTags('');
    }
  }, [open, defaultTitle]);

  return (
    <Modal open={open} onClose={onClose} title="Grimoire'a kaydet">
      {existingTitle && onUpdate && (
        <div className="mb-5 border border-gold/30 bg-gold/5 p-4">
          <p className="font-serif text-base text-ivory/85">
            Bu mühür <span className="text-gold">“{existingTitle}”</span> sayfasından açıldı.
          </p>
          <button className="btn btn-primary mt-3 w-full" onClick={onUpdate}>
            O sayfayı güncelle
          </button>
          <p className="label mt-4 text-center">ya da yeni sayfa olarak kaydet</p>
        </div>
      )}
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSaveNew({ title: title.trim() || defaultTitle, description: description.trim(), tags: parseTags(tags) });
        }}
      >
        <div>
          <label className="label mb-1.5 block" htmlFor="save-title">
            Başlık
          </label>
          <input id="save-title" className="field font-display tracking-[0.1em]" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label mb-1.5 block" htmlFor="save-desc">
            Açıklama / niyet
          </label>
          <textarea
            id="save-desc"
            className="field min-h-28 resize-y"
            value={description}
            maxLength={2000}
            placeholder="Bu mühür ne için? Ne zaman yapıldı?"
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label className="label mb-1.5 block" htmlFor="save-tags">
            Etiketler <span className="normal-case tracking-normal italic">(virgülle ayır)</span>
          </label>
          <input id="save-tags" className="field" value={tags} placeholder="koruma, ders, satürn" onChange={(e) => setTags(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary w-full">
          Yeni sayfa olarak kaydet
        </button>
      </form>
    </Modal>
  );
}
