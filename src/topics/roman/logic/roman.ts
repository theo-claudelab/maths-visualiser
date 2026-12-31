export interface Roman {
  value: number;
  /** Which way round it was asked. */
  from: 'number' | 'numeral';
}
export const MAX = 3999;
export const SYMBOLS: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

/** The numeral in its parts, biggest first: 1966 → M, CM, L, X, V, I. */
export function parts(v: number): { value: number; text: string }[] {
  const out: { value: number; text: string }[] = [];
  for (const [n, s] of SYMBOLS) while (v >= n) (out.push({ value: n, text: s }), (v -= n));
  return out;
}
export const toRoman = (v: number) => parts(v).map((p) => p.text).join('');
/** null unless it's written properly (IIII and IC aren't). */
export function fromRoman(text: string): number | null {
  const s = text.toUpperCase();
  if (!/^[MDCLXVI]+$/.test(s)) return null;
  let v = 0;
  let rest = s;
  for (const [n, sym] of SYMBOLS) while (rest.startsWith(sym)) (v += n), (rest = rest.slice(sym.length));
  return !rest && v <= MAX && toRoman(v) === s ? v : null;
}

export function readRoman(input: string): Roman | 'range' | null {
  const s = input.trim().replace(/[?!]+$/, '').replace(/\s+/g, ' ').replace(/^what(?:'s| is) /i, '');
  // Three capitals or more that make a numeral: anything shorter could be initials
  if (/^[MDCLXVI]{3,}$/.test(s)) {
    const value = fromRoman(s);
    return value ? { value, from: 'numeral' } : null;
  }
  const number = (t: string): Roman | 'range' => {
    const value = Number(t.replace(/,/g, ''));
    return value >= 1 && value <= MAX ? { value, from: 'number' } : 'range';
  };
  let m = /^([\d,]+) (?:in|to|as) rom[a-z]*(?: n[a-z]*)?$/i.exec(s);
  if (m) return number(m[1]);
  m = /^([mdclxvi]+) (?:in|to|as) (?:a )?(?:normal |ordinary |arabic )?num[a-z]*$/i.exec(s);
  if (m) {
    const value = fromRoman(m[1]);
    return value ? { value, from: 'numeral' } : null;
  }
  m = /^roman(?: numerals?)?(?: (?:converter|calculator))?(?: (?:for |of )?(.+))?$/i.exec(s);
  if (!m) return null;
  if (!m[1]) return /numeral/i.test(s) ? { value: new Date().getFullYear(), from: 'number' } : null;
  if (/^[\d,]+$/.test(m[1])) return number(m[1]);
  const value = fromRoman(m[1]);
  return value ? { value, from: 'numeral' } : null;
}
export const romanQuestion = (v: number, from: Roman['from']) => (from === 'number' ? `${v} in roman numerals` : `roman numerals ${toRoman(v)}`);
