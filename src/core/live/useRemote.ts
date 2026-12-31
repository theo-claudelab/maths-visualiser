import { useEffect, useState } from 'react';

const cache = new Map<string, { at: number; data: unknown }>();
const FRESH = 10 * 60_000;

const cached = <T,>(key: string | null): T | undefined => {
  const hit = key === null ? undefined : cache.get(key);
  return hit && Date.now() - hit.at < FRESH ? (hit.data as T) : undefined;
};

export interface Remote<T> {
  data: T | undefined;
  /** The data is for the previous key: the new one is still on its way. */
  stale: boolean;
  error: string | null;
  retry: () => void;
}

/**
 * Data from the internet that keeps up with typing: waits for a short pause before asking, drops
 * answers that arrive after the question changed, and keeps showing the last one until then.
 * `key` identifies the request; null means nothing to ask for.
 */
export function useRemote<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, delay = 300): Remote<T> {
  const [state, setState] = useState<{ key: string | null; data?: T; error: string | null }>({ key: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (key === null || cached(key) !== undefined) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      load(abort.signal).then(
        (data) => {
          if (abort.signal.aborted) return;
          cache.set(key, { at: Date.now(), data });
          setState({ key, data, error: null });
        },
        (e: unknown) => {
          if (abort.signal.aborted) return;
          setState({ key, error: e instanceof RemoteError ? e.message : "Couldn't reach the service. Check your connection and try again." });
        },
      );
    }, delay);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [key, attempt]); // load is described by key

  const retry = () => {
    setState({ key: null, error: null });
    setAttempt((n) => n + 1);
  };
  const hit = cached<T>(key);
  // Remember the newest answer, so there's something to show while the next one loads
  useEffect(() => {
    if (hit !== undefined) setState((s) => (s.data === hit ? s : { key, data: hit, error: null }));
  }, [hit, key]);
  if (key === null) return { data: undefined, stale: false, error: null, retry };
  if (hit !== undefined) return { data: hit, stale: false, error: null, retry };
  return { data: state.data, stale: state.key !== key, error: state.key === key ? state.error : null, retry };
}

/** An error whose message is written for the person reading it. */
export class RemoteError extends Error {
  name = 'RemoteError';
}

export async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new RemoteError(res.status === 429 ? 'Too many requests just now. Try again in a minute.' : `The service had a problem (${res.status}).`);
  return (await res.json()) as T;
}
