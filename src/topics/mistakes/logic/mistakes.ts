import { dayOf } from '@/core/log';
import { storedList } from '@/core/stored';
import { SLIPS } from './slips';
import type { Slip } from './slips';

/** A practice question that went wrong, and how. */
export interface Mistake {
  q: string;
  topic: string;
  day: number;
  slip: Slip | null;
  /** What was answered. */
  wrote: string;
  /** How many questions like it have been right since. Two, and it counts as sorted. */
  since?: number;
}
export const SORTED = 2;
export const mistakes = storedList<Mistake>('mistakes', []);

export const active = (all: Mistake[]) => all.filter((m) => (m.since ?? 0) < SORTED);
export function addMistake(all: Mistake[], m: Omit<Mistake, 'day' | 'since'>, now = new Date()): Mistake[] {
  return [{ ...m, day: dayOf(now) }, ...all.filter((x) => x.q !== m.q)].slice(0, 120);
}
/** A right answer to a question made from one that went wrong. */
export const putRight = (all: Mistake[], seed: string): Mistake[] => (all.some((m) => m.q === seed) ? all.map((m) => (m.q === seed ? { ...m, since: (m.since ?? 0) + 1 } : m)) : all);

export interface Habit { slip: Slip; times: number; left: Mistake[]; topics: string[] }
/** The slips made more than once, commonest first. */
export function habits(all: Mistake[]): Habit[] {
  return (Object.keys(SLIPS) as Slip[])
    .map((slip) => {
      const mine = all.filter((m) => m.slip === slip);
      return { slip, times: mine.length, left: active(mine), topics: [...new Set(mine.map((m) => m.topic))] };
    })
    .filter((h) => h.times > 1 && h.left.length > 0)
    .sort((a, b) => b.left.length - a.left.length || b.times - a.times);
}
/** Questions to make a practice round from: one kind of slip, or everything that still needs work. */
export const seedsFor = (all: Mistake[], slip?: string): string[] => active(all).filter((m) => !slip || m.slip === slip).slice(0, 10).map((m) => m.q);

export const asksMistakes = (input: string) => /^(?:(?:show|see|open|review|what are) )?(?:me )?my (?:common |usual |past )?(?:mistakes|errors|slips)$|^(?:common )?mistakes i(?:'ve)? ma[kd]e$|^what do i (?:keep )?get(?:ting)? wrong$/i.test(input.trim().replace(/\?$/, ''));
