import { exactPlace } from '@/core/live/places';
import type { Place } from '@/core/live/places';
import { findCountry } from '@/topics/countries/logic/countries';
import type { Country } from '@/topics/countries/logic/data';
import { ELEMENTS } from '@/topics/elements/logic/elements';
import type { Element } from '@/topics/elements/logic/elements';
import { coins, shares } from '@/topics/stocks/logic/stocks';
import { coinSymbol } from '@/topics/stocks/tape/ask';
import { PLANETS, STATES } from './states';
import type { Planet, State } from './states';

export interface Traded { name: string; symbol: string; index: boolean }
export type CompareQuery =
  | { kind: 'market'; items: Traded[] }
  | { kind: 'states'; items: State[] }
  | { kind: 'countries'; items: Country[] }
  | { kind: 'elements'; items: Element[] }
  | { kind: 'planets'; items: Planet[] }
  | { kind: 'weather'; items: Place[] };
export const MOST = 3;

const low = (s: string) => s.toLowerCase();
const traded = (s: string): Traded | null => {
  const t = s.replace(/ (?:stock|shares?|price|coin|crypto)$/, '');
  const c = coins.find((x) => [low(x.name), low(x.symbol), x.id].includes(t));
  const symbol = c && coinSymbol(c.symbol);
  if (c && symbol) return { name: c.name, symbol, index: false };
  const x = shares.find((y) => low(y.name) === t || (t.length > 1 && low(y.symbol) === t) || y.also.includes(t));
  return x ? { name: x.name, symbol: x.symbol, index: x.symbol.startsWith('^') } : null;
};
const element = (s: string) => ELEMENTS.find((e) => low(e.name) === s.replace(/^aluminum$/, 'aluminium')) ?? ELEMENTS.find((e) => low(e.name) === s.replace(/^aluminium$/, 'aluminum')) ?? null;
/** In the order they're tried: a planet before an element, a state before a country. */
const KINDS: [CompareQuery['kind'], (s: string) => unknown][] = [
  ['planets', (s) => PLANETS.find((p) => low(p.name) === s)],
  ['elements', element],
  ['states', (s) => STATES.find((x) => low(x.name) === s)],
  ['countries', findCountry],
  ['market', traded],
];

/** "Apple vs Tesla", "compare Texas, California and Florida". Only when they're all the same kind of thing. */
export function readCompare(input: string): CompareQuery | null {
  const s = low(input.trim()).replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (s.length > 100) return null;
  const said = /^(?:compare|difference between|the difference between|what(?:'s| is) the difference between) (.+)$/.exec(s);
  let body = said ? said[1] : s;
  let sky = false;
  body = body.replace(/^(?:the )?weather (?:in |for )?| weather$/g, () => ((sky = true), ''));
  let market = false;
  body = body.replace(/ (?:stocks?|shares|prices?)$/, () => ((market = true), ''));
  const parts = body.split(said ? / (?:vs?\.?|versus|and|to|with|or) |, (?:and )?/ : / (?:vs?\.?|versus|compared (?:to|with)) /).map((x) => x.trim().replace(/^the (?!netherlands|gambia|bahamas)/, ''));
  if (parts.length < 2 || parts.length > MOST || parts.some((p) => !p)) return null;
  if (new Set(parts).size !== parts.length) return null;
  if (sky) {
    const at = parts.map(exactPlace);
    return at.every(Boolean) ? { kind: 'weather', items: at as Place[] } : null;
  }
  for (const [kind, find] of market ? KINDS.slice(-1) : KINDS) {
    const items = parts.map(find);
    if (items.every(Boolean)) return { kind, items } as CompareQuery;
  }
  return null;
}
/** How far each has come since the first day they all have a price, in percent. */
export function together(series: [number, number][][]): [number, number][][] {
  const from = Math.max(...series.map((s) => s[0]?.[0] ?? Infinity));
  return series.map((s) => {
    const on = s.filter(([t]) => t >= from - 86_400);
    const base = on[0]?.[1];
    return base ? on.map(([t, v]) => [t, (v / base - 1) * 100]) : [];
  });
}
