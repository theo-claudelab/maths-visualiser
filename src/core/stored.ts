import { useSyncExternalStore } from 'react';

/** A list kept in localStorage that any part of the app (and any other tab) can read and change. */
export function storedList<T>(key: string, initial: T[]) {
  const listeners = new Set<() => void>();
  const read = (): T[] => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
      return Array.isArray(v) ? (v as T[]) : initial;
    } catch {
      return initial;
    }
  };
  let value = read();
  const tell = () => listeners.forEach((l) => l());
  if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === key && ((value = read()), tell()));
  return {
    get: () => value,
    set(next: T[]) {
      value = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* storage unavailable: it lasts until the page closes */
      }
      tell();
    },
    use: () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => value),
  };
}
