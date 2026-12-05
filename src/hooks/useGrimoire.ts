import { useCallback } from 'react';
import { DEFAULT_STYLE } from '../engine/ornaments';
import { defaultSettings } from '../engine/sigilGenerator';
import type { GrimoireEntry, SigilSettings, SigilStyle } from '../types/sigil';
import { useLocalStorage } from './useLocalStorage';

export const GRIMOIRE_KEY = 'sigil-forge:grimoire:v1';

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** Defensive revival: tolerate older / hand-edited / imported data. */
export function reviveEntry(raw: unknown): GrimoireEntry | null {
  if (!isObj(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const settings = { ...defaultSettings(), ...(isObj(raw.settings) ? raw.settings : {}) } as SigilSettings;
  const style = { ...DEFAULT_STYLE, ...(isObj(raw.style) ? raw.style : {}) } as SigilStyle;
  if (!Array.isArray(style.ornaments)) style.ornaments = [];
  style.inscription = { ...DEFAULT_STYLE.inscription, ...(isObj(style.inscription) ? style.inscription : {}) };
  const now = Date.now();
  return {
    id: typeof raw.id === 'string' ? raw.id : newId(),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : raw.name,
    name: raw.name,
    description: typeof raw.description === 'string' ? raw.description : '',
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string') : [],
    favorite: raw.favorite === true,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
    settings,
    style,
    sequence: Array.isArray(raw.sequence) ? raw.sequence.filter((n): n is number => typeof n === 'number') : [],
  };
}

function reviveAll(raw: unknown): GrimoireEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(reviveEntry).filter((e): e is GrimoireEntry => e !== null);
}

export function newId(): string {
  return `seal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useGrimoire() {
  const [entries, setEntries] = useLocalStorage<GrimoireEntry[]>(GRIMOIRE_KEY, [], reviveAll);

  const add = useCallback(
    (data: Omit<GrimoireEntry, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = Date.now();
      const entry: GrimoireEntry = { ...data, id: newId(), createdAt: now, updatedAt: now };
      setEntries((prev) => [entry, ...prev]);
      return entry;
    },
    [setEntries],
  );

  const update = useCallback(
    (id: string, patch: Partial<Omit<GrimoireEntry, 'id' | 'createdAt'>>) =>
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e))),
    [setEntries],
  );

  const remove = useCallback((id: string) => setEntries((prev) => prev.filter((e) => e.id !== id)), [setEntries]);

  /** Merge imported entries; same id → keep the newer one. Returns count added/updated. */
  const importMany = useCallback(
    (raw: unknown): number => {
      const list = reviveAll(isObj(raw) && Array.isArray(raw.entries) ? raw.entries : raw);
      if (!list.length) return 0;
      setEntries((prev) => {
        const map = new Map(prev.map((e) => [e.id, e]));
        for (const e of list) {
          const cur = map.get(e.id);
          if (!cur || cur.updatedAt < e.updatedAt) map.set(e.id, e);
        }
        return [...map.values()].sort((a, b) => b.createdAt - a.createdAt);
      });
      return list.length;
    },
    [setEntries],
  );

  return { entries, add, update, remove, importMany };
}
