import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { route } from './core/router';
import type { Route } from './core/router';
import type { TopicModule } from './core/topic';
import { suggest } from './core/suggest';
import { AskContext } from './core/ask';
import { maybeFollowsOn, understand } from './core/understand';
import { Elsewhere, searchable } from './core/ui/Elsewhere';
import { history, remember, settle, useHistory } from './core/history';
import { useStudyTime } from './core/studied';
import { SAVED } from './core/stored';
import { arrange, countUse, counted, ranked, uses } from './core/uses';
import { preload } from './core/lazyScene';
import { PracticeContext } from './core/practice';
import { sayQuestion } from './core/region';
import { sharedQuestion, syncAddress } from './core/share';
import { canMakeSimilar, similarQuestion } from './core/similar';
import { CommandBar } from './core/ui/CommandBar';
import { useDebounced, useStoredState } from './core/ui/hooks';
import { PinIcon } from './core/ui/icons';
import { Button, cx } from './core/ui/primitives';
import { RegionSwitch, ThemeSwitch } from './core/ui/Switches';
import { HistorySheet } from './core/ui/HistorySheet';
import { burst, StarField } from './core/ui/StarField';
import { TopicBar } from './core/ui/TopicBar';
import { Start, editTiles } from './start/Start';
import { isPinned, togglePin, usePins } from './start/pins';
import { winkFor } from './topics/eggs/logic/eggs';
import { YourStuff } from './topics/mine/YourStuff';
import { Drift } from './topics/season/components/Drift';
import { SeasonLogo } from './topics/season/components/SeasonLogo';
import { PreviewBar } from './topics/season/components/PreviewBar';
import { useLook } from './topics/season/logic/store';
import { TimerDock } from './TimerDock';
import { useActive } from './active';
import { setOn } from './core/features';
import type { Feature } from './core/features';
import { topics as everything } from './topics';
import { SPRING, SPRING_SOFT } from './core/ui/motion';

const placeholdersFor = (topics: TopicModule[]) => mixed(topics.filter((t) => t.live && !['history', 'integrations', 'theoweb', 'addons'].includes(t.id)), topics.filter((t) => !t.live)).concat('tell me a joke');
/** Two examples from each topic, going back and forth between everyday questions and maths. */
function mixed(a: TopicModule[], b: TopicModule[]): string[] {
  const [x, y] = [a, b].map((ts) => [0, 1].flatMap((i) => ts.flatMap((t) => t.examples[i]?.input ?? [])).filter((p) => p.length < 32));
  return Array.from({ length: Math.max(x.length, y.length) }, (_, i) => [x[i % x.length], y[i % y.length]]).flat();
}

