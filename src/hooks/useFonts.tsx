import type { Font } from 'opentype.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import cinzelExt from '@fontsource/cinzel/files/cinzel-latin-ext-400-normal.woff?url';
import cinzelLatin from '@fontsource/cinzel/files/cinzel-latin-400-normal.woff?url';
import cormorantExt from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-ext-400-normal.woff?url';
import cormorantLatin from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff?url';
import runik from '../assets/fonts/RunikAlfabe.ttf?url';
import runikSkeleton from '../assets/fonts/RunikAlfabe.skeleton.json';
import { SKELETONS, type SkeletonData } from '../engine/calligraphy';
import { fontDisplayName, parseFont, type FontStack } from '../engine/typography';

// ─────────────────────────────────────────────────────────────
//  Font library: built-in fonts + fonts the user uploads.
//  Uploaded fonts are kept in IndexedDB (they are too big for
//  LocalStorage) and fall back to memory when storage is blocked.
// ─────────────────────────────────────────────────────────────

export interface FontRecord {
  key: string;
  name: string;
  builtin: boolean;
  /** Font parts; a built-in may be split into latin + latin-ext files. */
  parts: Font[];
  size?: number;
}

interface StoredFont {
  key: string;
  name: string;
  data: ArrayBuffer;
  addedAt: number;
}

/**
 * Bundled fonts. To ship your own font as a default, drop it in
 * src/assets/fonts and add an entry here (ttf, otf or woff).
 */
const BUILTINS: { key: string; name: string; urls: string[]; skeleton?: SkeletonData }[] = [
  { key: 'builtin:runik', name: 'Runik Alfabe', urls: [runik], skeleton: runikSkeleton as SkeletonData },
  { key: 'builtin:cinzel', name: 'Cinzel', urls: [cinzelLatin, cinzelExt] },
  { key: 'builtin:cormorant', name: 'Cormorant Garamond', urls: [cormorantLatin, cormorantExt] },
];

/** Fallback for letters a font lacks (digits, accents…). */
export const DEFAULT_FONT_KEY = 'builtin:cinzel';
/** Default font for the script workshop and inscriptions. */
export const SCRIPT_FONT_KEY = 'builtin:runik';

// ── IndexedDB (tiny wrapper) ────────────────────────────────
const DB = 'sigil-forge';
const STORE = 'fonts';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = run(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const store = {
  all: () => idb<StoredFont[]>('readonly', (s) => s.getAll() as IDBRequest<StoredFont[]>).catch(() => [] as StoredFont[]),
  put: (f: StoredFont) => idb('readwrite', (s) => s.put(f)).catch(() => undefined),
  del: (key: string) => idb('readwrite', (s) => s.delete(key)).catch(() => undefined),
};

// ── Context ─────────────────────────────────────────────────
export interface FontsContextValue {
  fonts: FontRecord[];
  ready: boolean;
  /** Font stack for a key, with built-in fallbacks for missing letters. */
  stack: (key: string) => FontStack | null;
  add: (file: File) => Promise<FontRecord>;
  remove: (key: string) => void;
}

export const FontsContext = createContext<FontsContextValue>({
  fonts: [],
  ready: false,
  stack: () => null,
  add: async () => {
    throw new Error('Font kütüphanesi hazır değil');
  },
  remove: () => undefined,
});

async function fetchFont(url: string): Promise<Font> {
  const res = await fetch(url);
  return parseFont(await res.arrayBuffer());
}

export const ACCEPTED_FONTS = '.ttf,.otf,.woff,font/ttf,font/otf,font/woff';

export function FontsProvider({ children }: { children: ReactNode }) {
  const [fonts, setFonts] = useState<FontRecord[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const builtins = await Promise.all(
        BUILTINS.map(async (b) => {
          try {
            const parts = await Promise.all(b.urls.map(fetchFont));
            if (b.skeleton) SKELETONS.set(parts[0], b.skeleton);
            return { key: b.key, name: b.name, builtin: true, parts } as FontRecord;
          } catch {
            return null;
          }
        }),
      );
      const stored = await store.all();
      const users = stored
        .map((s) => {
          try {
            return { key: s.key, name: s.name, builtin: false, parts: [parseFont(s.data)], size: s.data.byteLength } as FontRecord;
          } catch {
            return null;
          }
        })
        .filter((f): f is FontRecord => f !== null);
      if (!alive) return;
      setFonts([...users, ...builtins.filter((f): f is FontRecord => f !== null)]);
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const stack = useCallback(
    (key: string): FontStack | null => {
      const rec = fonts.find((f) => f.key === key) ?? fonts.find((f) => f.key === DEFAULT_FONT_KEY);
      if (!rec) return null;
      const fallback = fonts.find((f) => f.key === DEFAULT_FONT_KEY);
      return fallback && fallback !== rec ? [...rec.parts, ...fallback.parts] : rec.parts;
    },
    [fonts],
  );

  const add = useCallback(async (file: File) => {
    if (file.size > 15 * 1024 * 1024) throw new Error('Font dosyası 15 MB’tan büyük olamaz');
    const data = await file.arrayBuffer();
    let font: Font;
    try {
      font = parseFont(data);
    } catch {
      throw new Error('Bu dosya okunamadı. TTF, OTF veya WOFF dene (WOFF2 desteklenmiyor).');
    }
    const name = fontDisplayName(font, file.name.replace(/\.[^.]+$/, ''));
    const key = `user:${Date.now().toString(36)}:${name}`;
    await store.put({ key, name, data, addedAt: Date.now() });
    const rec: FontRecord = { key, name, builtin: false, parts: [font], size: data.byteLength };
    setFonts((prev) => [rec, ...prev]);
    return rec;
  }, []);

  const remove = useCallback((key: string) => {
    void store.del(key);
    setFonts((prev) => prev.filter((f) => f.key !== key || f.builtin));
  }, []);

  const value = useMemo(() => ({ fonts, ready, stack, add, remove }), [fonts, ready, stack, add, remove]);
  return <FontsContext.Provider value={value}>{children}</FontsContext.Provider>;
}

export function useFonts() {
  return useContext(FontsContext);
}
