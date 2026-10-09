import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { Tex } from '../ui/Tex';
import { cx } from '../ui/primitives';
import type { Line, TokenTone } from './types';

// Terms sliding across the equals sign overshoot slightly and settle, like they have a bit of weight
const spring = { type: 'spring', stiffness: 300, damping: 20, mass: 0.9 } as const;

const toneClass: Record<TokenTone, string> = {
  new: 'text-accent bg-accent-soft',
  merge: 'text-accent bg-accent-soft ring-1 ring-accent/30',
  cancel: 'text-bad bg-bad-soft',
  flip: 'text-warn bg-warn-soft ring-2 ring-warn/40',
  focus: 'bg-accent-soft',
};

/**
 * "+ 2" rendered on its own would get unary spacing ("+2"), so draw the sign
 * separately with the gap a binary operator would have.
 */
function TokenTex({ tex }: { tex: string }) {
  const m = /^([+-]) (.+)$/s.exec(tex);
  if (!m) return <Tex math={tex} />;
  return (
    <span className="inline-flex items-baseline">
      <Tex math={m[1] === '-' ? '−' : '+'} className="mr-[0.22em]" />
      <Tex math={m[2]} />
    </span>
  );
}

/** Pick a size so long lines still fit. */
function sizeFor(line: Line): string {
  const len = line.reduce((n, t) => n + t.tex.replace(/\\[a-z]+|[{}]/gi, '').length, 0);
  if (len > 70) return 'text-lg sm:text-xl';
  if (len > 42) return 'text-xl sm:text-2xl';
  if (len > 24) return 'text-2xl sm:text-3xl';
  return 'text-3xl sm:text-[2.6rem]';
}

/**
 * Renders a line of working as separate tokens. Tokens are keyed by id, so
 * when the next frame moves "−5" to the other side or merges "10" and "+5"
 * into "15", motion animates each piece to its new place.
 */
export function MathLine({ line, layoutId = 'line' }: { line: Line; layoutId?: string }) {
  return (
    <LayoutGroup id={layoutId}>
      <div className={cx('flex max-w-full flex-wrap items-center justify-center gap-x-[0.32em] gap-y-3 leading-none', sizeFor(line))}>
        <AnimatePresence mode="popLayout" initial={false}>
          {line.map((t) => (
            <motion.span
              key={t.id}
              layout="position"
              initial={{ opacity: 0, scale: 0.4, y: -18 }}
              animate={{
                opacity: 1,
                scale: t.tone === 'cancel' ? 0.92 : 1,
                y: 0,
                rotateX: t.tone === 'flip' ? [0, 360] : 0,
              }}
              exit={{ opacity: 0, scale: 0.3, y: 16, transition: { duration: 0.25 } }}
              transition={spring}
              // A single piece too wide for a phone (a long question line) scrolls sideways instead of spilling off the screen
              className={cx(
                'relative inline-flex max-w-full items-center overflow-x-auto overflow-y-hidden rounded-xl px-[0.12em] py-[0.08em] [scrollbar-width:none] transition-colors duration-300',
                t.tone && toneClass[t.tone],
              )}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={t.tex}
                  initial={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: 10, filter: 'blur(4px)', transition: { duration: 0.18 } }}
                  transition={{ duration: 0.32 }}
                  className="inline-block"
                >
                  <TokenTex tex={t.tex} />
                </motion.span>
              </AnimatePresence>
              {t.tone === 'cancel' && (
                <motion.span
                  className="pointer-events-none absolute top-1/2 right-0 left-0 h-[3px] origin-left rounded-full bg-bad"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.35, delay: 0.1 }}
                />
              )}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
