import { CalcError, calculate } from '@/topics/calculator/logic/calculate';

/** A sheet is a few lines of sums that can use each other by name. Changing one works all of them out again. */
export type Row =
  | { kind: 'blank' }
  | { kind: 'head'; text: string }
  | { kind: 'value'; name: string | null; value: number; money: string | null; percent: boolean; /** Just a number, so it can be slid up and down. */ plain: boolean }
  | { kind: 'wait' }
  | { kind: 'error'; message: string };
/** A price or an exchange rate, by what it's called here. Undefined while it's on its way, null if there isn't one. */
export type Live = (key: string) => { value: number; money: string | null } | null | undefined;

interface Line { kind: 'blank' | 'head' | 'sum'; text: string; name: string | null }
export function readLine(raw: string): Line {
  const s = raw.replace(/\/\/.*$/, '').trim();
  if (!s) return { kind: 'blank', text: '', name: null };
  if (/^#/.test(s) || /^[^=\d]+:$/.test(s)) return { kind: 'head', text: s.replace(/^#+\s*|:$/g, ''), name: null };
  const m = /^(\p{L}[\p{L}\p{N} _'’&/-]*?)\s*(?:=|:)\s*(.*)$/u.exec(s);
  return m ? { kind: 'sum', text: m[2], name: m[1].trim() } : { kind: 'sum', text: s, name: null };
}
const key = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** As plain digits: an e in a number would read as the constant. */
const digits = (v: number) => {
  const s = Math.abs(v).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 12 });
  return v < 0 ? `(-${s})` : `(${s})`;
};
const SIGNS: Record<string, string> = { $: 'USD', '£': 'GBP', '€': 'EUR' };
const TOTAL = /(?<![\p{L}\d])(total|sum|average)(?![\p{L}\d])/giu;
const PRICE = /(?:\bprice of |\bvalue of )([\p{L}&.'’ -]+?)(?=\s*(?:$|[-+*/)×÷]))|\b([\p{L}&.'’]+(?: [\p{L}&.'’]+){0,2}) (?:stock|share|price)(?: price)?\b/giu;
const RATE = /(\d[\d,]*(?:\.\d+)?|\))\s*([a-z]{3})\s+(?:in|to)\s+([a-z]{3})\b/gi;

class Stop extends Error { constructor(readonly row: Row) { super('stop'); } }

/** What a line needs from outside, like "price:apple" and "rate:EUR:USD". */
export function needs(lines: string[]): string[] {
  const out = new Set<string>();
  work(lines, (k) => (out.add(k), { value: 1, money: null }));
  return [...out];
}

export function work(lines: string[], live: Live): Row[] {
  const all = lines.map(readLine);
  const done: (Row | undefined)[] = all.map(() => undefined);
  const busy = new Set<number>();
  const names = [...new Set(all.flatMap((l) => (l.name ? [key(l.name)] : [])))].sort((a, b) => b.length - a.length);

  /** The line a name means: the last one above with that name, or else the first one below. */
  const lineOf = (name: string, at: number) => {
    for (let i = at - 1; i >= 0; i--) if (all[i].name && key(all[i].name!) === name) return i;
    return all.findIndex((l, i) => i > at && l.name !== null && key(l.name) === name);
  };
  const row = (i: number): Row => {
    const got = done[i];
    if (got) return got;
    if (busy.has(i)) return { kind: 'error', message: 'This goes round in a circle.' };
    busy.add(i);
    let r: Row;
    try {
      r = one(i);
    } catch (e) {
      r = e instanceof Stop ? e.row : { kind: 'error', message: e instanceof CalcError ? e.message : "I can't read this line." };
    }
    busy.delete(i);
    return (done[i] = r);
  };
  const valueOf = (i: number) => {
    const r = row(i);
    if (r.kind === 'value') return r;
    throw new Stop(r.kind === 'wait' ? r : { kind: 'error', message: r.kind === 'error' && r.message.includes('circle') ? r.message : `“${all[i].name}” isn't a number yet.` });
  };
  const one = (i: number): Row => {
    const l = all[i];
    if (l.kind === 'blank') return { kind: 'blank' };
    if (l.kind === 'head') return { kind: 'head', text: l.text };
    if (!l.text) return { kind: 'blank' };
    let money: string | null = null;
    let ratio = false;
    let s = ` ${l.text.replace(/’/g, "'")} `;
    const plain = /^[$£€]?\s*-?\d[\d,]*(?:\.\d+)?\s*%?$/.test(l.text.trim());
    // Values go in as marks first, so a name inside another value's digits or words can't be found twice
    const held: string[] = [];
    const mark = (text: string) => `\uE000${held.push(text) - 1}\uE001`;
    const ask = (k: string) => {
      const v = live(k);
      if (v === undefined) throw new Stop({ kind: 'wait' });
      if (v === null) throw new Stop({ kind: 'error', message: "I can't get that one right now." });
      return v;
    };
    const rates = (t: string) => t.replace(RATE, (_, amount: string, from: string, to: string) => {
      const v = ask(`rate:${from.toUpperCase()}:${to.toUpperCase()}`);
      money = to.toUpperCase();
      return `${amount} * ${mark(digits(v.value))}`;
    });
    // Before names as well, since a line may be called “usd”
    s = rates(s);
    for (const n of names) {
      const at = lineOf(n, i);
      if (at < 0) continue;
      s = s.replace(new RegExp(`(?<![\\p{L}\\d\uE000])${escape(n).replace(/ /g, '\\s+')}(?![\\p{L}\\d\uE001])`, 'giu'), (_, pos: number) => {
        const v = valueOf(at);
        if (v.money) {
          if (/\/\s*$|÷\s*$/.test(s.slice(0, pos))) ratio = true;
          else money ??= v.money;
        }
        return v.percent ? mark(`${Number((v.value * 100).toPrecision(12))}%`) : mark(digits(v.value));
      });
    }
    s = s.replace(TOTAL, (w: string) => {
      const above: number[] = [];
      for (let k = i - 1; k >= 0; k--) {
        if (all[k].kind !== 'sum' || new RegExp(TOTAL.source, 'iu').test(all[k].text)) break;
        if (!all[k].text) continue;
        const v = valueOf(k);
        if (v.percent) continue;
        above.push(v.value);
        money ??= v.money;
      }
      if (!above.length) throw new Stop({ kind: 'error', message: `There's nothing above to ${/average/i.test(w) ? 'average' : 'add up'}.` });
      const sum = above.reduce((a, b) => a + b, 0);
      return mark(digits(/average/i.test(w) ? sum / above.length : sum));
    });
    s = rates(s);
    s = s.replace(PRICE, (_, a?: string, b?: string) => {
      const v = ask(`price:${key((a ?? b)!)}`);
      money ??= v.money;
      return mark(digits(v.value));
    });
    s = s.replace(/[$£€]\s*(?=[\d.])/g, (c) => ((money ??= SIGNS[c.trim()]), ''));
    s = s.replace(/\uE000(\d+)\uE001/g, (_, n: string) => held[Number(n)]);
    // Labels on numbers ("4 weeks") are only there for people
    s = s.replace(/(\d|\))\s+(?!x\b|mod\b|plus\b|minus\b|times\b|divided\b|by\b|of\b|off\b|squared\b|cubed\b)\p{L}+(?:\s+(?:per|a|an)\s+\p{L}+)?(?=\s|$|\))/giu, '$1');
    s = percents(s.trim());
    const bare = /^\(?-?[\d,]*\.?\d+\)?(%)?$/.exec(s);
    const value = bare ? Number(s.replace(/[(),%]/g, '')) / (bare[1] ? 100 : 1) : calculate(s)?.value;
    if (value === undefined || !Number.isFinite(value)) throw new Stop({ kind: 'error', message: "I can't read this line." });
    return { kind: 'value', name: l.name, value, money: ratio ? null : money, percent: !!bare?.[1], plain };
  };
  return all.map((_, i) => row(i));
}

/** "50 + 20%" means a fifth more, and "20% of 50" a fifth of it. */
function percents(s: string): string {
  const N = '\\(?(\\d+(?:\\.\\d+)?)\\)?\\s*%';
  let t = s.replace(new RegExp(`${N}\\s*off\\s+`, 'gi'), '(1-$1/100)*').replace(new RegExp(`${N}\\s*of\\s+`, 'gi'), '($1/100)*');
  const change = new RegExp(`\\s*([-+−])\\s*${N}(?=\\s*(?:$|[-+−]))`);
  for (let m = change.exec(t); m; m = change.exec(t)) {
    const before = t.slice(0, m.index);
    // Only for everything so far: inside brackets, it's the calculator's business
    if (!before.trim() || before.split('(').length !== before.split(')').length) break;
    t = `((${before})*(1${m[1] === '+' ? '+' : '-'}${m[2]}/100))${t.slice(m.index + m[0].length)}`;
  }
  return t;
}

export interface Sheet { id: string; name: string; lines: string[]; at: number }
export const TEMPLATES: { name: string; about: string; lines: string[] }[] = [
  { name: 'Monthly budget', about: "What's left after the bills", lines: ['# Money in', 'pay = $18 * 35 hours * 4 weeks', 'side job = $150', '', '# Money out', 'rent = $900', 'food = $80 * 4 weeks', 'phone = $45', 'spending = total', '', 'left over = pay + side job - spending', 'a day = left over / 30'] },
  { name: 'Split a trip', about: 'What everyone owes', lines: ['people = 4', 'gas = $60', 'place to stay = $320', 'food = $45 * people', 'everything = total - people', 'each = everything / people'] },
  { name: 'Savings goal', about: 'How long it takes', lines: ['goal = $2,000', 'saved so far = $350', 'a week = $60', '', 'to go = goal - saved so far', 'weeks left = to go / a week'] },
  { name: 'What I make', about: 'After tax', lines: ['rate = $18', 'hours = 32', 'tax = 12%', '', 'before tax = rate * hours', 'take home = before tax - tax', 'a year = take home * 52'] },
  { name: 'Live prices', about: 'Stocks and exchange rates in your sums', lines: ['apple = price of Apple', 'bitcoin = price of bitcoin', 'my apple = apple * 3 shares', 'my bitcoin = bitcoin * 0.02', 'altogether = my apple + my bitcoin', 'in euros = altogether * 1 USD in EUR'] },
];

export type SheetQuery = { kind: 'list' } | { kind: 'open'; name: string };
export function readSheet(input: string, names: string[]): SheetQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:(?:my |new |blank |open (?:a )?|make a |live )*(?:spread)?sheets?)$/i.test(s)) return { kind: 'list' };
  const m = /^(?:open |my )?sheet:? (.{1,40})$/i.exec(s);
  const all = [...names, ...TEMPLATES.map((t) => t.name)];
  const name = all.find((n) => key(n) === key(m?.[1] ?? s));
  return name && (m || name.includes(' ') || names.includes(name)) ? { kind: 'open', name } : null;
}
