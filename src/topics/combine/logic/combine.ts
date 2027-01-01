import { exactPlace } from '@/core/live/places';
import type { Place } from '@/core/live/places';
import { CURRENCIES, HOME, readMoney } from '@/topics/currency/logic/currency';
import { findTeams } from '@/topics/sports/logic/sports';
import type { Team } from '@/topics/sports/logic/sports';
import { readStocks } from '@/topics/stocks/logic/stocks';
import { coinSymbol } from '@/topics/stocks/tape/ask';

/** Answers that take two things Asyou knows and put them together. */
export interface Asset { symbol: string | null; name: string; coin: boolean }
export type CombineQuery =
  /** Put in at the start of a month, once or every month since. */
  | { kind: 'invest'; asset: Asset; amount: number; monthly: boolean; year: number; month: number }
  | { kind: 'afford'; asset: Asset; amount: number }
  | { kind: 'worth'; asset: Asset; count: number; to: string }
  | { kind: 'hours'; rate: number; cost: number | null; thing: string | null }
  | { kind: 'save'; goal: number | null; thing: string | null; amount: number; every: 'day' | 'week' | 'month' }
  | { kind: 'gametime'; team: Team; place: Place };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONEY = '[$£€]?(\\d[\\d,]*(?:\\.\\d+)?)(k| ?thousand| ?million|m)?(?: (?:dollars|bucks|pounds|usd))?';
const num = (d: string, k?: string) => Number(d.replace(/,/g, '')) * (!k ? 1 : /k|thousand/.test(k) ? 1e3 : 1e6);

