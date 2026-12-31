import { by } from '@/core/region';
export interface Bill { amount: number; tip: number; people: number; sign: string }
const SIGN = '([£$€])?';
const NUM = '(\\d[\\d,]*(?:\\.\\d+)?)';
const n = (s: string) => Number(s.replace(/,/g, ''));

export function readBill(input: string): Bill | null {
  const s = input.trim().toLowerCase().replace(/[?.]+$/, '').replace(/\s+/g, ' ').replace(/^(?:what(?:'s| is) |calculate )?(?:an? |the )?/, '');
  if (/^(?:tip(?: calculator)?|bill splitter|split (?:the |a )?bill|tip and split)$/.test(s)) return { amount: 50, tip: by(20, 10), people: 1, sign: by('$', '£') };
  const share = '(?: (?:split |shared )?(?:between |by |for )?(\\d{1,2}) ?(?:people|ways|friends|of us)?)?';
  let m = new RegExp(`^${NUM} ?% tip (?:on|for|of) (?:an? )?${SIGN}${NUM}(?: bill)?${share}$`).exec(s);
  if (m) return make(m[3], m[1], m[4], m[2]);
  m = new RegExp(`^tip (?:on|for) (?:an? )?${SIGN}${NUM}(?: bill)?(?: at ${NUM} ?%)?${share}$`).exec(s);
  if (m) return make(m[2], m[3] ?? by('20', '10'), m[4], m[1]);
  m = new RegExp(`^split (?:an? )?${SIGN}${NUM}(?: bill)?(?: (?:with|plus) (?:an? )?${NUM} ?% tip)? (?:between |by )?(\\d{1,2}) ?(?:people|ways|friends)?(?: (?:with|plus) (?:an? )?${NUM} ?% tip)?$`).exec(s);
  return m ? make(m[2], m[3] ?? m[5] ?? '0', m[4], m[1]) : null;
}
function make(amount: string, tip: string, people: string | undefined, sign: string | undefined): Bill | null {
  const b = { amount: n(amount), tip: n(tip), people: Number(people ?? 1), sign: sign ?? by('$', '£') };
  return b.people >= 1 && b.tip <= 100 ? b : null;
}
export const billQuestion = (b: Bill) => `${b.tip}% tip on ${b.sign}${b.amount}${b.people > 1 ? ` between ${b.people}` : ''}`;
/** What each person pays, rounded up to a cent so the bill is always covered. */
export function settle(b: Bill) {
  const tip = Math.round(b.amount * b.tip) / 100;
  const total = Math.round((b.amount + tip) * 100) / 100;
  return { tip, total, each: Math.ceil(Number(((total * 100) / b.people).toFixed(6))) / 100 };
}
