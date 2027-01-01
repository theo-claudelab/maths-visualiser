import { LOCALE } from '@/core/region';
import type { Row } from './sheet';

export function show(r: Row): string {
  if (r.kind !== 'value') return '';
  if (r.percent) return `${Number((r.value * 100).toPrecision(6)).toLocaleString(LOCALE)}%`;
  // Sums like 0.1 + 0.2 shouldn't show their workings
  const v = Number(r.value.toPrecision(12));
  if (r.money) try { return v.toLocaleString(LOCALE, { style: 'currency', currency: r.money, ...(Number.isInteger(v) && { maximumFractionDigits: 0 }) }); } catch { /* not a currency */ }
  return v.toLocaleString(LOCALE, { maximumFractionDigits: Math.abs(v) < 1 ? 6 : 2 });
}
