import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { route } from './core/router';
import type { Route } from './core/router';
import type { TopicModule } from './core/topic';
import { suggest } from './core/suggest';
import { AskContext } from './core/ask';
import { remember, settle, useHistory } from './core/history';
import { preload } from './core/lazyScene';
import { PracticeContext } from './core/practice';
import { sharedQuestion, syncAddress } from './core/share';
import { canMakeSimilar, similarQuestion } from './core/similar';
import { Logo } from './core/ui/Logo';
import { CommandBar } from './core/ui/CommandBar';
import { useDebounced, useStoredState } from './core/ui/hooks';
import { HistoryIcon, MoonIcon, PinIcon, SunIcon } from './core/ui/icons';
import { Button, cx } from './core/ui/primitives';
import { region, setRegion } from './core/region';
import { setTheme, useTheme } from './core/theme';
import { StarField } from './core/ui/StarField';
import { TopicBar } from './core/ui/TopicBar';
import { Start } from './start/Start';
import { isPinned, togglePin, usePins } from './start/pins';
import { TimerDock } from './TimerDock';
import { groups, showcase, topics } from './topics';
import { SPRING, SPRING_SOFT } from './core/ui/motion';

const PLACEHOLDERS = mixed(topics.filter((t) => t.live && t.id !== 'history'), topics.filter((t) => !t.live));
/** Two examples from each topic, going back and forth between everyday questions and maths. */
function mixed(a: TopicModule[], b: TopicModule[]): string[] {
  const [x, y] = [a, b].map((ts) => [0, 1].flatMap((i) => ts.flatMap((t) => t.examples[i]?.input ?? [])).filter((p) => p.length < 32));
  return Array.from({ length: Math.max(x.length, y.length) }, (_, i) => [x[i % x.length], y[i % y.length]]).flat();
}

