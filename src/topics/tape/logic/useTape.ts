import { useCallback, useEffect, useState } from 'react';
import { TapeError, askTape, forget, readPortfolios, useLinked } from './link';
import type { Link } from './link';
import { ratesFor, symbolsOf } from './portfolio';
import type { Kept, Prices } from './portfolio';

export interface Snap { kept: Kept; prices: Prices; /** When the prices came. */ at: number }
/** The last one is shared, so a tile and the page it opens don't both start from nothing. */
let last: (Snap & { device: string; read: number }) | null = null;
let going: { device: string; load: Promise<Snap> } | null = null;
/** Set when TAPE has taken this device off its list, so the page can say so. */
export let wasRemoved = false;
export const clearRemoved = () => void (wasRemoved = false);

async function load(l: Link): Promise<Snap> {
  const old = last?.device === l.device ? last : null;
  // What's held hardly changes, so it's asked for less often than the prices
  const fresh = old && Date.now() - old.read < 60_000;
  const kept = fresh ? old.kept : await readPortfolios(l);
  const symbols = symbolsOf(kept);
  // The S&P 500 says whether the market's open
  let prices = await askTape<Prices>('quotes', { symbols: [...new Set(['^GSPC', ...symbols])].slice(0, 200) });
  const rates = ratesFor(prices);
  if (rates.length) prices = { ...prices, ...(await askTape<Prices>('quotes', { symbols: rates })) };
  // A price that didn't come this time is better old than gone
  last = { device: l.device, kept, prices: { ...old?.prices, ...prices }, at: Date.now(), read: fresh ? old.read : Date.now() };
  return last;
}

/** Your portfolios with live prices, asked for again every so often while the page is being looked at. */
export function useTape(seconds: number): { link: Link | null; snap: Snap | null; trouble: boolean; retry: () => void } {
  const link = useLinked();
  const [snap, setSnap] = useState<Snap | null>(() => (link && last?.device === link.device ? last : null));
  const [trouble, setTrouble] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!link) return setSnap(null);
    let on = true;
    const go = () => {
      if (document.hidden) return;
      if (going?.device !== link.device) {
        const mine = { device: link.device, load: load(link).finally(() => going === mine && (going = null)) };
        going = mine;
      }
      going.load.then(
        (s) => on && (setSnap(s), setTrouble(false)),
        (e: unknown) => {
          if (!on) return;
          if (e instanceof TapeError && e.why === 'removed') ((wasRemoved = true), (last = null), forget());
          else setTrouble(true);
        },
      );
    };
    go();
    const t = setInterval(go, seconds * 1000);
    document.addEventListener('visibilitychange', go);
    return () => {
      on = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', go);
    };
  }, [link, seconds, turn]);
  return { link, snap, trouble, retry: useCallback(() => (setTrouble(false), setTurn((n) => n + 1)), []) };
}
