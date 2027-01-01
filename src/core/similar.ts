import { sayQuestion } from '@/core/region';
import { route } from './router';
import type { TopicModule } from './topic';

/**
 * "Try one like this": a new question of the same kind with different numbers.
 *
 * A topic can supply its own generator (topic.similar) when random numbers would break the question, like a
 * sequence that needs a pattern. Otherwise each number is nudged to a nearby random one, and an attempt only
 * counts if it's still recognised by the same topic, takes the same number of steps, and has an answer of the
 * same shape (a whole number stays a whole number, a surd stays a surd), so the method is the same.
 */
export function similarQuestion(input: string, topics: TopicModule[], rand: () => number = Math.random): string | null {
  const original = route(input, topics);
  if (original.kind !== 'match') return null;
  const module = original.module;
  // There may be hundreds of attempts, so leave out the quick-answer topics until there's one worth using
  const rivals = module.live ? topics : topics.filter((t) => !t.live);
  const stillOurs = (q: string) => {
    const r = route(q, topics);
    return r.kind === 'match' && r.module === module;
  };
  const steps = stepsOf(original.problem);
  const shape = shapeOf(steps);
  const start = performance.now();
  for (let attempt = 0; attempt < 600; attempt++) {
    // How much of its tries or its time is used up, whichever is more: a slow phone only gets through a few
    const used = Math.max(attempt / 600, (performance.now() - start) / 400);
    if (used >= 1) break;
    // First insist on an answer of the same shape; if that's rare (sin 30 is exact, sin 37 isn't), settle for the same method
    const strict = used < 0.5;
    const written = module.similar?.(original.problem, input, rand);
    const custom = written && sayQuestion(written);
    const candidate = custom ?? nudgeNumbers(input, rand);
    if (!candidate || candidate === input || (!custom && !sameRelations(input, candidate))) continue;
    let r;
    try {
      r = route(candidate, rivals);
    } catch {
      continue;
    }
    if (r.kind !== 'match' || r.module !== module) continue;
    // A topic's own generator already keeps the structure; otherwise check the method came out the same
    if (custom) {
      if (stillOurs(candidate)) return candidate;
      continue;
    }
    const s = stepsOf(r.problem);
    // Last resort (towards the end): the same topic will do, even if the method changes a little
    if (used >= 0.8 || (s.length === steps.length && (!strict || shapeOf(s) === shape))) {
      if (stillOurs(candidate)) return candidate;
    }
  }
  return null;
}

/** Whether there's anything to change: numbers to swap, or the topic's own generator. */
export const canMakeSimilar = (input: string, module: TopicModule) => !module.live && (!!module.similar || /\d/.test(input));

const stepsOf = (problem: unknown): { latex?: string }[] => {
  const s = (problem as { steps?: { latex?: string }[] } | null)?.steps;
  return Array.isArray(s) ? s : [];
};
/** The final answer with every number replaced by # (#.# for decimals): "x = #", "#\sqrt{#}", "\frac{#}{#}". */
const shapeOf = (steps: { latex?: string }[]) => (steps.at(-1)?.latex ?? '').replace(/\d+\.\d+/g, '#.#').replace(/\d+/g, '#');

const NUMBER = /(-?)(\d+(?:\.\d+)?)/g;

/**
 * Swap each number for a nearby one of the same kind (whole or decimal, same sign). The same number is always
 * swapped for the same new one, so "0<x≤10, 10<x≤20" stays joined up.
 */
function nudgeNumbers(input: string, rand: () => number): string {
  const swaps = new Map<string, string>();
  return input.replace(NUMBER, (whole, sign: string, digits: string, at: number, all: string) => {
    const before = all.slice(Math.max(0, at - 9), at);
    const after = all.slice(at + whole.length, at + whole.length + 16);
    // Leave alone: powers and their base (10⁻³), place values ("nearest 100"), accuracy ("2 dp", "3 sf"),
    // how many terms, and 0 and 1, which shape the question
    if (/\^\s*\(?$/.test(before) || /nearest\s*$/i.test(before) || /^\s*(?:d\.?p\b|s\.?f\b|decimal|sig|st\b|nd\b|rd\b|th\b|terms?\b)/i.test(after)) return whole;
    if (digits === '10' && /^\s*(?:\^|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻])/.test(after)) return whole;
    const value = Number(digits);
    if (value === 0 || value === 1) return whole;
    if (!swaps.has(digits)) {
      const dp = digits.split('.')[1]?.length ?? 0;
      const lo = Math.max(dp ? 0.1 : 2, value * 0.4);
      const hi = value * 1.6 + (dp ? 0.5 : 3);
      let out = digits;
      for (let tries = 0; tries < 6 && Number(out) === value; tries++) {
        const v = lo + rand() * (hi - lo);
        out = dp ? v.toFixed(dp) : String(Math.round(v));
      }
      swaps.set(digits, Number(out) > 0 ? out : digits);
    }
    return sign + swaps.get(digits)!;
  });
}

/**
 * Pairs of numbers written next to each other (a/b, a:b, a, b, a < b) keep the same order: a proper
 * fraction stays proper, a 2:3 ratio doesn't become 5:5, a list going up still goes up.
 */
function sameRelations(a: string, b: string): boolean {
  const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
  const pairs = (s: string) =>
    // "a/b", "a:b", "a, b", "a < b", and interval ends "a < x ≤ b"
    [...s.matchAll(/(-?\d+(?:\.\d+)?)(\s*[/:,<>≤≥]\s*(?:[a-z]\s*[<>≤≥]\s*)?)(?=(-?\d+(?:\.\d+)?))/g)].map((m) => {
      const [p, q] = [Number(m[1]), Number(m[3])];
      // Fractions and ratios also keep whether they're already in their simplest form
      const simplest = /[/:]/.test(m[2]) && Number.isInteger(p) && Number.isInteger(q) ? (gcd(Math.abs(p), Math.abs(q)) === 1 ? 's' : 'n') : '';
      return `${Math.sign(p - q)}${simplest}`;
    });
  const x = pairs(a);
  const y = pairs(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}
