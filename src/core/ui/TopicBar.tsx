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
/** The idle tour: each sweep from one end to the other takes `seconds`, easing in and out, with a short rest at the ends. */
const TOUR = { delay: 1000, seconds: 14, rest: 1200 };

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
  const touring = useRef(false);
  const stopTour = useRef<() => void>(() => {});

  const centreOn = (id: string | undefined, behavior: ScrollBehavior) => {
    const el = strip.current;
    const chip = el?.querySelector<HTMLElement>(`[data-topic="${id}"]`);
    if (!el || !chip) return el?.scrollTo({ left: 0, behavior });
    el.scrollTo({ left: Math.max(0, chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2), behavior });
  };
  const fade = useRef<HTMLDivElement>(null);

  // Fade an edge only while there are more topics hidden past it
  useEffect(() => {
    const el = strip.current;
    const wrap = fade.current;
    if (!el || !wrap) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      wrap.style.setProperty('--fade-l', el.scrollLeft > 2 ? 'var(--fade)' : '0px');
      wrap.style.setProperty('--fade-r', el.scrollLeft < max - 2 ? 'var(--fade)' : '0px');
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  // When the site opens, the strip slowly sweeps back and forth across every topic, on a loop.
  // Any touch, click, wheel or drag on it, or picking a topic by typing, stops it for good.
  useEffect(() => {
    const el = strip.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let timer = 0;
    let started = 0;
    let forwards = true;
    const end = () => {
      touring.current = false;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
    stopTour.current = end;
    const sweep = (now: number) => {
      const max = el.scrollWidth - el.clientWidth;
      const p = Math.min(1, (now - started) / (TOUR.seconds * 1000));
      const eased = (1 - Math.cos(Math.PI * p)) / 2;
      el.scrollLeft = max * (forwards ? eased : 1 - eased);
      if (p < 1) {
        raf = requestAnimationFrame(sweep);
        return;
      }
      forwards = !forwards;
      timer = window.setTimeout(begin, TOUR.rest);
    };
    const begin = () => {
      if (el.scrollWidth - el.clientWidth < 4) return end();
      touring.current = true;
      started = performance.now();
      raf = requestAnimationFrame(sweep);
    };
    timer = window.setTimeout(begin, TOUR.delay);
    const stop = () => touring.current && end();
    const opts = { passive: true } as const;
    for (const ev of ['wheel', 'touchstart', 'pointerdown'] as const) el.addEventListener(ev, stop, opts);
    return () => {
      end();
      for (const ev of ['wheel', 'touchstart', 'pointerdown'] as const) el.removeEventListener(ev, stop);
    };
  }, []);

  // A mouse wheel over the strip scrolls it sideways. Each notch adds to a target that the strip
  // eases towards, so it feels smooth with a clicky wheel and still follows a trackpad closely.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    let target = el.scrollLeft;
    let raf = 0;
    const ease = () => {
      const d = target - el.scrollLeft;
      if (Math.abs(d) < 0.5) {
        el.scrollLeft = target;
        raf = 0;
        return;
      }
      el.scrollLeft += d * 0.22;
      raf = requestAnimationFrame(ease);
    };
    const onWheel = (e: WheelEvent) => {
      // Sideways trackpad swipes already scroll the strip by themselves
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      e.preventDefault();
      const step = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? el.clientWidth : 1);
      if (!raf) target = el.scrollLeft;
      target = Math.max(0, Math.min(max, target + step));
      if (!raf) raf = requestAnimationFrame(ease);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Slide the selected topic into view (set scrollLeft directly: scrollIntoView could also move the locked page)
  const firstActive = useRef(true);
  useEffect(() => {
    // On load the tour gets the strip to itself (with reduced motion there is no tour, so jump
    // straight to the topic). After that, a topic chosen by typing stops the tour.
    if (firstActive.current) {
      firstActive.current = false;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) centreOn(activeId, 'auto');
      return;
    }
    stopTour.current();
    centreOn(activeId, 'smooth');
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
        {/* Exactly as wide as the search bar. The fade lives on this still wrapper rather than the scroller itself
            (Safari can drop masks on scrolling boxes). The scroller is padded so the glow has room (a scroller clips
            shadows), with the chips lining up with the text inside the search bar. */}
        <div ref={fade} className="topic-fade -my-5">
          <div ref={strip} className="topic-strip flex gap-2 overflow-x-auto px-4 py-5">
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
                  'relative shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition',
                  isOpen ? 'border-accent bg-accent text-accent-fg shadow-sm' : isActive ? 'border-accent/50 bg-accent-soft text-accent' : 'border-line bg-surface text-muted hover:border-accent/40 hover:text-fg',
                  // In dark mode the selected topic glows softly purple
                  (isOpen || isActive) && 'dark:shadow-[0_0_12px_1px_color-mix(in_oklab,var(--accent)_55%,transparent),0_0_22px_3px_color-mix(in_oklab,var(--accent)_22%,transparent)]',
                )}
              >
                {t.name}
              </button>
            );
          })}
          </div>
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