/** The whole app: one box, and whatever it recognises plays out underneath. */
export default function App() {
  const { topics, groups, showcase } = useActive();
  const showing = useLook();
  const season = showing?.look;
  // Ones for the time of year come first, unless what they need has been switched off
  const placeholders = useMemo(() => [...(season?.ideas.map(sayQuestion).filter((q) => route(q, topics).kind === 'match') ?? []), ...placeholdersFor(topics)], [topics, season]);
  useEffect(() => {
    const css = document.documentElement.style;
    for (const [name, v] of [['--tint-a', season?.glow[0]], ['--tint-b', season?.glow[1]], ['--cursor', showing?.doodle ? season?.bar : undefined]] as const) {
      if (v) css.setProperty(name, v);
      else css.removeProperty(name);
    }
  }, [season, showing?.doodle]);
  const hinted = useMemo(() => ['hold here for your past questions', ...placeholders], [placeholders]);
  // A share link's question wins over the one remembered from last time
  const [input, setText] = useStoredState('input', '', sharedQuestion);
  const typed = useRef(input);
  const answered = useRef<string | null>(null);
  const before = useRef<string | null>(null);
  // Whether the last change came from a slider or a button in the answer, rather than the box
  const byControl = useRef(false);
  const setInput = useCallback((q: string) => {
    byControl.current = false;
    if (!q) settle();
    // "What about tomorrow?" goes with whatever was answered before it was started on
    if (!q || !maybeFollowsOn(q) || !typed.current || !maybeFollowsOn(typed.current)) before.current = answered.current;
    typed.current = q;
    setText(q);
  }, []);
  const ask = useCallback((q: string) => {
    byControl.current = true;
    typed.current = q;
    setText(q);
  }, []);
  // Once typing pauses, work out what a question with typos, slang or something missing most likely means
  const paused = useDebounced(input, 320);
  const [exactly, setExactly] = useState<string | null>(null);
  const reading = useMemo(() => (paused === input && exactly !== input ? understand(input, before.current, topics) : null), [paused, input, exactly, topics]);
  const query = reading?.question ?? input;
  // Quick answers follow every keystroke. Worked solutions wait for a short pause, so the animation isn't
  // restarted by every letter.
  const settled = useDebounced(query, 180);
  const instant = useMemo(() => route(query, topics), [query, topics]);
  const live = instant.kind !== 'match' || !!instant.module.live;
  // Looking something up waits until it's had that reading, so "ny day" doesn't flash up a search on its way to "my day"
  const unread = instant.kind === 'match' && instant.module.id === 'lookup' && paused !== input && exactly !== input;
  const last = useRef(query);
  const debounced = unread ? last.current : instant.kind === 'empty' || (live && instant.kind === 'match') ? query : settled;
  useEffect(() => void (last.current = debounced), [debounced]);
  const latest = useMemo(() => (debounced === query ? instant : route(debounced, topics)), [debounced, query, instant, topics]);
  // Half-typed words often mean nothing for a moment ("5 miles in k…"): keep the last answer up, dimmed,
  // rather than jumping back to the start screen and out again
  const { result, held } = useHeld(latest);
  const matched = result.kind === 'match';
  const big = !matched;
  const suggestions = useMemo(() => (result.kind === 'error' || held ? suggest(input, showcase) : []), [result, held, input, showcase]);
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
    [matched, debounced, result, setInput, topics],
  );
  // Questions that stay on screen for a moment go into the history
  const asked = matched && !held && result.module.id !== 'history' ? result.question : null;
  useEffect(() => {
    if (!asked || asked !== query) return;
    const t = setTimeout(() => remember(asked, byControl.current), 1500);
    return () => clearTimeout(t);
  }, [asked, query]);
  // Staying on a topic counts as using it: once, however much the question's changed while there
  const using = asked && asked === query && result.kind === 'match' ? result.module.id : null;
  useStudyTime(result.kind === 'match' ? result.module.id : undefined);
  const used = useRef<string | null>(null);
  useEffect(() => {
    if (!input) used.current = null;
    if (!using || using === used.current) return;
    const t = setTimeout(() => (countUse(using), (used.current = using)), 1500);
    return () => clearTimeout(t);
  }, [using, !input]);
  // The bar's order only changes on the start page, so nothing moves from under a finger
  const order = useRef<string[]>([]);
  const bar = useMemo(() => {
    if (!input || !order.current.length) order.current = ranked(uses.get(), Date.now());
    return arrange(groups, order.current);
  }, [groups, !input]);
  // For anyone who was here before this was counted, go by what they've asked
  useEffect(() => {
    if (uses.get().length || !history().length) return;
    const t = setTimeout(() => uses.set(history().slice(0, 80).reverse().reduce((all, h) => { const r = route(h.q, everything); return r.kind === 'match' ? counted(all, r.module.id, h.at) : all; }, uses.get())), 3000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!asked || asked !== query || (!reading && maybeFollowsOn(input))) return;
    const t = setTimeout(() => (answered.current = asked), 500);
    return () => clearTimeout(t);
  }, [asked, query, reading, input]);
  const stuck = result.kind === 'error' && paused === input && searchable(input);
  // It would have been answered by something that's been switched off
  const without = useMemo(() => {
    // Looking it up picks up whatever's left, so that can be answering in its place
    if (!stuck && !(matched && !held && result.module.id === 'lookup')) return null;
    const r = route(input, everything);
    return r.kind === 'match' && !topics.includes(r.module) ? r.module : null;
  }, [stuck, matched, held, result, input, topics]);
  const past = useHistory();
  const beforeTexts = useMemo(() => past.map((p) => p.q), [past]);
  const pins = usePins();
  const pinned = !!asked && isPinned(pins, asked);
  const wink = matched && !held ? winkFor(result.module.id, result.question, result.problem) : null;
  useSecrets(setInput);
  // Two quick taps on the logo open what's coming up, and five do something else
  const taps = useRef<number[]>([]);
  const twice = useRef(0);
  useEffect(() => () => clearTimeout(twice.current), [input]);
  const soon = () => setInput("what's coming up");
  const tapLogo = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    clearTimeout(twice.current);
    if (taps.current.length >= 5) return setInput('as you wish');
    const [last, before, third] = [...taps.current].reverse();
    if (last - before < DOUBLE && !(before - third < DOUBLE)) twice.current = window.setTimeout(soon, DOUBLE);
  };
  // The questions asked before, over the top of everything else
  const [looking, setLooking] = useState(false);
  const [heldBefore, setHeldBefore] = useStoredState('history-held', false);
  useEffect(() => setLooking(false), [input]);
  useEffect(() => {
    if (!looking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setLooking(false);
    };
    const onDown = (e: PointerEvent) => !(e.target as Element).closest('[data-in=bar]') && setLooking(false);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [looking]);
  // Things to try, under the topics. They're about the start page, so they're only there
  const hints = useMemo(
    () => (input ? [] : [
      { touch: "Double tap the logo for what's coming up", mouse: "Double-click the logo for what's coming up", go: soon },
      { touch: 'Hold down on a tile to change them', mouse: 'Hold down on a tile to change them', go: editTiles },
      ...(past.length ? [{ touch: 'Hold down on the box for your past questions', mouse: 'Hold down on the box for your past questions', go: () => setLooking(true) }] : []),
    ]),
    [!input, !past.length],
  );
  // The opening animation brings in the first page. After that, things bring themselves in
  const first = /\b(?:intro|flip)\b/.test(document.documentElement.className);

  // What the answer on screen is for. Answers are downloaded the first time they're needed, so it can lag behind.
  const sceneKey = matched ? (result.module.live ? result.module.id : `${result.module.id}:${result.question}`) : '';
  const [shown, setShown] = useState('');
  // Once the page is up and quiet, get the most used ones ready
  useEffect(() => {
    const t = setTimeout(() => everything.filter((m) => ['calculator', 'weather', 'quadratics', 'timer'].includes(m.id)).forEach((m) => preload(m.Scene)), 2500);
    return () => clearTimeout(t);
  }, []);

  // Alerts are looked at whenever someone has Asyou open, as well as by the server's own clock
  useEffect(() => {
    if (!/\[\{/.test(localStorage.getItem('alerts') ?? '')) return;
    const look = () => !document.hidden && void import('./topics/alerts/logic/device').then((d) => d.refresh());
    const first = setTimeout(look, 4000);
    const again = setInterval(look, 5 * 60_000);
    return () => (clearTimeout(first), clearInterval(again));
  }, []);

  // The times for reminders go to the server as things change, once there are any
  useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    const begin = () => {
      if (stop || !/\[\{/.test(localStorage.getItem('reminders') ?? '')) return;
      void import('./topics/reminders/logic/device').then((d) => gone || (stop ??= d.watch()));
    };
    const heard = (e: Event) => (e as CustomEvent<string>).detail === 'reminders' && begin();
    const first = setTimeout(begin, 3000);
    window.addEventListener(SAVED, heard);
    return () => {
      gone = true;
      clearTimeout(first);
      window.removeEventListener(SAVED, heard);
      stop?.();
    };
  }, []);

  // Enter shows the first step. If it's pressed straight after typing, wait until the question has been read
  // and its working is on screen.
  const [startPending, setStartPending] = useState(false);
  useEffect(() => {
    if (!startPending || query !== debounced || (matched && !held && shown !== sceneKey)) return;
    setStartPending(false);
    if (matched && !held) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  }, [startPending, query, debounced, matched, held, shown, sceneKey]);

  return (
    // The page itself never scrolls (so swipes on the topic bar can't move it). The input and
    // topic bar stay pinned at the top; only the solution area below scrolls, inside its own box.
    <div className="backdrop absolute inset-0 overflow-hidden supports-[overflow:clip]:overflow-clip">
      <StarField />
      <PreviewBar started={!!input} />
      {season && <Drift look={season} quiet={!big} />}

      {/* The search bar floats over the top of the answer. When a long answer is scrolled, it slides up out
          of the way; scrolling back up brings it back. It never pushes the answer around: the answer sits
          below it to start with (padding), and where it scrolls under the bar it fades out. */}
      <motion.div
        ref={header}
        animate={{ y: hidden ? -headerHeight - 12 : 0, opacity: hidden ? 0 : 1 }}
        transition={SPRING}
        className={cx('safe-x absolute inset-x-0 top-0 z-10 sm:[--pad:1.5rem]', hidden && 'pointer-events-none')}
        aria-hidden={hidden || undefined}
      >
        {/* The pieces inside glide to their new places themselves: moving this as one would stretch everything in it */}
        <div
          className={big ? 'mx-auto max-w-2xl pt-[14dvh] sm:pt-[20dvh]' : 'mx-auto max-w-3xl pt-[calc(1rem+env(safe-area-inset-top))] sm:pt-[calc(1.25rem+env(safe-area-inset-top))]'}
        >
          {/* popLayout: it takes up no room while it fades away, so the answer underneath doesn't jump when it's gone */}
          <AnimatePresence mode="popLayout">
            {big && (
              <motion.h1
                initial={first ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
                className="mb-6 text-center text-2xl font-semibold tracking-tight [text-shadow:var(--title-glow)] sm:text-4xl"
              >
                <SeasonLogo id={showing?.doodle ? showing.id : undefined} onTap={tapLogo} />
                {'What do you want to know?'.split(' ').map((w) => <span key={w}><span data-in="word" className="inline-block">{w}</span> </span>)}
              </motion.h1>
            )}
          </AnimatePresence>
          <div data-in="bar" className="relative z-20">
          <CommandBar
            value={input}
            onChange={setInput}
            onSubmit={() => {
              if (asked && asked === query) remember(asked, byControl.current);
              settle();
              setStartPending(true);
              if (matched) burst(innerWidth / 2, 48);
            }}
            badge={matched ? result.badge : undefined}
            // With something to suggest, plain words get suggestions rather than being told off about missing signs
            error={result.kind === 'error' && !stuck && query === debounced && !(suggestions.length && /^[\p{L}\s']+$/u.test(input)) ? result.message : undefined}
            suggestions={suggestions}
            // Until it's been done once, the box says it can be held
            placeholders={past.length && !heldBefore ? hinted : placeholders}
            onHold={() => {
              setLooking(true);
              setHeldBefore(true);
            }}
            holding={looking}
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
          <HistorySheet open={looking} onClose={() => setLooking(false)} onPick={(q) => (setInput(q), setLooking(false))} />
          </div>
          <AnimatePresence>
            {(stuck || (matched && !held && result.module.id === 'lookup')) && <YourStuff key="yours" q={paused} onPick={setInput} />}
            {without && !stuck && <TurnedOff topic={without} />}
            {reading && matched && !held && (
              <motion.div key="reading" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                <p role="status" className="flex flex-wrap items-center gap-x-2 px-4 pt-2 text-sm text-muted">
                  <span className="min-w-0 break-words">{reading.followUp ? 'Following on:' : 'Showing'} <span className="font-medium text-fg">{reading.question}</span></span>
                  <button type="button" onClick={() => setExactly(input)} className="py-1 underline underline-offset-2 hover:text-fg">Use exactly what I typed</button>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Part of the layout animation too, so it glides when the title, an error or the symbols come and go */}
          <motion.div layout="position" transition={SPRING_SOFT} inert={looking} className={cx('transition-opacity duration-300', looking && 'opacity-20')}>
            <TopicBar groups={bar} all={groups} still={bar !== groups} activeId={matched ? result.module.id : undefined} hints={hints} onPick={setInput} />
          </motion.div>
        </div>
      </motion.div>

      <main
        ref={main}
        {...handlers}
        className="scroll-area absolute inset-0 overflow-y-auto overscroll-contain"
        // Where the answer starts fading out under the bar (0 once the bar has slid away)
        style={{ '--head': `${hidden ? 0 : headerHeight}px` } as React.CSSProperties}
      >
        <div className="safe-x mx-auto max-w-6xl pb-[calc(4rem+var(--below)+env(safe-area-inset-bottom))] sm:[--pad:1.5rem]">
        <AnimatePresence mode="wait">
          {result.kind === 'match' && (
            <motion.div
              data-in="tile"
              // Quick answers update in place; a worked solution starts afresh for each question
              key={sceneKey}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
              transition={SPRING_SOFT}
              // Here rather than around it, so an answer on its way out stays where it was
              style={{ paddingTop: headerHeight + 32 }}
              className={cx('transition-[filter] duration-200', held && 'opacity-60 dark:brightness-50')}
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
              {asked && shown === sceneKey && (
                <div className="focus-in mt-6 flex justify-center sm:hidden">
                  <Button size="sm" variant="ghost" aria-pressed={pinned} onClick={() => togglePin(asked)}><PinIcon size={14} filled={pinned} /> {pinned ? 'On your start page' : 'Pin to your start page'}</Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {stuck && (
            <motion.div key="stuck" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={SPRING_SOFT} style={{ paddingTop: headerHeight + 24 }} className="mx-auto max-w-2xl">
              {without ? (
                <TurnedOff topic={without} />
              ) : (
                <p role="status" className="mb-4 text-center text-sm text-muted">{result.message}</p>
              )}
              <Elsewhere q={input} />
            </motion.div>
          )}
        </AnimatePresence>
        {!input && <div style={{ paddingTop: headerHeight + 8 }}><Start onPick={setInput} /></div>}
        </div>
      </main>

      <AnimatePresence>
        {looking && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="absolute inset-0 z-[5] bg-bg/60 backdrop-blur-sm" />}
      </AnimatePresence>

      {/* In the corner on the start page, and anywhere there's room beside the search bar */}
      <div className={cx('absolute top-[max(0.75rem,env(safe-area-inset-top))] right-2 z-20', big ? 'flex' : 'hidden xl:flex')}>
        <RegionSwitch />
        <ThemeSwitch />
      </div>
      <AnimatePresence>
        {wink && (
          <motion.p key={wink} aria-live="polite" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { ...SPRING_SOFT, delay: 0.9 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }} className="pointer-events-none absolute inset-x-4 bottom-[calc(4rem+var(--below)+env(safe-area-inset-bottom))] z-20 mx-auto w-fit max-w-sm rounded-2xl border border-line bg-surface/95 px-4 py-2 text-center text-sm shadow-xl shadow-black/20 backdrop-blur">
            {wink}
          </motion.p>
        )}
      </AnimatePresence>
      <TimerDock hidden={matched && result.module.id === 'timer'} onOpen={setInput} />
    </div>
  );
}

/** Says when the Scene beside it is on screen: neither appears until it has downloaded. */
function OnShow({ tell }: { tell: (on: boolean) => void }) {
  useEffect(() => {
    tell(true);
    return () => tell(false);
  }, []);
  return null;
}

/** ↑ ↑ ↓ ↓ ← → ← → B A, anywhere. */
function useSecrets(go: (q: string) => void) {
  useEffect(() => {
    const code = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';
    let keys: string[] = [];
    const onKey = (e: KeyboardEvent) => {
      keys = [...keys, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-10);
      if (keys.join(' ') !== code) return;
      e.preventDefault();
      go('konami code');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go]);
}

const DOUBLE = 350; // ms between two taps that go together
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
  // Straight away when the title comes or goes, so an answer never starts in the wrong place
  useLayoutEffect(() => setHeaderHeight(header.current?.offsetHeight ?? 0), [active]);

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

/** What was asked belongs to something that's been switched off: say so, and offer it back. */
function TurnedOff({ topic }: { topic: TopicModule }) {
  return <p role="status" className="my-3 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">{topic.name} is turned off. <Button size="sm" onClick={() => setOn(topic.id as Feature, true)}>Turn it on</Button></p>;
}
