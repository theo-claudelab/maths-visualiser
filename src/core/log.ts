import { storedList } from './stored';

/** How many days since 1970 it is where you are, so days line up with your own midnight. */
export const dayOf = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
/** One day's answers on one topic. */
export interface Tally { day: number; topic: string; right: number; wrong: number }
export const log = storedList<Tally>('practice-log', []);
const KEEP = 400;

/** Counts an answer, from practice or flashcards, for the progress page. */
export function record(topic: string, right: boolean, now = new Date()) {
  const day = dayOf(now);
  const all = log.get().filter((t) => t.day > day - KEEP);
  const i = all.findIndex((t) => t.day === day && t.topic === topic);
  const was = all[i] ?? { day, topic, right: 0, wrong: 0 };
  const next = { ...was, right: was.right + (right ? 1 : 0), wrong: was.wrong + (right ? 0 : 1) };
  log.set(i < 0 ? [...all, next] : all.map((t, k) => (k === i ? next : t)));
}
/** Midnight at the start of a day number, where you are. */
export const dateOf = (day: number): Date => {
  const u = new Date(day * 86_400_000);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
};