export function findAsset(text: string): Asset | null {
  const t = text.replace(/^(?:some )?(?:shares? (?:of|in) |stocks? (?:of|in) )/, '').replace(/ (?:stocks?|shares?|coins?)$/, '').replace(/^the /, '').trim();
  const r = readStocks(`${t} price`) ?? readStocks(`${t} stock`);
  if (r?.kind === 'coin') return { symbol: coinSymbol(r.symbol), name: r.name, coin: true };
  const s = r?.kind === 'share' ? r : readStocks(`${t} stock`);
  return s?.kind === 'share' ? { symbol: s.symbol, name: s.name, coin: false } : s?.kind === 'find' ? { symbol: null, name: s.text, coin: false } : null;
}
/** When something was bought: "2020", "march 2018", "5 years ago". Months count from 0. */
function when(text: string, now: Date): { year: number; month: number } | null {
  const t = text.trim();
  let m = /^(?:the (?:start|beginning) of )?(?:([a-z]{3,9}) )?((?:19|20)\d\d)$/.exec(t);
  if (m) {
    const month = m[1] ? MONTHS.indexOf(m[1].slice(0, 3)) : 0;
    return month < 0 ? null : { year: Number(m[2]), month };
  }
  m = /^(\d+|a|an|one|two|three|four|five|ten|twenty) (year|month|decade)s? ago$/.exec(t);
  if (!m) return null;
  const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, twenty: 20 }[m[1]] ?? Number(m[1]);
  const d = new Date(now.getFullYear(), now.getMonth() - n * (m[2] === 'year' ? 12 : m[2] === 'decade' ? 120 : 1), 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** What things usually cost in the US, to start from. Every one of them can be typed over. */
const COSTS: [RegExp, number][] = [
  [/^(?:ps5|playstation(?: 5)?)$/, 549], [/^(?:nintendo )?switch 2$/, 449], [/^(?:nintendo )?switch$/, 339], [/^xbox(?: series x)?$/, 649], [/^(?:new )?iphone(?: \d+)?$/, 799],
  [/^airpods$/, 129], [/^airpods pro$/, 249], [/^ipad$/, 349], [/^macbook(?: air)?$/, 999], [/^apple watch$/, 399], [/^(?:pair of )?(?:jordans|sneakers)$/, 150], [/^(?:new )?laptop$/, 700], [/^(?:new |used )?bike$/, 400], [/^used car$/, 25000], [/^(?:new )?car$/, 48000], [/^(?:video )?game$/, 70],
];
export const usualCost = (thing: string) => COSTS.find(([re]) => re.test(thing.toLowerCase()))?.[1] ?? null;
const thingOf = (s: string) => s.replace(/^(?:an? |the |some |my )/, '').trim();

export function readCombine(input: string, now = new Date()): CombineQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (s.length > 120) return null;
  return invest(s, now) ?? hours(s) ?? save(s) ?? afford(s) ?? worth(s) ?? gametime(s, now);
}
function invest(s: string, now: Date): CombineQuery | null {
  const m = new RegExp(`^(?:what )?(?:if (?:i|you|we)(?:'d| had| would have|'d have)? (?:put|invested|bought|spent)(?: in)? |(?:i|you|we)(?:'d)? (?:put|invested|bought) |(?:investing|putting|buying|invest) )?${MONEY}(?: worth)?( (?:a|per|every|each) month)? (?:in|into|of|on) (.+?) (?:in|since|from|back in|at|(?=\\S+ (?:years?|months?|decades?) ago))\\s?(.+?)(?:,? (?:what would (?:it|i) .*|how much .*|would be worth.*|worth today|now))?$`).exec(s);
  if (!m) return null;
  const at = when(m[5], now);
  const asset = at && findAsset(m[4]);
  if (!at || !asset) return null;
  const monthsAgo = (now.getFullYear() - at.year) * 12 + now.getMonth() - at.month;
  return monthsAgo > 0 && num(m[1], m[2]) > 0 ? { kind: 'invest', asset, amount: num(m[1], m[2]), monthly: !!m[3], ...at } : null;
}
function hours(s: string): CombineQuery | null {
  const rate = `(?:at|making|on|earning|for|if i make) ${MONEY} ?(?:an|per|a|\\/) ?(?:hour|hr)`;
  const buy = '(?:to (?:buy|afford|get|pay for|make|earn|save)|for|until i can (?:buy|afford))';
  const lead = '(?:how (?:many hours|long|much work)(?: of work)?|hours)(?: (?:do i (?:have|need) to work|would i (?:have|need) to work|must i work|of work(?: is)?|is|will it take|does it take|working))?';
  const a = new RegExp(`^${lead} ${rate} ${buy} (.+)$`).exec(s);
  const b = a ? null : new RegExp(`^${lead} ${buy} (.+?) ${rate}$`).exec(s);
  if (!a && !b) return null;
  const [r, what] = a ? [num(a[1], a[2]), a[3]] : [num(b![2], b![3]), b![1]];
  const c = new RegExp(`^${MONEY}$`).exec(what);
  const thing = c ? null : thingOf(what);
  return r > 0 && (c || thing!.length < 40) ? { kind: 'hours', rate: r, cost: c ? num(c[1], c[2]) : usualCost(thing!), thing } : null;
}
function save(s: string): CombineQuery | null {
  const m = new RegExp(`^(?:how long (?:will it take |would it take |does it take |do i need |until i can )?)(?:to )?(?:save(?: up)?(?: for)?|get|afford|reach|buy) (.+?) (?:if i save |saving |at |by saving |with |on )${MONEY} ?(?:a|per|every|each|\\/) ?(day|week|month)$`).exec(s);
  if (!m) return null;
  const c = new RegExp(`^${MONEY}$`).exec(m[1]);
  const thing = c ? null : thingOf(m[1]);
  const amount = num(m[2], m[3]);
  return amount > 0 ? { kind: 'save', goal: c ? num(c[1], c[2]) : usualCost(thing!), thing, amount, every: m[4] as 'day' | 'week' | 'month' } : null;
}
function afford(s: string): CombineQuery | null {
  const m = new RegExp(`^how (?:many|much) (.+?) (?:can|could|would|do) (?:i|you|we) (?:buy|get|afford) (?:with|for) ${MONEY}$`).exec(s);
  const asset = m && findAsset(m[1].replace(/ (?:stock|shares?) /, ' '));
  // "How many bananas": only things that are on the market
  return m && asset && (asset.symbol || /stock|share/.test(m[1])) && num(m[2], m[3]) > 0 ? { kind: 'afford', asset, amount: num(m[2], m[3]) } : null;
}
function worth(s: string): CombineQuery | null {
  const m = /^(?:what(?:'s| is| are) |how much (?:is|are) )?(\d[\d,]*(?:\.\d+)?|an?|one) (.+?)(?: worth)? (?:in|to) ([a-z ]+)$/.exec(s);
  if (!m) return null;
  const to = readMoney(`1 ${HOME} to ${m[3]}`)?.to ?? null;
  const said = /\b(?:stocks?|shares?)\b/.test(m[2]);
  const asset = to && to !== HOME && to in CURRENCIES ? findAsset(m[2]) : null;
  if (!asset?.symbol || (!said && !asset.coin)) return null;
  return { kind: 'worth', asset, count: /\d/.test(m[1]) ? num(m[1]) : 1, to: to! };
}
function gametime(s: string, now: Date): CombineQuery | null {
  const m = /^(?:what time|when) (?:is|does|do|are) (?:the )?(?:next )?(.+?)(?: (?:game|match|play|playing|start|next game))+(?: on| start| next)? in (.+)$/.exec(s);
  const place = m && exactPlace(m[2].replace(/ time$/, ''));
  const [team] = place ? findTeams(m[1], now.getMonth()) : [];
  return place && team ? { kind: 'gametime', team, place } : null;
}

export interface Grown { from: number; put: number; now: number; points: [number, number][]; /** The prices don't go back as far as was asked. */ late: boolean }
/**
 * What money put in back then has come to. The prices are for the end of each month (the last is today's), so buying at
 * the start of one uses the end of the one before.
 */
export function grow(all: [number, number][], amount: number, monthly: boolean, year: number, month: number): Grown | null {
  // Today's price usually comes as well as this month's so far, which is the same thing twice
  const monthOf = (t: number) => new Date(t * 1000).toISOString().slice(0, 7);
  const prices = all.length > 1 && monthOf(all.at(-1)![0]) === monthOf(all.at(-2)![0]) ? [...all.slice(0, -2), all.at(-1)!] : all;
  const want = Date.UTC(year, month, 1) / 1000;
  const next = prices.findIndex(([t]) => t >= want - 3 * 86_400);
  const i = next < 0 ? prices.length - 2 : Math.max(0, next - 1);
  if (i < 0 || i >= prices.length - 1) return null;
  const late = next === 0 && prices[0][0] > want + 40 * 86_400;
  let held = 0;
  let put = 0;
  const points = prices.slice(i).map(([t, p], k, from): [number, number] => {
    // Nothing more goes in on the last one: that's today
    if (k === 0 || (monthly && k < from.length - 1)) {
      held += amount / p;
      put += amount;
    }
    return [t, held * p];
  });
  return { from: late ? prices[0][0] : want, put, now: points.at(-1)![1], points, late };
}
