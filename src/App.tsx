import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { route } from './core/router';
import { CommandBar } from './core/ui/CommandBar';
import { useDebounced, useStoredState, useTheme } from './core/ui/hooks';
import { MoonIcon, SunIcon } from './core/ui/icons';
import { StarField } from './core/ui/StarField';
import { TopicBar } from './core/ui/TopicBar';
import { showcase, topics } from './topics';

const PLACEHOLDERS = topics.flatMap((t) => t.examples.slice(0, 2).map((e) => e.input)).filter((p) => p.length < 32);
/** The whole app: one box, and whatever it recognises plays out underneath. */
export default function App() {
  const [input, setInput] = useStoredState('input', '');
  const debounced = useDebounced(input, 300);
  const result = useMemo(() => route(debounced, topics), [debounced]);
  const [dark, toggleTheme] = useTheme();
  const matched = result.kind === 'match';
  const big = !matched;

  return (
    // The page itself never scrolls (so swipes on the topic bar can't move it). The input and
    // topic bar stay pinned at the top; only the solution area below scrolls, inside its own box.
    <div className="backdrop flex h-dvh flex-col overflow-hidden">
      <StarField />
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-fg sm:top-4 sm:right-5"
      >
        <motion.span key={dark ? 'd' : 'l'} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
          {dark ? <SunIcon /> : <MoonIcon />}
        </motion.span>
      </button>

      <div className="relative shrink-0 px-4 sm:px-6">
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 200, damping: 28 }}
          className={big ? 'mx-auto max-w-2xl pt-[14dvh] sm:pt-[20dvh]' : 'mx-auto max-w-3xl pt-14 sm:pt-5'}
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
      </div>

      <main className="scroll-area relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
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
