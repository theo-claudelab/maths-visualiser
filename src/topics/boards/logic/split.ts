/** Who owes who. Money is in cents throughout, so nothing goes missing in the rounding. */
export interface Cost { amount: number; paid: string; for: string[] }

/** What each person is owed (over zero) or owes (under), which always adds up to nothing. */
export function balances(people: string[], costs: Cost[]): Map<string, number> {
  const out = new Map(people.map((p) => [p, 0]));
  costs.forEach((c, n) => {
    const among = c.for.filter((p) => out.has(p));
    if (!out.has(c.paid) || !among.length) return;
    out.set(c.paid, out.get(c.paid)! + c.amount);
    const each = Math.floor(c.amount / among.length);
    const over = c.amount - each * among.length;
    // Odd cents go round a different person first each time, so it's not always the same one who pays them
    among.forEach((p, i) => out.set(p, out.get(p)! - each - ((i + n) % among.length < over ? 1 : 0)));
  });
  return out;
}

export interface Pay { from: string; to: string; amount: number }
/**
 * The fewest payments that settle everyone up. A group whose debts cancel out among themselves takes one payment
 * fewer than it has people, so the fewest is when everyone is split into as many of those groups as will go.
 */
export function settle(owed: Map<string, number>): Pay[] {
  const all = [...owed].filter(([, v]) => v !== 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const n = all.length;
  // Looking at every way to split them doubles with each person, so a crowd just gets the quick way
  if (n > 14) return pairUp(all);
  const full = (1 << n) - 1;
  const sum = new Array<number>(full + 1).fill(0);
  const groups = new Int8Array(full + 1);
  const last = new Int8Array(full + 1);
  for (let m = 1; m <= full; m++) {
    const low = 31 - Math.clz32(m & -m);
    sum[m] = sum[m & (m - 1)] + all[low][1];
    let best = -1;
    for (let i = 0; i < n; i++) if (m & (1 << i) && groups[m ^ (1 << i)] > best) (best = groups[m ^ (1 << i)]), (last[m] = i);
    groups[m] = best + (sum[m] === 0 ? 1 : 0);
  }
  const out: Pay[] = [];
  let group: [string, number][] = [];
  for (let m = full; m; m ^= 1 << last[m]) {
    if (sum[m] === 0 && group.length) out.push(...pairUp(group)), (group = []);
    group.push(all[last[m]]);
  }
  return [...out, ...pairUp(group)];
}
function pairUp(group: [string, number][]): Pay[] {
  const up = group.filter(([, v]) => v > 0).map(([p, v]) => ({ p, v })).sort((a, b) => b.v - a.v);
  const down = group.filter(([, v]) => v < 0).map(([p, v]) => ({ p, v: -v })).sort((a, b) => b.v - a.v);
  const out: Pay[] = [];
  while (up.length && down.length) {
    const amount = Math.min(up[0].v, down[0].v);
    out.push({ from: down[0].p, to: up[0].p, amount });
    up[0].v -= amount;
    down[0].v -= amount;
    if (!up[0].v) up.shift();
    if (!down[0].v) down.shift();
  }
  return out;
}
/** "12.50" or "$1,200" in cents. */
export function readCents(text: string): number | null {
  const s = text.replace(/[$£€\s]/g, '').replace(/,(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
  const c = Math.round(Number(s) * 100);
  return c > 0 && c <= 100_000_000 ? c : null;
}
