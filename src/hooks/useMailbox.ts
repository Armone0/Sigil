import { useCallback } from 'react';
import type { Letter } from '../engine/letterCodec';
import { useLocalStorage } from './useLocalStorage';

export interface MailItem {
  id: string;
  code: string;
  direction: 'sent' | 'received';
  to: string;
  from: string;
  subject: string;
  date: string;
  planet: Letter['planet'];
  encrypted: boolean;
  unlockAt?: string;
  createdAt: number;
  /** When the seal was broken (received letters). */
  openedAt?: number;
}

const KEY = 'sigil-forge:mailbox:v1';

function revive(raw: unknown): MailItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((m): m is MailItem => typeof m === 'object' && m !== null && typeof (m as MailItem).code === 'string');
}

/** Letters the user sent or received, kept in this browser. */
export function useMailbox() {
  const [items, setItems] = useLocalStorage<MailItem[]>(KEY, [], revive);

  const save = useCallback(
    (direction: MailItem['direction'], code: string, letter: Letter) => {
      let saved: MailItem | null = null;
      setItems((prev) => {
        const existing = prev.find((m) => m.code === code && m.direction === direction);
        if (existing) {
          saved = existing;
          return prev;
        }
        const item: MailItem = {
          id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          code,
          direction,
          to: letter.to,
          from: letter.from,
          subject: letter.subject,
          date: letter.date,
          planet: letter.planet,
          encrypted: /^SF[01]E\./.test(code),
          unlockAt: letter.unlockAt,
          createdAt: Date.now(),
        };
        saved = item;
        return [item, ...prev];
      });
      return saved as MailItem | null;
    },
    [setItems],
  );

  const markOpened = useCallback(
    (code: string) => setItems((prev) => prev.map((m) => (m.code === code && m.direction === 'received' && !m.openedAt ? { ...m, openedAt: Date.now() } : m))),
    [setItems],
  );

  const remove = useCallback((id: string) => setItems((prev) => prev.filter((m) => m.id !== id)), [setItems]);

  return { items, save, markOpened, remove };
}
