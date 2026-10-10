import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { route } from './core/router';
import { PracticeContext } from './core/practice';
import { sharedQuestion, syncAddress } from './core/share';
import { canMakeSimilar, similarQuestion } from './core/similar';
import { CommandBar } from './core/ui/CommandBar';
import { useDebounced, useStoredState } from './core/ui/hooks';
import { cx } from './core/ui/primitives';
import { StarField } from './core/ui/StarField';
import { TopicBar } from './core/ui/TopicBar';
import { showcase, topics } from './topics';
import { SPRING, SPRING_SOFT } from './core/ui/motion';

const PLACEHOLDERS = topics.flatMap((t) => t.examples.slice(0, 2).map((e) => e.input)).filter((p) => p.length < 32);
/** The whole app: one box, and whatever it recognises plays out underneath. */
export default function App() {
  // A share link's question wins over the one remembered from last time
  const [input, setInput] = useStoredState('input', '', sharedQuestion);
  const debounced = useDebounced(input, 300);
  const result = useMemo(() => route(debounced, topics), [debounced]);
  const matched = result.kind === 'match';
  const big = !matched;
  const { header, headerHeight, hidden, handlers } = useHideOnScroll(matched, input);
  const main = useRef<HTMLElement>(null);
  useScrollKeys(main);
  useEffect(() => syncAddress(matched ? debounced : null), [matched, debounced]);
  // "Try one like this": a fresh question of the same kind, from the top
  const practice = useMemo(
    () => ({
      available: matched && canMakeSimilar(debounced, result.module),
      tryAnother: () => {
        const q = matched ? similarQuestion(debounced, topics) : null;
        if (!q) return false;
        setInput(q);
        main.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      },
    }),
    [matched, debounced, result, setInput],
  );
  // Enter shows the first step. If it's pressed straight after typing, wait until the question has been read
  // and its working is on screen (child effects run first, so the stage is listening by the time this runs).
  const [startPending, setStartPending] = useState(false);
  useEffect(() => {
    if (!startPending || input !== debounced) return;
    setStartPending(false);
    if (matched) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  }, [startPending, input, debounced, matched]);

  return (
    // The page itself never scrolls (so swipes on the topic bar can't move it). The input and
    // topic bar stay pinned at the top; only the solution area below scrolls, inside its own box.
    <div className="backdrop relative h-dvh overflow-hidden">
      <StarField />

      {/* The search bar floats over the top of the answer. When a long answer is scrolled, it slides up out
          of the way; scrolling back up brings it back. It never pushes the answer around: the answer sits
          below it to start with (padding), and where it scrolls under the bar it fades out. */}
      <motion.div
        ref={header}
        animate={{ y: hidden ? -headerHeight - 12 : 0, opacity: hidden ? 0 : 1 }}
        transition={SPRING}
        className={cx('absolute inset-x-0 top-0 z-10 px-4 sm:px-6', hidden && 'pointer-events-none')}
        aria-hidden={hidden || undefined}
      >
        <motion.div
          layout
          transition={SPRING_SOFT}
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
            onSubmit={() => setStartPending(true)}
            badge={matched ? result.badge : undefined}
            error={result.kind === 'error' && input === debounced ? result.message : undefined}
            placeholders={PLACEHOLDERS}
            big={big}
          />
          {/* Part of the layout animation too, so it glides when the title, an error or the symbols come and go */}
          <motion.div layout="position" transition={SPRING_SOFT}>
            <TopicBar topics={showcase} activeId={matched ? result.module.id : undefined} onPick={setInput} />
          </motion.div>
        </motion.div>
      </motion.div>

      <main
        ref={main}
        {...handlers}
        className="scroll-area absolute inset-0 overflow-y-auto overscroll-contain"
        // Where the answer starts fading out under the bar (0 once the bar has slid away)
        style={{ '--head': `${hidden ? 0 : headerHeight}px` } as React.CSSProperties}
      >
        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6" style={{ paddingTop: headerHeight + 8 }}>
        <AnimatePresence mode="wait">
          {result.kind === 'match' && (
            <motion.div
              key={`${result.module.id}:${debounced}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
              transition={SPRING_SOFT}
              className="mt-6"
            >
              <PracticeContext.Provider value={practice}>
                <result.module.Scene problem={result.problem} />
              </PracticeContext.Provider>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

const NUDGE = 6; // pixels of scrolling in one direction before the bar reacts
const SETTLE = 350; // ms to ignore movement while the bar slides

/**
 * Slide the floating search bar away while scrolling down through an answer, and back when scrolling
 * up. Only when there's more answer than fits on the screen: if it all fits, the bar stays put.
 */
function useHideOnScroll(active: boolean, key: string) {
  const header = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [hidden, setHidden] = useState(false);
  const lastScroll = useRef(0);
  const lastTouch = useRef<number | null>(null);
  const travel = useRef(0);
  const settling = useRef(0);

  // The answer starts below the bar, so it needs to know how tall the bar is (it changes: big start
  // screen, symbols open, examples open)
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const set = (h: boolean) => {
    setHidden((was) => {
      if (was !== h) settling.current = performance.now() + SETTLE;
      return h;
    });
    travel.current = 0;
  };
  // A new problem, or going back to the start screen, always shows the bar
  useEffect(() => set(false), [active, key]);

  /** Some movement over the answer: positive is down (towards the end). */
  const nudge = (dy: number, main: HTMLElement) => {
    if (!active || !dy || performance.now() < settling.current) return;
    // Nothing more to see? Then hiding the bar would only be a distraction
    if (main.scrollHeight <= main.clientHeight + 4) return set(false);
    if (dy < 0 && main.scrollTop <= 0) return set(false);
    // Near the top, don't hide: a phone's bounce at the top of a scroll springs back downwards, which
    // would otherwise look like scrolling down and hide the bar straight after it reappeared
    if (dy > 0 && main.scrollTop < 12) return;
    travel.current = Math.sign(dy) === Math.sign(travel.current) ? travel.current + dy : dy;
    if (travel.current > NUDGE) set(true);
    else if (travel.current < -NUDGE) set(false);
  };

  const handlers = {
    onWheel: (e: React.WheelEvent<HTMLElement>) => nudge(e.deltaY, e.currentTarget),
    onTouchStart: (e: React.TouchEvent) => (lastTouch.current = e.touches[0].clientY),
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      const y = e.touches[0].clientY;
      if (lastTouch.current !== null) nudge(lastTouch.current - y, e.currentTarget); // finger up = scrolling down
      lastTouch.current = y;
    },
    onTouchEnd: () => (lastTouch.current = null),
    // Dragging the scrollbar and other scrolling with no wheel or finger
    onScroll: (e: React.UIEvent<HTMLElement>) => {
      const y = e.currentTarget.scrollTop;
      const dy = y - lastScroll.current;
      lastScroll.current = y;
      nudge(dy, e.currentTarget);
    },
  };
  return { header, headerHeight, hidden, handlers };
}

/**
 * ↑ ↓ and Page Up / Down scroll the answer. It scrolls in its own box (so the search bar can float
 * over it), which the browser's own arrow-key scrolling doesn't reach unless something inside it has focus.
 */
function useScrollKeys(main: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = main.current;
      const target = e.target instanceof Element ? e.target : null;
      if (!el || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      // Leave boxes, buttons that use arrows (the topics), and anything already inside the answer to the browser
      if (target?.closest('input, textarea, select, [contenteditable], .topic-strip, [data-examples]') || (target && el.contains(target))) return;
      const page = el.clientHeight * 0.85;
      const by = { ArrowDown: 60, ArrowUp: -60, PageDown: page, PageUp: -page }[e.key];
      if (by === undefined) return;
      e.preventDefault();
      el.scrollBy({ top: by, behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [main]);
}
