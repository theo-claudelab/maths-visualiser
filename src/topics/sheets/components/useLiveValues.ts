import { useEffect, useMemo, useState } from 'react';
import { exchange, fetchRates } from '@/topics/currency/logic/currency';
import { findAsset } from '@/topics/combine/logic/combine';
import { fetchShare } from '@/topics/stocks/logic/stocks';
import type { Live } from '../logic/sheet';

type Value = { value: number; money: string | null } | null;
const kept = new Map<string, { at: number; value: Value }>();
const FRESH = 5 * 60_000;

async function load(key: string, signal: AbortSignal): Promise<Value> {
  const [kind, a, b] = key.split(':');
  if (kind === 'rate') {
    const v = exchange(1, a, b, await fetchRates(signal));
    return v === null ? null : { value: v, money: b };
  }
  const asset = findAsset(a);
  if (!asset) return null;
  const q = await fetchShare(asset.symbol ? { symbol: asset.symbol } : { text: asset.name }, '1D', signal);
  return q.currency === 'GBp' ? { value: q.price / 100, money: 'GBP' } : { value: q.price, money: asset.symbol?.startsWith('^') ? null : q.currency };
}

/** Prices and exchange rates for a sheet. Waits for a pause, so a name that's half typed isn't looked up. */
export function useLiveValues(keys: string[]): Live {
  const [n, setN] = useState(0);
  const wanted = keys.join('|');
  useEffect(() => {
    if (!wanted) return;
    const abort = new AbortController();
    const get = () => {
      for (const k of wanted.split('|')) {
        const had = kept.get(k);
        if (had && Date.now() - had.at < FRESH) continue;
        load(k, abort.signal).catch(() => had?.value ?? null).then((value) => {
          if (abort.signal.aborted) return;
          kept.set(k, { at: Date.now(), value });
          setN((x) => x + 1);
        });
      }
    };
    const t = setTimeout(get, 500);
    const again = setInterval(() => !document.hidden && get(), FRESH);
    return () => {
      clearTimeout(t);
      clearInterval(again);
      abort.abort();
    };
  }, [wanted]);
  return useMemo(() => (k: string) => kept.get(k)?.value, [n, wanted]);
}
