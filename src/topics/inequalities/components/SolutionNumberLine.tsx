import { NumberLine } from '@/core/viz/NumberLine';
import type { NumberLineMarker, NumberLineSegment } from '@/core/viz/NumberLine';
import type { Fraction } from '@/core/math/fraction';
import type { SolutionSet } from '../logic/types';

/** A sensible integer range around some key values, at least `minSpan` wide. */
export function rangeAround(values: number[], minSpan = 12): { min: number; max: number } {
  const vs = values.length ? values : [0];
  let min = Math.floor(Math.min(...vs)) - 3;
  let max = Math.ceil(Math.max(...vs)) + 3;
  if (max - min < minSpan) {
    const extra = minSpan - (max - min);
    min -= Math.floor(extra / 2);
    max += Math.ceil(extra / 2);
  }
  return { min, max };
}

const label = (f: Fraction) => (f.isInteger() ? undefined : `${f.isNegative() ? '−' : ''}${f.abs().n}/${f.d}`);

/** Draws a SolutionSet on a number line using GCSE conventions. */
export function SolutionNumberLine({ set, integers = [], variable }: { set: SolutionSet; integers?: number[]; variable: string }) {
  const bounds = set.kind === 'interval' ? [set.lower, set.upper].filter((b) => b !== null) : [];
  const { min, max } = rangeAround(bounds.map((b) => b.value.toNumber()));
  const markers: NumberLineMarker[] = bounds.map((b) => ({ value: b.value.toNumber(), filled: b.inclusive, label: label(b.value) }));
  const segments: NumberLineSegment[] =
    set.kind === 'interval'
      ? [{ from: set.lower ? set.lower.value.toNumber() : null, to: set.upper ? set.upper.value.toNumber() : null }]
      : [];
  return (
    <div>
      <NumberLine min={min} max={max} segments={segments} markers={markers} dots={integers.filter((n) => n >= min && n <= max)} ariaLabel={`Number line showing the solution for ${variable}`} />
      {set.kind === 'empty' && <p className="text-center text-sm text-muted">Nothing to shade: no value works.</p>}
      {set.kind === 'interval' && !set.lower && !set.upper && <p className="text-center text-sm text-muted">Every value works, so the whole line is included.</p>}
    </div>
  );
}
