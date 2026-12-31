import { LOCALE, by } from '@/core/region';
import { getJson } from '@/core/live/useRemote';

export interface Money {
  amount: number;
  from: string;
  to: string | null;
}
/** Code → [name, words people use for it]. */
export const CURRENCIES: Record<string, [string, string]> = {
  GBP: ['British pound', 'pound,sterling,quid,british pound,pound sterling'],
  USD: ['US dollar', 'dollar,us dollar,american dollar,buck'],
  EUR: ['Euro', 'euro'],
  JPY: ['Japanese yen', 'yen,japanese yen'],
  AUD: ['Australian dollar', 'australian dollar,aussie dollar'],
  CAD: ['Canadian dollar', 'canadian dollar'],
  CHF: ['Swiss franc', 'swiss franc,franc'],
  CNY: ['Chinese yuan', 'yuan,chinese yuan,rmb,renminbi'],
  INR: ['Indian rupee', 'rupee,indian rupee'],
  NZD: ['New Zealand dollar', 'new zealand dollar,kiwi dollar'],
  SEK: ['Swedish krona', 'krona,swedish krona'],
  NOK: ['Norwegian krone', 'norwegian krone'],
  DKK: ['Danish krone', 'danish krone'],
  PLN: ['Polish zloty', 'zloty,polish zloty'],
  CZK: ['Czech koruna', 'koruna,czech koruna'],
  HUF: ['Hungarian forint', 'forint'],
  RON: ['Romanian leu', 'leu,lei'],
  TRY: ['Turkish lira', 'lira,turkish lira'],
  ILS: ['Israeli shekel', 'shekel'],
  ZAR: ['South African rand', 'rand,south african rand'],
  BRL: ['Brazilian real', 'real,reais,brazilian real'],
  MXN: ['Mexican peso', 'peso,mexican peso'],
  SGD: ['Singapore dollar', 'singapore dollar'],
  HKD: ['Hong Kong dollar', 'hong kong dollar'],
  KRW: ['South Korean won', 'won,korean won'],
  THB: ['Thai baht', 'baht'],
  MYR: ['Malaysian ringgit', 'ringgit'],
  IDR: ['Indonesian rupiah', 'rupiah'],
  PHP: ['Philippine peso', 'philippine peso'],
  ISK: ['Icelandic króna', 'icelandic krona'],
};
/** The money used here. */
export const HOME = by('USD', 'GBP');
const SIGNS: Record<string, string> = { '£': 'GBP', $: 'USD', '€': 'EUR', '¥': 'JPY', '₹': 'INR', '₩': 'KRW', '₺': 'TRY', '₪': 'ILS', a$: 'AUD', c$: 'CAD', us$: 'USD', nz$: 'NZD', hk$: 'HKD' };
const WORDS = new Map<string, string>(Object.entries(SIGNS));
for (const [code, [, words]] of Object.entries(CURRENCIES)) for (const w of [code.toLowerCase(), ...words.split(',')]) WORDS.set(w, code).set(`${w}s`, code);

const find = (s: string) => WORDS.get(s.trim()) ?? null;
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, bn: 1e9, billion: 1e9 };

export function readMoney(input: string): Money | null {
  const s = input.trim().toLowerCase().replace(/[?=]+$/, '').replace(/\s+/g, ' ').replace(/^(?:what(?:'s| is) |convert |how much is )/, '').trim();
  if (/^(?:currency|money|exchange rates?)(?: convert(?:er|or))?$/.test(s)) return { amount: 1, from: HOME, to: 'EUR' };
  // £50 · 50 euros · £50 in euros · usd to gbp
  const m = /^((?:us|a|c|nz|hk)?[£$€¥₹₩₺₪])? ?(\d[\d,]*(?:\.\d+)?|\.\d+)?(?: ?(k|m|bn|thousand|million|billion)(?![a-z]))?(?: ?([a-z][a-z ]*?|[£$€¥₹₩₺₪]))??(?: ?(?<![a-z])(?:in|to|into|as)(?: ([a-z£$€¥₹₩₺₪ ]*))?)?$/.exec(s);
  if (!m) return null;
  const [, sign, digits, scale, word, target] = m;
  if (sign && word) return null;
  const from = sign ? SIGNS[sign] : word ? find(word) : null;
  if (!from) return null;
  const to = target ? find(target) : null;
  if (target && !to && ![...WORDS.keys()].some((w) => w.startsWith(target))) return null;
  // A currency on its own is just a word; and pounds can be a weight
  if (!digits && !to) return null;
  if (!digits && sign) return null;
  return { amount: (digits ? Number(digits.replace(/,/g, '')) : 1) * (scale ? SCALE[scale] : 1), from, to: to === from ? null : to };
}

export interface Rates {
  date: string;
  /** How much of each currency one euro buys. */
  perEuro: Record<string, number>;
}
/** The European Central Bank's daily rates, through Frankfurter (free, no key). */
export async function fetchRates(signal: AbortSignal): Promise<Rates> {
  const r = await getJson<{ date: string; rates: Record<string, number> }>('https://api.frankfurter.dev/v1/latest?base=EUR', signal);
  return { date: r.date, perEuro: { ...r.rates, EUR: 1 } };
}
export const moneyQuestion = (amount: string, from: string, to: string) => `${amount} ${from} to ${to}`;

export const RANGES = { '1M': 30, '6M': 182, '1Y': 365, '5Y': 1826 } as const;
export type Range = keyof typeof RANGES;
/** One currency in terms of another, over time. */
export async function fetchHistory(from: string, to: string, range: Range, signal: AbortSignal): Promise<{ dates: string[]; values: number[] }> {
  const start = new Date(Date.now() - RANGES[range] * 86_400_000).toISOString().slice(0, 10);
  const r = await getJson<{ rates: Record<string, Record<string, number>> }>(`https://api.frankfurter.dev/v1/${start}..?base=${from}&symbols=${to}`, signal);
  const dates = Object.keys(r.rates).filter((d) => r.rates[d][to]).sort();
  return { dates, values: dates.map((d) => r.rates[d][to]) };
}
export const exchange = (amount: number, from: string, to: string, r: Rates): number | null => (r.perEuro[from] && r.perEuro[to] ? (amount / r.perEuro[from]) * r.perEuro[to] : null);
export const money = (v: number, code: string) => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).format(v);
