import { useCallback, useEffect, useState } from 'react';
import { onTakeIn, saved } from '../stored';

/** The current location hash split into path segments, e.g. "#/inequalities/solve" → ["inequalities", "solve"]. */
export function useHashRoute(): [string[], (path: string) => void] {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [segments, setSegments] = useState(read);
  useEffect(() => {
    const onChange = () => setSegments(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const navigate = useCallback((path: string) => {
    window.location.hash = '/' + path.replace(/^\//, '');
  }, []);
  return [segments, navigate];
}

/** useState that remembers its value in localStorage. Falls back silently when storage is unavailable. */
export function useStoredState<T>(key: string, initial: T, override?: T | null): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    if (override !== undefined && override !== null) return override;
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      const next = JSON.stringify(value);
      if (localStorage.getItem(key) === next) return;
      localStorage.setItem(key, next);
      saved(key);
    } catch {
      /* storage unavailable: keep working in memory */
    }
  }, [key, value]);
  useEffect(
    () =>
      onTakeIn(key, () => {
        try {
          setValue(JSON.parse(localStorage.getItem(key) ?? 'null') as T);
        } catch {
          /* not readable: keep what's here */
        }
      }),
    [key],
  );
  return [value, setValue];
}

/** Debounce a fast-changing value (e.g. typing) so expensive work runs once typing pauses. */
export function useDebounced<T>(value: T, ms = 150): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
