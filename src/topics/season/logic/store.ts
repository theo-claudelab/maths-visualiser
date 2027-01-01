import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { storedList } from '@/core/stored';
import { LOOKS, isSouth, lookFor } from './looks';
import type { Look, LookId, Showing } from './looks';

export type Choice = 'auto' | 'off' | LookId;
// A list of one, as that's what every part of the page can watch. How a device looks is its own business, so it isn't synced
const kept = storedList<Choice>('season-look', []);
const read = (l: Choice[]): Choice => (l[0] === 'off' || (l[0] && l[0] in LOOKS) ? l[0] : 'auto');
export const choose = (c: Choice) => kept.set(c === 'auto' ? [] : [c]);
export const useChoice = () => read(kept.use());

// A look being tried on. It's never kept: reloading the page, or asking something, puts things back
let trying: LookId | null = null;
const watching = new Set<() => void>();
export const tryOn = (id: LookId | null) => {
  trying = id;
  watching.forEach((f) => f());
};
export const useTrying = () => useSyncExternalStore((f) => (watching.add(f), () => void watching.delete(f)), () => trying);

const dayOf = () => new Date().toDateString();
/** Today, kept up to date for a page that's left open past midnight. */
export function useToday(): Date {
  const [day, setDay] = useState(dayOf);
  useEffect(() => {
    const check = () => setDay(dayOf());
    const t = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return useMemo(() => new Date(), [day]); // the same one all day
}
const south = isSouth(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
/** How the page looks now, or null with it turned off. */
export function useLook(): (Showing & { look: Look }) | null {
  const [kept, today, trial] = [useChoice(), useToday(), useTrying()];
  const choice = trial ?? kept;
  return useMemo(() => {
    if (choice === 'off') return null;
    const s = choice === 'auto' ? lookFor(today, south) : { id: choice, hello: LOOKS[choice].hello, doodle: true };
    return { ...s, look: LOOKS[s.id] };
  }, [choice, today]);
}
export const autoLook = (today: Date) => lookFor(today, south);
