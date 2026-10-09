import type { CheckResult } from '@/core/steps/types';
import type { TrigSolution } from './trig';

const NONE = /^(none|no( real)? (solutions?|answers?)|undefined)$/i;

/** Read a number like 6.7, 1/2, √3/2 or -0.5. */
function read(s: string): number | null {
  const t = s.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/°|deg(rees?)?$/i, '');
  const sq = /^(-?)(\d*)√(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(t);
  if (sq) return (sq[1] ? -1 : 1) * Number(sq[2] || 1) * Math.sqrt(Number(sq[3])) / Number(sq[4] ?? 1);
  const fr = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(t);
  if (fr) return Number(fr[1]) / Number(fr[2]);
  return /^-?\d+(?:\.\d+)?$/.test(t) ? Number(t) : null;
}

/** Accepts "30", "x = 30°", "6.7", "1/2", "√3/2", or "30, 150" for an equation. */
export function checkTrig(input: string, sol: TrigSolution): CheckResult {
  const text = input.trim();
  if (!text) return { status: 'invalid', message: 'Type your answer first.' };
  if (NONE.test(text)) {
    return sol.values.length ? { status: 'incorrect', message: 'There is an answer. Try again.' } : { status: 'correct', message: sol.kind === 'value' ? 'Correct! It is undefined.' : 'Correct! There are no solutions.' };
  }
  const chunks = text
    // Drop labels like "x =", "θ ≈" or "opposite ="
    .replace(/[^\s\d.,;√/-]+\s*[=≈]/g, '')
    .split(/,|;|\bor\b|\band\b/)
    .map((c) => c.trim())
    .filter(Boolean);
  const got: number[] = [];
  for (const c of chunks) {
    const n = read(c);
    if (n === null) return { status: 'invalid', message: `I couldn't read "${c}" as a number.` };
    got.push(n);
  }
  // Exact answers must match; rounded ones to 1 d.p. (4 d.p. for a calculator value)
  const tol = sol.exact ? 1e-6 : sol.kind === 'value' ? 0.00006 : 0.051;
  const matches = (target: number, x: number) => Math.abs(target - x) <= tol;
  const hit = sol.values.filter((v) => got.some((x) => matches(v, x)));
  const wrong = got.filter((x) => !sol.values.some((v) => matches(v, x)));
  if (!wrong.length && hit.length === sol.values.length) return { status: 'correct', message: sol.values.length > 1 ? 'Correct! Both solutions.' : 'Correct!' };
  if (!wrong.length) return { status: 'partial', message: 'That one is right, but there is another solution between 0° and 360°.' };
  if (wrong.some((x) => sol.values.some((v) => Math.abs(v - x) < 0.6))) return { status: 'partial', message: 'Close! Check your rounding: give it to 1 decimal place.' };
  if (sol.kind === 'right' || sol.kind === 'triangle') return { status: 'incorrect', message: 'Not quite. Check which sides you labelled, and that your calculator is in degrees.' };
  return { status: 'incorrect', message: 'Not quite. Try again.' };
}
