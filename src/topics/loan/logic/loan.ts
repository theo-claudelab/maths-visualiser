import { by } from '@/core/region';
export interface Loan { amount: number; rate: number; years: number; sign: string; mortgage: boolean }
export function readLoan(input: string): Loan | null {
  const s = input.trim().toLowerCase().replace(/[?.]+$/, '').replace(/\s+/g, ' ');
  if (/^mortgage(?: calculator| (?:re)?payments?)?$/.test(s)) return { amount: by(400_000, 250_000), rate: by(6.5, 4.5), years: by(30, 25), sign: by('$', '£'), mortgage: true };
  if (/^(?:car |personal )?loan(?: calculator| (?:re)?payments?)?$/.test(s)) return { amount: 10_000, rate: 6, years: 5, sign: by('$', '£'), mortgage: false };
  const m = /^(?:an? )?(?:(mortgage|(?:car |personal )?loan) (?:of |for )?([£$€])?(\d[\d,]*(?:\.\d+)?)(k|m)?|([£$€])?(\d[\d,]*(?:\.\d+)?)(k|m)? (mortgage|(?:car |personal )?loan))(?: at (\d+(?:\.\d+)?) ?%?)?(?: (?:for|over) (\d+(?:\.\d+)?) ?(years?|yrs?|months?)?)?$/.exec(s);
  if (!m) return null;
  const mortgage = (m[1] ?? m[8]) === 'mortgage';
  const scale = { k: 1e3, m: 1e6 }[m[4] ?? m[7]] ?? 1;
  const years = m[10] ? Number(m[10]) / (m[11]?.startsWith('month') ? 12 : 1) : mortgage ? by(30, 25) : 5;
  const l = { amount: Number((m[3] ?? m[6]).replace(/,/g, '')) * scale, rate: Number(m[9] ?? (mortgage ? by(6.5, 4.5) : 6)), years, sign: m[2] ?? m[5] ?? by('$', '£'), mortgage };
  return l.amount > 0 && years > 0 && years <= 50 && l.rate <= 100 ? l : null;
}
export const loanQuestion = (l: Loan) => `${l.mortgage ? 'mortgage' : 'loan'} ${l.sign}${l.amount} at ${l.rate}% for ${Number.isInteger(l.years) ? `${l.years} years` : `${Math.round(l.years * 12)} months`}`;
/** Equal monthly payments, and what's still owed at the end of each year. */
export function repay(l: Loan) {
  const months = Math.max(1, Math.round(l.years * 12));
  const r = l.rate / 1200;
  const monthly = r ? (l.amount * r) / (1 - (1 + r) ** -months) : l.amount / months;
  const owed = (k: number) => Math.max(0, r ? l.amount * (1 + r) ** k - (monthly * ((1 + r) ** k - 1)) / r : l.amount - monthly * k);
  const balance = Array.from({ length: Math.ceil(months / 12) + 1 }, (_, y) => owed(Math.min(months, y * 12)));
  return { monthly, total: monthly * months, interest: monthly * months - l.amount, months, balance };
}
