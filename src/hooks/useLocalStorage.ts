import { useCallback, useEffect, useRef, useState } from 'react';

function read<T>(key: string, fallback: T, revive?: (raw: unknown) => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return revive ? revive(parsed) : (parsed as T);
  } catch {
    return fallback;
  }
}

/**
 * useState that persists to LocalStorage. Storage failures (private mode,
 * quota, sandboxed frames) degrade gracefully to in-memory state.
 */
export function useLocalStorage<T>(key: string, fallback: T, revive?: (raw: unknown) => T) {
  const [value, setValue] = useState<T>(() => read(key, fallback, revive));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable — keep in memory */
    }
  }, [key, value]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) setValue(read(key, fallback, revive));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback((next: T | ((prev: T) => T)) => setValue(next), []);
  return [value, update] as const;
}
