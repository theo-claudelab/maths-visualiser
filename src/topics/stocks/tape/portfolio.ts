import { LOCALE } from '@/core/region';

export interface Holding { symbol: string; shares: number; cost: number | null }
export interface Portfolio { id: string; name: string; holdings: Holding[] }
export interface Kept { portfolios: Portfolio[]; watch: string[] }
export interface Price { name: string; currency: string; price: number; before: number | null; at: number | null; market: string | null }
export type Prices = Record<string, Price>;

const SYMBOL = /^[A-Z0-9.\-^=]{1,20}$/;
const number = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const symbol = (s: unknown) => (typeof s === 'string' && SYMBOL.test(s.toUpperCase()) ? s.toUpperCase() : null);

/** What's needed out of TAPE's document, leaving out anything that isn't as expected. */
export function readKept(d: unknown): Kept {
  const doc = (d ?? {}) as { portfolios?: unknown; watch?: unknown };
  const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((y) => !!y && typeof y === 'object') : []);
  return {
    portfolios: list(doc.portfolios).map((p, i) => ({
      id: String(p.id ?? i),
      name: String(p.name ?? '').slice(0, 40) || 'Portfolio',
      holdings: list(p.holdings).flatMap((h) => {
        const s = symbol(h.symbol);
        return s && number(h.shares) && h.shares > 0 ? [{ symbol: s, shares: h.shares, cost: number(h.cost) ? h.cost : null }] : [];
      }),
    })),
    watch: [...new Set((Array.isArray(doc.watch) ? doc.watch : []).flatMap((s) => symbol(s) ?? []))],
  };
}

/** Some exchanges price in pennies, while what was paid is kept in pounds. */
const PENNIES: Record<string, string> = { GBp: 'GBP', GBX: 'GBP', ILA: 'ILS', ZAc: 'ZAR' };
const main = (currency: string) => PENNIES[currency] ?? currency;
/** Everything that has to be priced: what's held and watched, and then the currencies that turns out to need. */
export const symbolsOf = (k: Kept) => [...new Set([...k.portfolios.flatMap((p) => p.holdings.map((h) => h.symbol)), ...k.watch])];
export const ratesFor = (prices: Prices) => [...new Set(Object.values(prices).map((p) => main(p.currency)).filter((c) => c !== 'USD' && /^[A-Z]{3}$/.test(c)).map((c) => `${c}USD=X`))].filter((s) => !prices[s]);

export interface Row { symbol: string; name: string; shares: number; value: number | null; day: number | null; /** Percent, today. */ moved: number | null; gain: number | null; paid: number | null }
export interface Sums { rows: Row[]; value: number; day: number; /** Percent. */ moved: number; gain: number | null; gained: number | null; /** Held, but with no price to go by. */ missing: number }

/** What a portfolio (or several together) is worth in dollars. The same share in two of them is one row. */
export function sums(portfolios: Portfolio[], prices: Prices): Sums {
  const rows = new Map<string, Row>();
  for (const h of portfolios.flatMap((p) => p.holdings)) {
    const p = prices[h.symbol];
    const cur = p && main(p.currency);
    const rate = p ? (cur === 'USD' ? 1 : (prices[`${cur}USD=X`]?.price ?? null)) : null;
    const each = p && rate !== null ? (p.price / (cur === p.currency ? 1 : 100)) * rate : null;
    const value = each === null ? null : each * h.shares;
    const day = value === null || !p.before ? null : value * (1 - p.before / p.price);
    const paid = h.cost === null || rate === null ? null : h.cost * h.shares * rate;
    const was = rows.get(h.symbol);
    const add = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : a + b);
    const gain = value === null || paid === null ? null : value - paid;
    if (was) Object.assign(was, { shares: was.shares + h.shares, value: add(was.value, value), day: add(was.day, day), gain: add(was.gain, gain), paid: add(was.paid, paid) });
    else rows.set(h.symbol, { symbol: h.symbol, name: p?.name ?? h.symbol, shares: h.shares, value, day, moved: p?.before ? (p.price / p.before - 1) * 100 : null, gain, paid });
  }
  const all = [...rows.values()].sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const total = (f: (r: Row) => number | null) => all.reduce((n, r) => n + (f(r) ?? 0), 0);
  const [value, day, paid] = [total((r) => r.value), total((r) => r.day), total((r) => r.paid)];
  const gain = all.some((r) => r.gain !== null) ? total((r) => r.gain) : null;
  return { rows: all, value, day, moved: value - day ? (day / (value - day)) * 100 : 0, gain, gained: gain !== null && paid ? (gain / paid) * 100 : null, missing: all.filter((r) => r.value === null).length };
}

/** What you have of one share or coin, across all your portfolios. */
export const heldOf = (s: { kept: Kept; prices: Prices }, symbol: string | null): Row | undefined => (symbol ? sums(s.kept.portfolios, s.prices).rows.find((r) => r.symbol === symbol) : undefined);
/** Which day "today's" change is from: on a weekend it's Friday's. The S&P 500 goes by the market's days. */
export function tradedOn(prices: Prices, now = new Date()): string {
  const at = prices['^GSPC']?.at;
  const day = at ? new Date(at * 1000) : now;
  return day.toDateString() === now.toDateString() ? 'today' : `on ${day.toLocaleDateString(LOCALE, { weekday: 'long' })}`;
}
