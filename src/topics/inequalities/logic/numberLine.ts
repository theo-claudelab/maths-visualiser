import { Fraction } from '@/core/math/fraction';
import type { Step } from '@/core/steps/types';
import { EMPTY, interval, setToLatex } from './solutionSet';
import type { SolutionSet } from './types';

/** A circle someone has placed on a number line. */
export interface Marker {
  value: Fraction;
  filled: boolean;
}

export type Direction = 'left' | 'right';

/**
 * Turn a drawn number line into an inequality: one marker plus an arrow
 * direction gives a ray, two markers give the segment between them.
 */
export function readNumberLine(markers: Marker[], direction: Direction): SolutionSet {
  if (markers.length === 0) return EMPTY;
  if (markers.length === 1) {
    const [m] = markers;
    const b = { value: m.value, inclusive: m.filled };
    return direction === 'left' ? interval(null, b) : interval(b, null);
  }
  const [a, b] = [...markers].sort((p, q) => p.value.cmp(q.value));
  return interval({ value: a.value, inclusive: a.filled }, { value: b.value, inclusive: b.filled });
}

export function numberLineSteps(markers: Marker[], direction: Direction, v: string): Step[] {
  const sorted = [...markers].sort((p, q) => p.value.cmp(q.value));
  const set = readNumberLine(markers, direction);
  const circle = (m: Marker) => ({
    title: `${m.filled ? 'Filled' : 'Open'} circle at $${m.value.toLatex()}$`,
    explanation: m.filled
      ? `A filled circle means $${m.value.toLatex()}$ is included, so use $\\le$ or $\\ge$.`
      : `An open circle means $${m.value.toLatex()}$ is not included, so use $<$ or $>$.`,
    hint: 'Is the circle open or filled? What does that tell you?',
  });
  if (sorted.length === 1) {
    const [m] = sorted;
    return [
      circle(m),
      {
        title: `The line goes to the ${direction}`,
        explanation:
          direction === 'left'
            ? `Values to the left are smaller, so $${v}$ is less than ${m.filled ? 'or equal to ' : ''}$${m.value.toLatex()}$.`
            : `Values to the right are bigger, so $${v}$ is greater than ${m.filled ? 'or equal to ' : ''}$${m.value.toLatex()}$.`,
        hint: 'Which way does the arrow point: towards smaller or bigger numbers?',
      },
      { title: 'Answer', latex: setToLatex(set, v), tone: 'result' },
    ];
  }
  return [
    circle(sorted[0]),
    circle(sorted[1]),
    {
      title: `$${v}$ lies between them`,
      explanation: `The line joins the two circles, so $${v}$ is between $${sorted[0].value.toLatex()}$ and $${sorted[1].value.toLatex()}$. Write the smaller number on the left.`,
      hint: 'A line joining two circles describes a double inequality.',
    },
    { title: 'Answer', latex: setToLatex(set, v), tone: 'result' },
  ];
}
