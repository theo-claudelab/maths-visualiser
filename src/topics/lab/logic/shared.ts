import type { CheckResult } from '@/core/steps/types';
import { leadingNumber, nearly, right, unclear, wrong } from '@/core/worked';

export class LabError extends Error {}
/** "1.5 × 10^-3" or "1.5e-3" as a number, and the unit after it ignored. */
export const num = (s: string) => leadingNumber(s)?.value ?? NaN;
/** Marks a number, within `off` (or 1% of it). */
export const checkNumber = (want: number, help: string, off = 0) => (typed: string): CheckResult => {
  const n = leadingNumber(typed.trim().replace(/^[^\d.−-]*[=≈]\s*/, '').replace(/−/g, '-').replace(/^[$£€]/, ''));
  if (!n) return unclear('Type a number.');
  const gap = Math.abs(n.value - want);
  const near = Math.max(off, Math.abs(want) * 0.01, 1e-15);
  return gap <= near ? right() : gap <= near * 4 ? nearly("Very close. Don't round until the end.") : wrong(help);
};
export const NUMBER = '(?:\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)(?:\\s*[×x*]\\s*10\\s*\\^?\\s*[-−]?\\d+|\\s*[×x*]\\s*10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+|e[-+]?\\d+)?';
export const round = (v: number, dp: number) => Number(v.toFixed(dp));
