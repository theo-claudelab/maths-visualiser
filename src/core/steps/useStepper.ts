import { useCallback, useEffect, useMemo, useState } from 'react';
import { takeSharedStep } from '../share';
import type { Line, Step } from './types';
import { lineLatex } from './types';

const FRAME_MS = 750;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export interface Stepper {
  steps: Step[];
  /** −1 before the first step, otherwise the index of the step on screen. */
  index: number;
  /** Which animation frame of the current step is showing. */
  frame: number;
  /** Number of steps revealed so far (index + 1). */
  revealed: number;
  done: boolean;
  playing: boolean;
  hintShown: boolean;
  next: () => void;
  prev: () => void;
  goTo: (i: number) => void;
  replay: () => void;
  reset: () => void;
  showAll: () => void;
  showHint: () => void;
  /** The line the stage should show right now, given where the question started. */
  lineFor: (start: Line) => Line;
}

/** State for stepping through a solution, auto-playing each step's animation frames. */
export function useStepper(steps: Step[]): Stepper {
  // A share link can open the first walkthrough at a particular step (with its animation already finished)
  const [shared] = useState(() => takeSharedStep(steps.length));
  const [index, setIndex] = useState(shared ?? -1);
  const [frame, setFrame] = useState(() => (shared === null ? 0 : Math.max(0, (steps[shared]?.frames?.length ?? 1) - 1)));
  const [hintFor, setHintFor] = useState<number | null>(null);

  const step = steps[index];
  const lastFrame = Math.max(0, (step?.frames?.length ?? 1) - 1);
  const playing = !!step && frame < lastFrame;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setFrame((f) => f + 1), FRAME_MS);
    return () => clearTimeout(t);
  }, [playing, frame, index]);

  const enter = useCallback(
    (i: number, atEnd = false) => {
      const s = steps[i];
      const frames = s?.frames?.length ?? 1;
      setIndex(i);
      setFrame(atEnd || reducedMotion() ? frames - 1 : 0);
      setHintFor(null);
    },
    [steps],
  );

  const next = useCallback(() => {
    if (playing) setFrame(lastFrame);
    else if (index < steps.length - 1) enter(index + 1);
  }, [playing, lastFrame, index, steps.length, enter]);

  const prev = useCallback(() => {
    if (index >= 0) enter(index - 1, true);
  }, [index, enter]);

  const lineFor = useCallback(
    (start: Line): Line => {
      // Walk back to the most recent step that has a line to show
      const lineAt = (i: number, f?: number): Line => {
        if (i < 0) return start;
        const s = steps[i];
        if (s.frames?.length) return s.frames[Math.min(f ?? s.frames.length - 1, s.frames.length - 1)];
        const prevLine = lineAt(i - 1);
        if (s.latex && s.latex !== lineLatex(prevLine)) return [{ id: `latex-${i}`, tex: s.latex }];
        // Same line as before (e.g. the answer): keep the tokens but drop the last step's highlights
        return prevLine.map(({ tone: _tone, ...t }) => t);
      };
      return lineAt(index, frame);
    },
    [steps, index, frame],
  );

  return useMemo(
    () => ({
      steps,
      index,
      frame,
      revealed: index + 1,
      done: index >= steps.length - 1 && !playing,
      playing,
      hintShown: hintFor === index + 1,
      next,
      prev,
      goTo: (i: number) => enter(i, true),
      replay: () => index >= 0 && enter(index),
      reset: () => enter(-1),
      showAll: () => enter(steps.length - 1, true),
      showHint: () => setHintFor(index + 1),
      lineFor,
    }),
    [steps, index, frame, playing, hintFor, next, prev, enter, lineFor],
  );
}
