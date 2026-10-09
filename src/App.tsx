import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { route } from './core/router';
import { CommandBar } from './core/ui/CommandBar';
import { useDebounced, useStoredState } from './core/ui/hooks';
import { cx } from './core/ui/primitives';
import { StarField } from './core/ui/StarField';
import { TopicBar } from './core/ui/TopicBar';
import { showcase, topics } from './topics';

const PLACEHOLDERS = topics.flatMap((t) => t.examples.slice(0, 2).map((e) => e.input)).filter((p) => p.length < 32);
/** The whole app: one box, and whatever it recognises plays out underneath. */
export default function App() {
  const [input, setInput] = useStoredState('input', '');
  const debounced = useDebounced(input, 300);
  const result = useMemo(() => route(debounced, topics), [debounced]);
  const matched = result.kind === 'match';
  const big = !matched;
  const { header, hidden, handlers } = useHideOnScroll(matched, debounced);

  return (
    // The page itself never scrolls (so swipes on the topic bar can't move it). The input and
    // topic bar stay pinned at the top; only the solution area below scrolls, inside its own box.
    <div className="backdrop flex h-dvh flex-col overflow-hidden">
      <StarField />

      {/* Scrolling down through an answer slides the search bar (and symbols) up out of the way;
          scrolling back up brings it back. Pulling it up by its own height hands the space to the answer. */}
      <motion.div
        ref={header}
        animate={{ marginTop: hidden ? -(header.current?.offsetHeight ?? 0) : 0, opacity: hidden ? 0 : 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 36 }}
        className={cx('relative z-10 shrink-0 px-4 sm:px-6', hidden && 'pointer-events-none')}
        aria-hidden={hidden || undefined}
      >
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 200, damping: 28 }}
          className={big ? 'mx-auto max-w-2xl pt-[14dvh] sm:pt-[20dvh]' : 'mx-auto max-w-3xl pt-4 sm:pt-5'}
        >
          <AnimatePresence>
            {big && (
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
                className="mb-6 text-center text-3xl font-semibold tracking-tight [text-shadow:0_0_10px_rgb(255_255_255/0.25),0_0_32px_rgb(255_255_255/0.35)] sm:text-5xl"
              >
                What are we solving?
              </motion.h1>
            )}
          </AnimatePresence>
          <CommandBar
            value={input}
            onChange={setInput}
            onSubmit={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))}
            badge={matched ? result.badge : undefined}
            error={result.kind === 'error' && input === debounced ? result.message : undefined}
            placeholders={PLACEHOLDERS}
            big={big}
          />
          <TopicBar topics={showcase} activeId={matched ? result.module.id : undefined} onPick={setInput} />
        </motion.div>
      </motion.div>

      <main {...handlers} className="scroll-area relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <AnimatePresence mode="wait">
          {result.kind === 'match' && (
            <motion.div
              key={`${result.module.id}:${debounced}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
              transition={{ type: 'spring', stiffness: 180, damping: 26 }}
              className="mt-6"
            >
              <result.module.Scene problem={result.problem} />
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

const NUDGE = 4; // pixels of movement in one direction before the bar reacts: even a slight scroll counts
const SETTLE = 450; // ms to ignore movement while the bar slides (the answer area resizing moves it too)

/**
 * Hide the header as soon as you scroll down over an answer, and bring it back as soon as you
 * scroll up. It listens to the gesture itself (wheel, finger), not just the scroll position, so it
 * still works when the answer is too short to scroll at all.
 */
function useHideOnScroll(active: boolean, key: string) {
  const header = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  const lastScroll = useRef(0);
  const lastTouch = useRef<number | null>(null);
  const travel = useRef(0);
  const settling = useRef(0);

  const set = (h: boolean) => {
    setHidden((was) => {
      if (was !== h) settling.current = performance.now() + SETTLE;
      return h;
    });
    travel.current = 0;
  };
  // A new problem, or going back to the start screen, always shows the bar
  useEffect(() => set(false), [active, key]);

  /** Some movement: positive is down (towards the end of the answer). */
  const nudge = (dy: number) => {
    if (!active || !dy || performance.now() < settling.current) return;
    // Count how far we've gone in the current direction; a change of direction starts again
    travel.current = Math.sign(dy) === Math.sign(travel.current) ? travel.current + dy : dy;
    if (travel.current > NUDGE) set(true);
    else if (travel.current < -NUDGE) set(false);
  };

  const handlers = {
    onWheel: (e: React.WheelEvent) => nudge(e.deltaY),
    onTouchStart: (e: React.TouchEvent) => (lastTouch.current = e.touches[0].clientY),
    onTouchMove: (e: React.TouchEvent) => {
      const y = e.touches[0].clientY;
      if (lastTouch.current !== null) nudge(lastTouch.current - y); // finger up = scrolling down
      lastTouch.current = y;
    },
    onTouchEnd: () => (lastTouch.current = null),
    // Dragging the scrollbar and other scrolling with no wheel or finger
    onScroll: (e: React.UIEvent<HTMLElement>) => {
      const y = e.currentTarget.scrollTop;
      const dy = y - lastScroll.current;
      lastScroll.current = y;
      nudge(dy);
    },
  };
  return { header, hidden, handlers };
}
