import { expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { asksProgress, daily, standings, streaks, weakest } from './progress';

const now = new Date(2026, 2, 10, 23, 30);
const d = dayOf(now);
const t = (ago: number, topic: string, right: number, wrong: number) => ({ day: d - ago, topic, right, wrong });
it('counts days in a row', () => {
  expect(streaks([t(3, 'a', 1, 0), t(2, 'a', 1, 0), t(1, 'b', 0, 1)], now)).toEqual({ now: 3, best: 3, today: false });
  expect(streaks([t(5, 'a', 1, 0), t(4, 'a', 1, 0), t(0, 'a', 1, 0)], now)).toEqual({ now: 1, best: 2, today: true });
  expect(streaks([t(2, 'a', 1, 0)], now).now).toBe(0);
  expect(streaks([], now)).toEqual({ now: 0, best: 0, today: false });
});
it('finds the weakest topics', () => {
  const log = [t(1, 'surds', 1, 9), t(1, 'ratio', 9, 1), t(1, 'area', 5, 5), t(1, 'lines', 0, 1), t(1, 'flashcards', 0, 20)];
  expect(weakest(log, now).map((s) => s.topic)).toEqual(['surds', 'area']);
  // Doing better lately counts for more than an old bad day
  expect(standings([t(60, 'surds', 0, 10), t(0, 'surds', 9, 1)], now)[0].share).toBeGreaterThan(0.75);
  expect(daily(log, now).at(-2)).toEqual({ day: d - 1, right: 15, wrong: 36 });
});
it('reads the question', () => {
  for (const q of ['progress', 'my progress', 'streak', 'my stats', 'weakest topics', 'practise progress']) expect(asksProgress(q), q).toBe(true);
  for (const q of ['progressive tax', 'stats 3 4 5', 'streaking']) expect(asksProgress(q), q).toBe(false);
});
