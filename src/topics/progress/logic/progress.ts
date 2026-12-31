import { dayOf } from '@/core/log';
import type { Tally } from '@/core/log';

export const asksProgress = (input: string) => /^(?:(?:show|see|open|check) )?(?:me )?(?:my )?(?:progress|streaks?|(?:practi[cs]e|study|learning) (?:progress|stats|streak|history)|stats|weak(?:est)? (?:topics|spots|areas|points))$/i.test(input.trim().replace(/\?$/, ''));

/** Days in a row with at least one answer, and the longest ever. Today not being done yet doesn't break it. */
export function streaks(log: Tally[], now: Date): { now: number; best: number; today: boolean } {
  const days = [...new Set(log.map((t) => t.day))].sort((a, b) => a - b);
  const today = dayOf(now);
  let best = 0;
  let run = 0;
  let last = -Infinity;
  for (const d of days) {
    run = d === last + 1 ? run + 1 : 1;
    last = d;
    best = Math.max(best, run);
  }
  return { now: last >= today - 1 ? run : 0, best, today: last === today };
}
export interface Standing { topic: string; right: number; of: number; share: number }
/** How each topic is going lately, weakest first. Old answers fade, so getting better shows. */
export function standings(log: Tally[], now: Date): Standing[] {
  const today = dayOf(now);
  const by = new Map<string, { right: number; of: number; r: number; o: number }>();
  for (const t of log) {
    if (t.topic === 'flashcards') continue;
    const s = by.get(t.topic) ?? { right: 0, of: 0, r: 0, o: 0 };
    const weight = 0.5 ** ((today - t.day) / 14);
    s.right += t.right;
    s.of += t.right + t.wrong;
    s.r += t.right * weight;
    s.o += (t.right + t.wrong) * weight;
    by.set(t.topic, s);
  }
  // One right out of one isn't 100% sure, nor one wrong 0%: lean towards the middle until there's more to go on
  return [...by].map(([topic, s]) => ({ topic, right: s.right, of: s.of, share: (s.r + 1) / (s.o + 2) })).sort((a, b) => a.share - b.share || b.of - a.of);
}
/** The ones worth working on: at least a few answers, and not already going well. */
export const weakest = (log: Tally[], now: Date, most = 4): Standing[] => standings(log, now).filter((s) => s.of >= 3 && s.share < 0.8).slice(0, most);
/** Right and wrong for each of the last `n` days, oldest first. */
export function daily(log: Tally[], now: Date, n = 14): { day: number; right: number; wrong: number }[] {
  const today = dayOf(now);
  return Array.from({ length: n }, (_, i) => {
    const day = today - n + 1 + i;
    const on = log.filter((t) => t.day === day);
    return { day, right: on.reduce((a, t) => a + t.right, 0), wrong: on.reduce((a, t) => a + t.wrong, 0) };
  });
}
