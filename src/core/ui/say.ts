import type { ReactNode } from 'react';
import { say, uk } from '../region';

/** The same for whatever a component was given to show: plain text is put in the chosen spelling, anything else is left alone. */
export function sayNode(node: ReactNode): ReactNode {
  if (!uk) return node;
  if (typeof node === 'string') return say(node);
  return Array.isArray(node) ? node.map((n: ReactNode) => (typeof n === 'string' ? say(n) : n)) : node;
}
