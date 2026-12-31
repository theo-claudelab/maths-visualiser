import type { ComponentType } from 'react';

/**
 * Every kind of problem plugs into the single input box through this
 * interface. The app asks each module in turn whether it recognises what was
 * typed; the first to say yes gets to show its Scene.
 *
 * To add one: write pure, tested logic in src/topics/<topic>/logic/, a Scene
 * component in components/, export a TopicModule from index.ts, and list it
 * in src/topics.ts (order matters: more specific modules first).
 */
export interface TopicModule<P = any> {
  id: string;
  /** Shown as a badge in the input box once recognised, e.g. "Inequality". */
  name: string;
  /** Example inputs offered on the start screen. */
  examples: { label?: string; input: string }[];
  /**
   * Return the parsed problem if this module handles the input, or null if
   * it doesn't. Throw a TopicInputError when it clearly is this kind of
   * problem but something is wrong, so the message can be shown.
   */
  recognise(input: string): { problem: P; badge?: string } | null;
  /**
   * Set for quick answers rather than worked solutions: they show on every keystroke instead of after a
   * pause, and the Scene stays put and updates as its problem changes instead of starting again.
   */
  live?: boolean;
  Scene: ComponentType<{ problem: P }>;
  /**
   * Optional: write a new question like this one, for "Try one like this", when swapping in random
   * numbers wouldn't work (a sequence needs a pattern). Return null to fall back to random numbers.
   */
  similar?(problem: P, input: string, rand: () => number): string | null;
}

export class TopicInputError extends Error {
  name = 'TopicInputError';
}
