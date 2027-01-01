import { useSyncExternalStore } from 'react';

/** Something's been saved here (the key is the event's detail), or has come in from another device (a list of keys). */
export const SAVED = 'asyou-saved';
const CAME_IN = 'asyou-came-in';
export const saved = (key: string) => typeof window !== 'undefined' && window.dispatchEvent(new CustomEvent(SAVED, { detail: key }));
export const takeIn = (keys: string[]) => window.dispatchEvent(new CustomEvent(CAME_IN, { detail: keys }));
/** Calls back when this key has come in from another device. */
export function onTakeIn(key: string, then: () => void): () => void {
  const hear = (e: Event) => (e as CustomEvent<string[]>).detail.includes(key) && then();
  window.addEventListener(CAME_IN, hear);
  return () => window.removeEventListener(CAME_IN, hear);
}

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
  const again = () => ((value = read()), tell());
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => e.key === key && again());
    onTakeIn(key, again);
  }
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
      saved(key);
    },
    use: () => useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => value),
  };
}