/** The whole app: one box, and whatever it recognises plays out underneath. */
export default function App() {
  // A share link's question wins over the one remembered from last time
  const [input, setText] = useStoredState('input', '', sharedQuestion);
  // Whether the last change came from a slider or a button in the answer, rather than the box
  const byControl = useRef(false);
  const setInput = useCallback((q: string) => {
    byControl.current = false;
    if (!q) settle();
    setText(q);
  }, []);
  const ask = useCallback((q: string) => {
    byControl.current = true;
    setText(q);
  }, []);
  // Quick answers follow every keystroke. Worked solutions wait for a short pause, so the animation isn't
  // restarted by every letter.
  const settled = useDebounced(input, 180);
  const instant = useMemo(() => route(input, topics), [input]);
  const live = instant.kind !== 'match' || !!instant.module.live;
  const debounced = instant.kind === 'empty' || (live && instant.kind === 'match') ? input : settled;
  const latest = useMemo(() => (debounced === input ? instant : route(debounced, topics)), [debounced, input, instant]);
  // Half-typed words often mean nothing for a moment ("5 miles in k…"): keep the last answer up, dimmed,
  // rather than jumping back to the start screen and out again
  const { result, held } = useHeld(latest);
  const matched = result.kind === 'match';
  const big = !matched;
  const suggestions = useMemo(() => (result.kind === 'error' || held ? suggest(input, showcase) : []), [result, held, input]);
  const { header, headerHeight, hidden, handlers } = useHideOnScroll(matched, input);
  const main = useRef<HTMLElement>(null);
  useScrollKeys(main);
  useEffect(() => syncAddress(matched && !held ? debounced : null), [matched, held, debounced]);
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
  // Questions that stay on screen for a moment go into the history
  const asked = matched && !held && result.module.id !== 'history' ? result.question : null;
  useEffect(() => {
    if (!asked || asked !== input) return;
    const t = setTimeout(() => remember(asked, byControl.current), 1500);
    return () => clearTimeout(t);
  }, [asked, input]);
  const past = useHistory();
  const beforeTexts = useMemo(() => past.map((p) => p.q), [past]);
  const pins = usePins();
  const pinned = !!asked && isPinned(pins, asked);
  const theme = useTheme();
  // The opening animation brings in the first page. After that, things bring themselves in
  const first = document.documentElement.classList.contains('intro');

  // What the answer on screen is for. Answers are downloaded the first time they're needed, so it can lag behind.
  const sceneKey = matched ? (result.module.live ? result.module.id : `${result.module.id}:${result.question}`) : '';
  const [shown, setShown] = useState('');
  // Once the page is up and quiet, get the most used ones ready
  useEffect(() => {
    const t = setTimeout(() => topics.filter((m) => ['calculator', 'weather', 'quadratics', 'timer'].includes(m.id)).forEach((m) => preload(m.Scene)), 2500);
    return () => clearTimeout(t);
  }, []);

  // Enter shows the first step. If it's pressed straight after typing, wait until the question has been read
  // and its working is on screen.
  const [startPending, setStartPending] = useState(false);
  useEffect(() => {
    if (!startPending || input !== debounced || (matched && !held && shown !== sceneKey)) return;
    setStartPending(false);
    if (matched && !held) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  }, [startPending, input, debounced, matched, held, shown, sceneKey]);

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
                initial={first ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
                className="mb-6 text-center text-2xl font-semibold tracking-tight [text-shadow:var(--title-glow)] sm:text-4xl"
              >
                <span className="mb-5 block text-4xl [text-shadow:none] sm:text-5xl">
                  <Logo />
                </span>
                {'What do you want to know?'.split(' ').map((w) => <span key={w}><span data-in="word" className="inline-block">{w}</span> </span>)}
              </motion.h1>
            )}
          </AnimatePresence>
          <div data-in="bar">
          <CommandBar
            value={input}
            onChange={setInput}
            onSubmit={() => {
              if (asked === input) remember(input, byControl.current);
              settle();
              setStartPending(true);
            }}
            badge={matched ? result.badge : undefined}
            // With something to suggest, plain words get suggestions rather than being told off about missing signs
            error={result.kind === 'error' && input === debounced && !(suggestions.length && /^[\p{L}\s']+$/u.test(input)) ? result.message : undefined}
            suggestions={suggestions}
            placeholders={PLACEHOLDERS}
            before={beforeTexts}
            action={
              asked && (
                <button type="button" onClick={() => togglePin(asked)} aria-pressed={pinned} aria-label={pinned ? 'Unpin from your start page' : 'Pin to your start page'} title={pinned ? 'Unpin from your start page' : 'Pin to your start page'} className={cx('hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl sm:flex', pinned ? 'text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
                  <PinIcon size={18} filled={pinned} />
                </button>
              )
            }
            big={big}
          />
          </div>
          {/* Part of the layout animation too, so it glides when the title, an error or the symbols come and go */}
          <motion.div layout="position" transition={SPRING_SOFT}>
            <TopicBar groups={groups} activeId={matched ? result.module.id : undefined} onPick={setInput} />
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
              data-in="tile"
              // Quick answers update in place; a worked solution starts afresh for each question
              key={sceneKey}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
              transition={SPRING_SOFT}
              className={cx('mt-6 transition-[filter] duration-200', held && 'opacity-60 dark:brightness-50')}
            >
              <AskContext.Provider value={ask}>
              <PracticeContext.Provider value={practice}>
                <Suspense fallback={<div className="h-64" />}>
                  <result.module.Scene problem={result.problem} />
                  <OnShow key={sceneKey} tell={(on) => setShown(on ? sceneKey : '')} />
                </Suspense>
              </PracticeContext.Provider>
              </AskContext.Provider>
              {/* On wider screens this is in the search bar */}
              {asked && (
                <div className="mt-6 flex justify-center sm:hidden">
                  <Button size="sm" variant="ghost" aria-pressed={pinned} onClick={() => togglePin(asked)}><PinIcon size={14} filled={pinned} /> {pinned ? 'On your start page' : 'Pin to your start page'}</Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {!input && <Start onPick={setInput} />}
        </div>
      </main>

      {/* In the corner on the start page, and anywhere there's room beside the search bar */}
      <div className={cx('absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 z-20 gap-1', big ? 'flex' : 'hidden xl:flex')}>
        <button
          data-in
          type="button"
          onClick={() => setRegion(region === 'us' ? 'uk' : 'us')}
          aria-label={region === 'us' ? 'American. Switch to British units and spelling' : 'British. Switch to American units and spelling'}
          title={region === 'us' ? 'Switch to British units and spelling' : 'Switch to American units and spelling'}
          className="mr-1 flex h-10 items-center gap-0.5 rounded-2xl text-xs font-semibold"
        >
          {(['us', 'uk'] as const).map((r) => (
            <span key={r} className={cx('rounded-lg px-2 py-1', r === region ? 'bg-accent-soft text-accent' : 'text-muted')}>{r.toUpperCase()}</span>
          ))}
        </button>
        <Corner label="Your history" onClick={() => setInput('history')}><HistoryIcon size={18} /></Corner>
        <Corner label={theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}</Corner>
      </div>
      <TimerDock hidden={matched && result.module.id === 'timer'} onOpen={setInput} />
    </div>
  );
}

function Corner({ label, ...rest }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button data-in type="button" aria-label={label} title={label} className="flex h-10 w-10 items-center justify-center rounded-2xl text-muted hover:bg-surface-2 hover:text-fg" {...rest} />;
}

/** Says when the Scene beside it is on screen: neither appears until it has downloaded. */
function OnShow({ tell }: { tell: (on: boolean) => void }) {
  useEffect(() => {
    tell(true);
    return () => tell(false);
  }, []);
  return null;
}

const HOLD = 900; // ms

/** The latest result, except that an answer outlives an unrecognised question for a moment (`held`). */
function useHeld(latest: Route): { result: Route; held: boolean } {
  const [last, setLast] = useState<Route | null>(null);
  useEffect(() => {
    if (latest.kind !== 'error') return setLast(latest.kind === 'match' ? latest : null);
    const t = setTimeout(() => setLast(null), HOLD);
    return () => clearTimeout(t);
  }, [latest]);
  const held = latest.kind === 'error' && last !== null;
  return { result: held ? last : latest, held };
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
