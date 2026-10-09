/**
 * The shared shape of a worked solution. Topic logic produces Step[] and the
 * stage renders them. Text fields may contain inline maths in $...$ and **bold**.
 */
export type StepTone = 'default' | 'key' | 'warning' | 'result';

/** How a token is emphasised while it animates. */
export type TokenTone = 'new' | 'cancel' | 'merge' | 'flip' | 'focus';

/**
 * One piece of a line of working, such as "3x", "- 5" or "<". Tokens keep the
 * same id from one frame to the next, which is what lets the stage slide a
 * term across the sign instead of just redrawing the line.
 */
export interface Token {
  id: string;
  tex: string;
  tone?: TokenTone;
}

export type Line = Token[];

export interface Step {
  /** Short heading, e.g. "Add $5$ to both sides". */
  title: string;
  /** The working line after this step, as display LaTeX (used for the history). */
  latex?: string;
  /**
   * Animated sub-states of this step, e.g. [show +5 on both sides, cancel, simplify].
   * The last frame is the result. Optional: steps without frames just show `latex`.
   */
  frames?: Line[];
  /** Why this step is done. */
  explanation?: string;
  /** A nudge shown in hint mode before the step is revealed. */
  hint?: string;
  /** 'warning' for traps like flipping the inequality sign, 'result' for the answer. */
  tone?: StepTone;
  /** What was done, as a short LaTeX note, e.g. "+5" or "\div(-2)". */
  operation?: string;
}

export interface CheckResult {
  status: 'correct' | 'incorrect' | 'partial' | 'invalid';
  message: string;
}

export const lineLatex = (line: Line) => line.map((t) => t.tex).join(' ');

/** A single-token line, for steps that are just a piece of LaTeX. */
export const staticLine = (id: string, tex: string): Line => [{ id, tex }];
