import { sayQuestion } from '@/core/region';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { CheckResult } from '../steps/types';
import { usePractice } from '../practice';
import { AlertIcon, CheckIcon, XIcon } from './icons';
import { cx } from './primitives';
import { sparkle } from './sparkle';
import { RichText } from './Tex';

const styles: Record<CheckResult['status'], string> = {
  correct: 'border-good/40 bg-good-soft',
  partial: 'border-warn/40 bg-warn-soft',
  incorrect: 'border-bad/40 bg-bad-soft',
  invalid: 'border-line bg-surface-2',
};
const iconColour: Record<CheckResult['status'], string> = { correct: 'text-good', partial: 'text-warn', incorrect: 'text-bad', invalid: 'text-muted' };

/** "Got an answer?" — a compact box that marks your own answer. */
export function CheckBar({ prompt = 'Got an answer? Check it', placeholder, check }: { prompt?: string; placeholder?: string; check: (input: string) => CheckResult }) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (usePractice()?.embedded) return null;
  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setResult(check(input));
          setAttempt((a) => a + 1);
        }}
        className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 pl-4 transition focus-within:border-accent/60 focus-within:ring-4 focus-within:ring-accent/10"
      >
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setResult(null);
          }}
          placeholder={sayQuestion(placeholder ?? prompt)}
          aria-label={prompt}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent font-mono text-[15px] outline-none placeholder:font-sans placeholder:text-muted"
        />
        <button type="submit" className="h-9 shrink-0 rounded-xl bg-fg px-4 text-sm font-semibold text-bg transition hover:opacity-90 active:scale-95">
          Check
        </button>
      </form>
      <Verdict result={result} attempt={attempt} />
    </div>
  );
}

/** Whether it was right, and why. `attempt` changes each time, so the same verdict twice still moves. */
export function Verdict({ result, attempt }: { result: CheckResult | null; attempt: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result?.status === 'correct') sparkle(box.current);
  }, [attempt]);
  return (
      <AnimatePresence mode="popLayout">
        {result && (
          <motion.div
            ref={box}
            key={attempt}
            initial={{ opacity: 0, y: 6 }}
            animate={result.status === 'incorrect' ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] } : { opacity: 1, y: 0, scale: [0.97, 1.02, 1] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className={cx('mt-2 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-sm', styles[result.status])}
            role="status"
          >
            <span className={cx('mt-0.5 shrink-0', iconColour[result.status])}>
              {result.status === 'correct' ? <CheckIcon size={16} className="ink" /> : result.status === 'incorrect' ? <XIcon size={16} className="ink" /> : <AlertIcon size={16} />}
            </span>
            <RichText text={result.message} />
          </motion.div>
        )}
      </AnimatePresence>
  );
}
