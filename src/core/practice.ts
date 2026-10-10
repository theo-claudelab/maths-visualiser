import { createContext, useContext } from 'react';

/** "Try one like this": the app supplies it, the step controls show the button. */
export interface Practice {
  /** Whether there's anything to vary (numbers, or a topic that writes its own). */
  available: boolean;
  /** Swap in a similar question; false if none could be made. */
  tryAnother: () => boolean;
}

export const PracticeContext = createContext<Practice | null>(null);
export const usePractice = () => useContext(PracticeContext);
