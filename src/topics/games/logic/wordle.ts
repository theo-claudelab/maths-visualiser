import { dayNumber } from './numbers';
import { ANSWERS, GUESSES } from './words';

export const LETTERS = 5;
export const TRIES = 6;
export type Mark = 'right' | 'near' | 'no';

const at = (list: string, i: number) => list.slice(i * LETTERS, (i + 1) * LETTERS);
export const ANSWER_COUNT = ANSWERS.length / LETTERS;
/** The same word for everyone, all day. */
export const wordOfTheDay = (d: Date) => at(ANSWERS, dayNumber(d) % ANSWER_COUNT);
export const randomWord = (rand: () => number = Math.random) => at(ANSWERS, Math.floor(rand() * ANSWER_COUNT));

let known: Set<string> | null = null;
export function isWord(w: string): boolean {
  known ??= new Set(Array.from({ length: GUESSES.length / LETTERS }, (_, i) => at(GUESSES, i)));
  return known.has(w);
}

/** Right letters first, then the ones that are elsewhere, using up each letter of the answer once. */
export function mark(guess: string, answer: string): Mark[] {
  const out: Mark[] = [...guess].map((c, i) => (c === answer[i] ? 'right' : 'no'));
  const left = [...answer].filter((c, i) => c !== guess[i]);
  [...guess].forEach((c, i) => {
    const k = out[i] === 'right' ? -1 : left.indexOf(c);
    if (k < 0) return;
    out[i] = 'near';
    left.splice(k, 1);
  });
  return out;
}
/** The best thing known about each letter so far. */
export function keyMarks(guesses: string[], answer: string): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  const rank = { no: 0, near: 1, right: 2 };
  for (const g of guesses) mark(g, answer).forEach((m, i) => (out[g[i]] = out[g[i]] && rank[out[g[i]]] >= rank[m] ? out[g[i]] : m));
  return out;
}
export const grid = (guesses: string[], answer: string) => guesses.map((g) => mark(g, answer).map((m) => ({ right: '🟩', near: '🟨', no: '⬛' })[m]).join('')).join('\n');
