import type { CheckResult } from '@/core/steps/types';

/** The ways answers go wrong that can be told from the answer alone. */
export type Slip = 'sign' | 'direction' | 'flipped' | 'order' | 'places' | 'double' | 'square' | 'rounding' | 'one';
export const SLIPS: Record<Slip, { name: string; spotted: string; tip: string }> = {
  sign: { name: 'Plus and minus signs', spotted: 'Right, apart from a plus or minus sign.', tip: 'Write every sign, even in steps you could do in your head. A minus in front of parentheses changes every sign inside, and two minuses make a plus.' },
  direction: { name: 'Inequality signs', spotted: 'Right, apart from which way the sign points.', tip: 'Flip the sign when you multiply or divide both sides by a negative number. Then try a number from your answer in the original.' },
  flipped: { name: 'Upside-down fractions', spotted: 'That fraction is upside down.', tip: 'Before dividing, say which number goes on top: “rise over run”, “part over whole”. Only flip the fraction you are dividing by.' },
  order: { name: 'Numbers the wrong way round', spotted: 'Right numbers, in the wrong order.', tip: 'Coordinates go across, then up: x comes first. In a ratio, the order of the numbers follows the order of the words.' },
  places: { name: 'Decimal points', spotted: 'Right digits, but the decimal point is in the wrong place.', tip: 'Estimate first. If you expect about 40 and get 4, the decimal point has moved. Check units and powers of 10 too.' },
  double: { name: 'Missing twos', spotted: 'That is out by a factor of 2.', tip: 'Look for a ½ in the formula, like the area of a triangle, or a radius used in place of a diameter.' },
  square: { name: 'Squares and square roots', spotted: 'One square or square root too many or too few.', tip: 'Check the last line: if it says x² = 25, there is still a square root to do.' },
  rounding: { name: 'Rounding', spotted: 'Very close: check how you rounded.', tip: 'Keep every digit until the end and round once. 5 or more rounds up.' },
  one: { name: 'Small counting slips', spotted: 'Only 1 out.', tip: 'Do the last sum again a different way: if you subtracted, add back to check.' },
};

const NUM = /\d+(?:\.\d+)?/g;
/** Every version of the answer with one number changed. */
const each = (a: string, change: (n: number, text: string) => (number | null)[]): string[] =>
  [...a.matchAll(NUM)].filter((m) => a[m.index - 1] !== '^').flatMap((m) =>
    change(Number(m[0]), m[0]).flatMap((v) => (v === null || !Number.isFinite(v) ? [] : [a.slice(0, m.index) + Number(v.toPrecision(12)) + a.slice(m.index + m[0].length)])),
  );
const signs = (a: string): string[] => {
  const s = a.replace(/−/g, '-');
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '-') out.push(s.slice(0, i) + (/[\w)²³]\s*$/.test(s.slice(0, i)) ? '+' : '') + s.slice(i + 1));
    else if (s[i] === '+') out.push(`${s.slice(0, i)}-${s.slice(i + 1)}`);
  }
  // A minus that was left off the start of a number or a term
  for (const m of s.matchAll(/(^|[=<>≤≥,(]|\b(?:or|and)\b)(\s*)(?=[\dа-яa-z√(])/gi)) {
    const at = m.index + m[0].length;
    if (!/^\s*[a-z]\s*[=<>≤≥]/i.test(s.slice(at))) out.push(`${s.slice(0, at)}-${s.slice(at)}`);
  }
  // Every sign the other way round
  const numbers = [...s.matchAll(/(-?)(\d+(?:\.\d+)?)/g)];
  if (numbers.length > 1 && /,|\bor\b|\band\b/.test(s)) out.push(s.replace(/(-?)(\d+(?:\.\d+)?)/g, (_, m: string, n: string) => (m ? n : `-${n}`)));
  return out;
};
const TRIES: [Slip, (a: string) => string[]][] = [
  ['sign', signs],
  ['direction', (a) => (/[<>≤≥]/.test(a) ? [a.replace(/[<>≤≥]/g, (c) => ({ '<': '>', '>': '<', '≤': '≥', '≥': '≤' })[c]!)] : [])],
  ['flipped', (a) => [...a.matchAll(/(\d+)\s*\/\s*(\d+)/g)].map((m) => a.slice(0, m.index) + `${m[2]}/${m[1]}` + a.slice(m.index + m[0].length))],
  ['order', (a) => { const m = /^(.*?)(-?\d+(?:\.\d+)?)(\s*[,:]\s*)(-?\d+(?:\.\d+)?)(\D*)$/.exec(a); return m ? [m[1] + m[4] + m[3] + m[2] + m[5]] : []; }],
  ['places', (a) => each(a, (n) => [n * 10, n / 10, n * 100, n / 100, n * 1000, n / 1000])],
  ['double', (a) => each(a, (n) => [n * 2, n / 2])],
  ['square', (a) => each(a, (n) => [n > 1 ? n * n : null, n > 1 && Number.isInteger(Math.sqrt(n)) ? Math.sqrt(n) : null])],
  ['rounding', (a) => each(a, (n, t) => { const unit = 10 ** -(t.split('.')[1]?.length ?? 0); return unit < 1 ? [n + unit, n - unit] : [null]; })],
  ['one', (a) => each(a, (n) => [n + 1, n - 1])],
];

/** What went wrong with an answer: the one small change that would have made it right, if there is one. */
export function slipIn(answer: string, check: (a: string) => CheckResult): Slip | null {
  for (const [slip, tries] of TRIES)
    for (const t of new Set(tries(answer.trim())))
      try {
        if (t !== answer && check(t).status === 'correct') return slip;
      } catch {
        /* not something that reads as an answer */
      }
  return null;
}
