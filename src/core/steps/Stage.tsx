import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { RichText, Tex } from '../ui/Tex';
import { cx } from '../ui/primitives';
import { AlertIcon, ChevronLeftIcon, ChevronRightIcon, DiceIcon, EyeIcon, LightbulbIcon, RotateIcon, ShareIcon } from '../ui/icons';
import { usePractice } from '../practice';
import { shareLink } from '../share';
import { MathLine } from './MathLine';
import type { Line } from './types';
import { lineLatex } from './types';
import type { Stepper } from './useStepper';
import { SPRING, SPRING_SNAPPY } from '../ui/motion';

interface Props {
  stepper: Stepper;
  /** The question as tokens: what's on stage before the first step. */
  start: Line;
  /** Hide the big line (for topics where the diagram is the main event, like trees). */
  compact?: boolean;
  /** Text shown before the first step. */
  intro?: string;
  /** Respond to arrow keys. Only one stage on screen should. */
  keyboard?: boolean;
}

/**
 * The shared "stage": the current line of working, big and animated, with
 * earlier lines stacked above, the step's explanation below, and controls.
 */
export function Stage({ stepper, start, compact = false, intro, keyboard = true }: Props) {
  const { steps, index } = stepper;
  const step = steps[index];
  const line = stepper.lineFor(start);
  const tone = step?.tone ?? 'default';
  const historyRef = useRef<HTMLDivElement>(null);

  useKeyboard(stepper, keyboard);
  useEffect(() => {
    historyRef.current?.scrollTo({ top: historyRef.current.scrollHeight, behavior: 'smooth' });
  }, [index]);

  // Earlier lines: the question, then the result of each finished step (skipping repeats)
  const history: { i: number; tex: string }[] = [];
  let last = lineLatex(start);
  if (index >= 0) history.push({ i: -1, tex: last });
  for (let i = 0; i < index; i++) {
    const tex = steps[i].latex ?? last;
    if (tex !== last) history.push({ i, tex });
    last = tex;
  }
  // Don't repeat the line that's already big on stage
  if (history.length && history[history.length - 1].tex === lineLatex(line)) history.pop();

  return (
    <div className="flex flex-col">
      {!compact && (
        <>
          <div ref={historyRef} className="history-mask max-h-44 overflow-y-auto px-2 sm:max-h-56">
            <AnimatePresence initial={false}>
              {history.map((h) => (
                <motion.button
                  key={`${h.i}:${h.tex}`}
                  type="button"
                  onClick={() => stepper.goTo(h.i)}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="block w-full rounded-lg py-1 text-center text-base text-muted transition-colors hover:bg-surface-2 hover:text-fg sm:text-lg"
                  title="Go back to this line"
                >
                  <Tex math={h.tex} />
                </motion.button>
              ))}
            </AnimatePresence>
          </div>

          <motion.div
            layout
            style={{ borderRadius: 24 }}
            className={cx(
              'relative my-3 flex min-h-36 items-center justify-center px-4 py-8 transition-colors duration-500 sm:min-h-44 sm:px-8',
              tone === 'warning' && 'bg-warn-soft ring-1 ring-warn/30',
              tone === 'result' && 'bg-good-soft ring-1 ring-good/30',
              tone !== 'warning' && tone !== 'result' && 'bg-surface ring-1 ring-line',
            )}
          >
            <AnimatePresence>
              {tone === 'warning' && (
                <motion.span
                  initial={{ scale: 0.5, opacity: 0, y: 6 }}
                  animate={{ scale: [0.5, 1.15, 1], opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-warn px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm dark:text-black"
                >
                  Sign flips!
                </motion.span>
              )}
            </AnimatePresence>
            <MathLine line={line} />
            {/* Its own layer, so the line of math isn't cut off at the edges */}
            {tone === 'result' && <span aria-hidden className="sheen pointer-events-none absolute! inset-0 rounded-[24px]" />}
          </motion.div>
        </>
      )}

      <Caption stepper={stepper} intro={intro} />
      <Controls stepper={stepper} />
    </div>
  );
}

function Caption({ stepper, intro }: { stepper: Stepper; intro?: string }) {
  const { steps, index } = stepper;
  const step = steps[index];
  const nextHint = steps[index + 1]?.hint;
  return (
    <div className="min-h-24 px-1">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={index} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }} transition={{ ...SPRING, opacity: { duration: 0.2 } }}>
          {step ? (
            <>
              <div className="flex items-center gap-2.5">
                <span
                  className={cx(
                    'flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold',
                    step.tone === 'warning' ? 'bg-warn text-white dark:text-black' : step.tone === 'result' ? 'bg-good text-white dark:text-black' : 'bg-accent-soft text-accent',
                  )}
                >
                  {step.tone === 'warning' ? <AlertIcon size={13} /> : index + 1}
                </span>
                <h2 className="text-lg font-semibold leading-snug sm:text-xl">
                  <RichText text={step.title} />
                </h2>
              </div>
              {step.explanation && <RichText text={step.explanation} className="mt-1.5 block text-[15px] leading-relaxed text-muted" />}
            </>
          ) : (
            <p className="text-[15px] leading-relaxed text-muted">{intro ?? 'Have a go at the first step yourself, then press Next to see it. Stuck? Use a hint.'}</p>
          )}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {stepper.hintShown && nextHint && (
          <motion.div
            initial={{ opacity: 0, y: -4, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 flex gap-2.5 rounded-2xl border border-dashed border-accent/50 bg-accent-soft px-4 py-3 text-sm"
          >
            <LightbulbIcon className="mt-0.5 shrink-0 text-accent" />
            <RichText text={nextHint} className="text-fg" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Controls({ stepper }: { stepper: Stepper }) {
  const { steps, index, done } = stepper;
  const nextHint = steps[index + 1]?.hint;
  return (
    <div className="mt-4">
      <div className="flex items-center gap-2">
        <IconButton label="Previous step (←)" onClick={stepper.prev} disabled={index < 0}>
          <ChevronLeftIcon />
        </IconButton>
        <motion.button
          type="button"
          onClick={stepper.next}
          disabled={done}
          whileTap={{ scale: 0.96 }}
          className="group flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-6 whitespace-nowrap text-[15px] font-semibold text-accent-fg shadow-lg shadow-accent/20 transition-[filter,opacity,box-shadow] hover:brightness-110 disabled:opacity-40 disabled:shadow-none sm:flex-none sm:px-10"
        >
          {done ? 'Done' : index < 0 ? 'Start' : <>Next<span className="hidden sm:inline"> step</span></>}
          {!done && <ChevronRightIcon size={18} className="transition-transform duration-300 group-hover:translate-x-1" />}
        </motion.button>
        <IconButton label="Hint" onClick={stepper.showHint} disabled={done || !nextHint || stepper.hintShown} accent>
          <LightbulbIcon />
        </IconButton>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Start again (Home)" onClick={stepper.reset} disabled={index < 0}>
            <RotateIcon size={17} />
          </IconButton>
          <IconButton label="Show every step (End)" onClick={stepper.showAll} disabled={done}>
            <EyeIcon size={17} />
          </IconButton>
        </div>
      </div>
      <div className="mt-3 flex gap-1" aria-label={`${stepper.revealed} of ${steps.length} steps`}>
        {steps.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => stepper.goTo(i)}
            aria-label={`Go to step ${i + 1}`}
            className="group h-3 flex-1 py-1"
          >
            <span className="block h-1 overflow-hidden rounded-full bg-surface-2 transition group-hover:bg-line">
              <motion.span
                className={cx('block h-full rounded-full', s.tone === 'warning' ? 'bg-warn' : s.tone === 'result' ? 'bg-good' : 'bg-accent')}
                initial={false}
                animate={{ width: i <= index ? '100%' : '0%' }}
                transition={SPRING_SNAPPY}
              />
            </span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center">
        <p className="hidden text-xs text-muted sm:block">
          <kbd className="font-sans">→</kbd> next · <kbd className="font-sans">←</kbd> back · type to ask something new
        </p>
        <div className="ml-auto flex items-center gap-1">
          <TryAnotherButton />
          <ShareButton step={index} />
        </div>
      </div>
    </div>
  );
}

/** Swaps in a new question of the same kind with different numbers, to practise on. */
function TryAnotherButton() {
  const practice = usePractice();
  const [none, setNone] = useState(false);
  if (!practice?.available) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (practice.tryAnother()) return;
        setNone(true);
        setTimeout(() => setNone(false), 1800);
      }}
      title="A new question like this one, with different numbers"
      className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-muted transition hover:bg-surface-2 hover:text-fg"
    >
      <DiceIcon size={14} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={none ? 'none' : 'try'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          {none ? 'No other version of this one' : 'Try one like this'}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/** Copies a link that opens this question at this step (or uses the phone's share sheet). */
function ShareButton({ step }: { step: number }) {
  const [copied, setCopied] = useState(false);
  if (usePractice()?.embedded) return null;
  const share = async () => {
    const url = shareLink(step);
    // Phones and tablets: the system share sheet
    if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
      try {
        await navigator.share({ url, title: 'Math walkthrough' });
      } catch {
        /* closed without sharing */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link:', url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button type="button" onClick={share} title="Copy a link to this step" className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-muted transition hover:bg-surface-2 hover:text-fg">
      <ShareIcon size={14} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={copied ? 'done' : 'share'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          {copied ? 'Link copied' : 'Share'}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function IconButton({ label, onClick, disabled, children, accent }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; accent?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cx(
        'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition active:scale-95 disabled:opacity-30',
        accent ? 'bg-accent-soft text-accent hover:brightness-95 dark:hover:brightness-125' : 'text-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}

/** ← → (and Space) step through, Home starts again, End shows every step: unless you're typing in a box or moving along the topics. */
function useKeyboard(stepper: Stepper, enabled: boolean) {
  const ref = useRef(stepper);
  ref.current = stepper;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      // (Enter in the search bar sends a synthetic → from window itself, which isn't an element)
      const el = e.target instanceof Element ? e.target : null;
      if (e.defaultPrevented || el?.closest('input, textarea, select, [contenteditable], .topic-strip, [data-examples]') || e.metaKey || e.ctrlKey || e.altKey) return;
      const s = ref.current;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        s.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        s.prev();
      } else if (e.key === 'Home') {
        e.preventDefault();
        s.reset();
      } else if (e.key === 'End') {
        e.preventDefault();
        s.showAll();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
