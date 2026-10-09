import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { TopicModule } from '../topic';
import { ChevronRightIcon, XIcon } from './icons';
import { cx } from './primitives';

type Open = null | 'all' | string;

interface Props {
  topics: TopicModule[];
  activeId?: string;
  onPick: (input: string) => void;
}

const SWIPE = 36;

/**
 * A scrollable strip of topics under the input box.
 * - Tap a topic: show that topic's examples.
 * - Swipe down on the strip, or hover it and press Enter: show every topic's examples.
 * - Swipe up (or tap ×) to close.
 */
export function TopicBar({ topics, activeId, onPick }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const hovered = useRef(false);
  const drag = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  // Slide the selected topic into view (set scrollLeft directly: scrollIntoView could also move the locked page)
  useEffect(() => {
    const el = strip.current;
    const chip = el?.querySelector<HTMLElement>(`[data-topic="${activeId}"]`);
    if (!el || !chip) return;
    const target = chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [activeId]);

  // Enter while hovering the strip opens (or closes) the full list, even if the input box has focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !hovered.current) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen((o) => (o === 'all' ? null : 'all'));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const startDrag = (x: number, y: number) => (drag.current = { x, y, done: false });
  const moveDrag = (x: number, y: number) => {
    const d = drag.current;
    if (!d || d.done) return;
    const dx = x - d.x;
    const dy = y - d.y;
    if (Math.abs(dy) > SWIPE && Math.abs(dy) > Math.abs(dx) * 1.2) {
      d.done = true;
      setOpen(dy > 0 ? 'all' : null);
    }
  };

  const pick = (input: string) => {
    onPick(input);
    setOpen(null);
  };
  const shown = open === 'all' ? topics : topics.filter((t) => t.id === open);

  return (
    <div className="mt-5">
      <div
        onMouseEnter={() => (hovered.current = true)}
        onMouseLeave={() => (hovered.current = false)}
        // Mouse drags use pointer events; fingers use touch events, because the browser
        // cancels pointer tracking on touch screens as soon as it sees a sideways scroller
        onPointerDown={(e) => e.pointerType === 'mouse' && startDrag(e.clientX, e.clientY)}
        onPointerMove={(e) => e.pointerType === 'mouse' && moveDrag(e.clientX, e.clientY)}
        onPointerUp={() => (drag.current = null)}
        onTouchStart={(e) => startDrag(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => moveDrag(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={() => (drag.current = null)}
        // Let the browser scroll sideways, but hand vertical swipes to us
        style={{ touchAction: 'pan-x' }}
        className="group relative select-none"
        title="Tap a topic, or swipe down (or hover and press Enter) for every example"
      >
        {/* A scroller clips anything outside it, shadows included, so pad it to give the glow room (negative margins keep the layout) */}
        <div ref={strip} className="topic-strip relative -mx-4 -my-5 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-5">
          {topics.map((t) => {
            const isOpen = open === t.id;
            const isActive = activeId === t.id;
            return (
              <button
                key={t.id}
                data-topic={t.id}
                type="button"
                onClick={() => setOpen(isOpen ? null : t.id)}
                aria-expanded={isOpen}
                className={cx(
                  'relative shrink-0 snap-start rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition',
                  isOpen ? 'border-accent bg-accent text-accent-fg shadow-sm' : isActive ? 'border-accent/50 bg-accent-soft text-accent' : 'border-line bg-surface/70 text-muted backdrop-blur hover:border-accent/40 hover:text-fg',
                  // In dark mode the selected topic glows softly purple
                  (isOpen || isActive) && 'dark:shadow-[0_0_12px_1px_color-mix(in_oklab,var(--accent)_55%,transparent),0_0_22px_3px_color-mix(in_oklab,var(--accent)_22%,transparent)]',
                )}
              >
                {t.name}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => (o === 'all' ? null : 'all'))}
          aria-label={open === 'all' ? 'Hide all examples' : 'Show every example'}
          className="mx-auto mt-1 flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] text-muted transition hover:text-fg"
        >
          <motion.span animate={{ rotate: open === 'all' ? -90 : 90 }} className="inline-flex">
            <ChevronRightIcon size={12} />
          </motion.span>
          {open === 'all' ? 'Swipe up to close' : 'Swipe down for every example'}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            className="overflow-hidden"
          >
            <div className="relative mt-2 max-h-[45dvh] overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface/85 p-4 shadow-xl shadow-black/[0.04] backdrop-blur sm:p-5">
              <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="absolute top-3 right-3 rounded-xl p-1.5 text-muted hover:bg-surface-2 hover:text-fg">
                <XIcon size={16} />
              </button>
              <div className={cx('grid grid-cols-1 gap-x-8 gap-y-5', open === 'all' && 'sm:grid-cols-2')}>
                {shown.map((t, i) => (
                  <motion.section key={t.id} className="min-w-0" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: open === 'all' ? i * 0.035 : 0 }}>
                    <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">{t.name}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {t.examples.map((ex) => (
                        <button
                          key={ex.input}
                          type="button"
                          onClick={() => pick(ex.input)}
                          className="max-w-full min-w-0 truncate rounded-xl border border-line bg-surface px-3 py-1.5 text-left font-mono text-[13px] text-fg transition hover:border-accent/60 hover:bg-accent-soft"
                        >
                          {ex.label ?? ex.input}
                        </button>
                      ))}
                    </div>
                  </motion.section>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
