import type { CheckResult, Line, Step } from './steps/types';

/** A worked solution that knows how to ask about itself and mark an answer: all the subjects besides math use these. */
export interface Worked {
  steps: Step[];
  start: Line;
  /** What to do, for practice, when the question itself doesn't say. */
  say?: string;
  /** What an answer looks like. */
  like: string;
  check: (answer: string) => CheckResult;
}

export const right = (message = 'Correct!'): CheckResult => ({ status: 'correct', message });
export const wrong = (message: string): CheckResult => ({ status: 'incorrect', message });
export const nearly = (message: string): CheckResult => ({ status: 'partial', message });
export const unclear = (message: string): CheckResult => ({ status: 'invalid', message });

/** Plain words inside math. Its special characters are only special outside \text. */
export const words = (s: string) => `\\text{${s.replace(/[\\{}$&#^_%~]/g, (c) => (c === '\\' || c === '^' || c === '~' ? ' ' : `\\${c}`))}}`;
export const pickFrom = <T>(from: readonly T[], rand: () => number): T => from[Math.floor(rand() * from.length)];

/** Rounded to 3 significant figures unless it's already short, and whether that changed it. */
export function threeFigures(v: number): { value: number; rounded: boolean } {
  const clean = Number(v.toPrecision(12));
  const short = Number(v.toPrecision(3));
  // Whole numbers and ones with up to 4 figures are fine as they are
  const figures = clean.toExponential().replace(/e.*|[-.]/g, '').length;
  return figures <= 4 || (Number.isInteger(clean) && Math.abs(clean) < 1e6) ? { value: clean, rounded: false } : { value: short, rounded: true };
}

/** 1,200,000 or 3 × 10⁸, as LaTeX. */
export function numberTex(v: number): string {
  if (v !== 0 && (Math.abs(v) >= 1e7 || Math.abs(v) < 1e-4)) {
    const [m, e] = v.toExponential().split('e');
    return `${Number(Number(m).toPrecision(6))} \\times 10^{${Number(e)}}`;
  }
  const [whole, dp] = String(Number(v.toPrecision(12))).split('.');
  return (whole.replace('-', '').length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, '{,}') : whole) + (dp ? `.${dp}` : '');
}
/** The same, as plain text that can be typed back in. */
export function numberText(v: number): string {
  if (v !== 0 && (Math.abs(v) >= 1e7 || Math.abs(v) < 1e-4)) {
    const [m, e] = v.toExponential().split('e');
    return `${Number(Number(m).toPrecision(6))} × 10^${Number(e)}`;
  }
  return String(Number(v.toPrecision(12)));
}
/** "3 × 10^8", "3e8", "1,200" or "0.5" at the start of some text, and what's after it. */
export function leadingNumber(s: string): { value: number; rest: string } | null {
  const m = /^\s*([-−]?(?:\d[\d,]*(?:\.\d+)?|\.\d+))(?:\s*[×x*]\s*10\s*(?:\^\s*\(?\s*([-−]?\d+)\)?|([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))|e([-+]?\d+))?/i.exec(s);
  if (!m) return null;
  const raised = m[3] && [...m[3]].map((c) => (c === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join('');
  const power = Number((m[2] ?? raised ?? m[4] ?? '0').replace('−', '-'));
  return { value: Number(m[1].replace(/,/g, '').replace('−', '-')) * 10 ** power, rest: s.slice(m[0].length) };
}
