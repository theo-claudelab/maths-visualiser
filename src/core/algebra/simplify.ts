import { containsNode, variablesIn } from '../math/ast';
import { Fraction, lcm } from '../math/fraction';
import { multiTerms } from '../math/multi';
import type { Line, Step } from '../steps/types';
import { lineLatex } from '../steps/types';
import type { Workspace } from './workspace';

/** Push a step whose result is the last frame. */
export function push(steps: Step[], frames: Line[], step: Omit<Step, 'frames' | 'latex'>) {
  steps.push({ ...step, frames, latex: lineLatex(frames[frames.length - 1]) });
}

export const where = (ws: Workspace) => (ws.parts.length === 2 ? 'both sides' : 'all three parts');

/** The shared opening moves for any equation or inequality: clear fractions, expand brackets, collect like terms. */
export function simplify(ws: Workspace, steps: Step[]) {
  const { v } = ws;
  const rawNodes = ws.parts.flat().flatMap((i) => (i.kind === 'raw' ? [i.node] : []));
  const hasFractionWithVar = rawNodes.some((n) => containsNode(n, (x) => x.type === 'div' && variablesIn(x.left).has(v)));
  if (hasFractionWithVar) {
    const denoms = ws.parts.flat().flatMap((i) => (i.kind === 'raw' ? multiTerms(i.node).map((t) => t.coef.d) : [i.coef.d]));
    const m = denoms.reduce((a, d) => lcm(a, d), 1n);
    if (m > 1n) {
      const single = denoms.filter((d) => d > 1n).every((d) => d === m);
      const w = where(ws);
      push(steps, ws.clearFractions(Fraction.of(m)), {
        title: `Multiply ${w} by $${m}$`,
        explanation: single
          ? `Multiplying by $${m}$ clears the fraction, so there is nothing left to divide.`
          : `$${m}$ is the least common multiple of the denominators, so multiplying by it clears every fraction.`,
        hint: `There's a fraction. What could you multiply ${w} by to get rid of it?`,
        operation: `\\times ${m}`,
      });
    }
  }

  // Brackets around just a number, like 3(2), are "simplify" rather than "expand"
  const hasBrackets = ws.parts.flat().some((i) => i.kind === 'raw' && containsNode(i.node, (n) => n.type === 'group' && variablesIn(n).size > 0));
  const expanded = ws.expand();
  if (expanded) {
    push(
      steps,
      expanded,
      hasBrackets
        ? {
            title: 'Expand the parentheses',
            explanation: 'Multiply every term inside the parentheses by what is outside it. Watch the signs: a minus outside changes the sign of each term inside.',
            hint: 'Start by multiplying out the parentheses.',
          }
        : { title: 'Simplify', explanation: 'Write each term in its simplest form.', hint: 'Can any of the terms be written more simply?' },
    );
  }

  const collected = ws.collect();
  if (collected) {
    push(steps, collected, {
      title: 'Collect like terms',
      explanation: `Slide the matching terms together, then add them up.`,
      hint: `Which terms are the same kind? Combine them.`,
    });
  }
}

