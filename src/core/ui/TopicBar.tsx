import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { TopicModule } from '../topic';
import { ChevronRightIcon, XIcon } from './icons';
import { cx } from './primitives';
import { useCurl } from './curl';
import { SPRING } from './motion';

type Open = null | 'all' | string;

export interface TopicGroup {
  name: string;
  topics: TopicModule[];
}
interface Props {
  groups: TopicGroup[];
  activeId?: string;
  onPick: (input: string) => void;
}

const SWIPE = 36;
/**
 * The idle tour glides slowly and steadily through the topics at `speed` px/s, with no stops: it eases
 * into a gentle turn at each end (over about `turn` seconds) and heads back. Any interaction pauses it;
 * it picks up again after `idle` ms of leaving it alone.
 */
const TOUR = { delay: 1200, speed: 26, turn: 1.2, idle: 10000 };

/**
 * A scrollable strip of topics under the input box.
 * - Tap a topic: show that topic's examples.
 * - Swipe down on the strip, or hover it and press Enter: show every topic's examples.
 * - Swipe up (or tap ×) to close.
 */
export function TopicBar({ groups, activeId, onPick }: Props) {
  // Which group is showing, or everything
  const [group, setGroup] = useState<string | null>(null);
  const shownGroups = group === null ? groups : groups.filter((g) => g.name === group);
  const topics = shownGroups.flatMap((g) => g.topics);
  const [open, setOpen] = useState<Open>(null);
  const hovered = useRef(false);
  const drag = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const tour = useRef({ pause: () => {}, idle: () => {}, interact: () => {} });
  const openRef = useRef<Open>(null);
  openRef.current = open;

  const centreOn = (id: string | undefined, behavior: ScrollBehavior) => {
    const el = strip.current;
    const chip = el?.querySelector<HTMLElement>(`[data-topic="${id}"]`);
    if (!el || !chip) return el?.scrollTo({ left: 0, behavior });
    el.scrollTo({ left: Math.max(0, chip.offsetLeft - el.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2), behavior });
  };
  const fade = useRef<HTMLDivElement>(null);

  // The strip is a dial: its view bends smoothly round a drum (see curl.ts)
  useCurl(strip, group ?? '');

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

  // When the site opens, the strip slowly steps back and forth through every topic, on a loop.
  // Touching, clicking, scrolling, hovering or typing pauses it; after a while left alone it carries on.
  useEffect(() => {
    const el = strip.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let timer = 0;
    let resume = 0;
    let touring = false;
    // A steady glide: speed up to full speed, keep it, and slow down smoothly just in time to turn
    // round at each end. Kept as a float so slow speeds don't get lost to whole-pixel rounding.
    let dir = 1;
    let v = 0;
    let x = 0;
    let last = 0;
    const accel = TOUR.speed / TOUR.turn;
    const glide = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const max = el.scrollWidth - el.clientWidth;
      // Something else moved the strip (a resize, say): carry on from there
      if (Math.abs(el.scrollLeft - x) > 2) x = el.scrollLeft;
      const ahead = dir > 0 ? max - x : x;
      // Distance needed to stop from this speed: start slowing once we're that close to the end
      const stopping = (v * v) / (2 * accel);
      const want = ahead <= stopping + 0.5 ? 0 : TOUR.speed;
      v = want > v ? Math.min(want, v + accel * dt) : Math.max(want, v - accel * dt);
      if (v === 0 && want === 0) dir = -dir; // stopped at the end: turn round
      x = Math.max(0, Math.min(max, x + dir * v * dt));
      el.scrollLeft = x;
      raf = requestAnimationFrame(glide);
    };
    const nextLeg = () => {
      if (el.scrollWidth - el.clientWidth < 4) return;
      x = el.scrollLeft;
      v = 0;
      last = performance.now();
      raf = requestAnimationFrame(glide);
    };
    const start = () => {
      if (touring || hovered.current || openRef.current) return;
      touring = true;
      nextLeg();
    };
    const pause = () => {
      touring = false;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      clearTimeout(resume);
    };
    const idle = () => {
      clearTimeout(resume);
      resume = window.setTimeout(start, TOUR.idle);
    };
    const interact = () => {
      pause();
      idle();
    };
    tour.current = { pause, idle, interact };
    timer = window.setTimeout(start, TOUR.delay);
    const opts = { passive: true } as const;
    for (const ev of ['wheel', 'touchstart', 'pointerdown'] as const) el.addEventListener(ev, interact, opts);
    return () => {
      pause();
      for (const ev of ['wheel', 'touchstart', 'pointerdown'] as const) el.removeEventListener(ev, interact);
    };
  }, []);

  // While an examples list is open the strip stays put; closing it starts the idle countdown again
  const firstOpen = useRef(true);
  useEffect(() => {
    if (firstOpen.current) {
      firstOpen.current = false;
      return;
    }
    if (open) tour.current.pause();
    else tour.current.idle();
  }, [open]);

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

  // A question from another group brings that group up, so its topic is there to see
  useEffect(() => {
    const own = groups.find((g) => g.topics.some((t) => t.id === activeId));
    if (own) setGroup((g) => (g === null || g === own.name ? g : own.name));
  }, [activeId]);
  const chooseGroup = (name: string | null) => {
    setGroup(name);
    if (open !== 'all') setOpen(null);
    tour.current.interact();
    strip.current?.scrollTo({ left: 0 });
  };

  // Slide the selected topic into view (set scrollLeft directly: scrollIntoView could also move the locked page)
  const firstActive = useRef(true);
  useEffect(() => {
    // On load the tour gets the strip to itself (with reduced motion there is no tour, so jump
    // straight to the topic). After that, a topic chosen by typing pauses the tour.
    if (firstActive.current) {
      firstActive.current = false;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) centreOn(activeId, 'auto');
      return;
    }
    tour.current.interact();
    centreOn(activeId, 'smooth');
  }, [activeId]);

  // Enter while hovering the strip opens (or closes) the full list, even if the input box has focus.
  // Esc closes the examples (before it does anything else).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openRef.current) {
        e.preventDefault();
        e.stopPropagation();
        // Hand focus back to the topic it came from, if it was in the examples
        if (document.activeElement?.closest('[data-examples]')) strip.current?.querySelector<HTMLElement>(`[data-topic="${openRef.current}"]`)?.focus({ preventScroll: true });
        setOpen(null);
        return;
      }
      if (e.key !== 'Enter' || !hovered.current || (e.target instanceof Element && e.target.closest('[data-topic], [data-example]'))) return;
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
  const shown = open === 'all' ? shownGroups : [{ name: '', topics: topics.filter((t) => t.id === open) }];

  return (
    <div className="mt-4">
      <div role="group" aria-label="Kinds of topic" className="group-tabs relative z-10 mb-2 flex gap-0.5 overflow-x-auto overscroll-x-contain px-1 sm:flex-wrap sm:justify-center">
        {[null, ...groups.map((g) => g.name)].map((name) => (
          <button
            key={name ?? 'all'}
            type="button"
            aria-pressed={group === name}
            onClick={(e) => {
              chooseGroup(name);
              const [tab, row] = [e.currentTarget, e.currentTarget.parentElement!];
              row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
            }}
            className={cx('shrink-0 rounded-full px-2.5 py-1 text-xs whitespace-nowrap', group === name ? 'bg-accent-soft font-semibold text-accent' : 'text-muted hover:text-fg')}
          >
            {name ?? 'Everything'}
          </button>
        ))}
      </div>
      <div
        onMouseEnter={() => {
          hovered.current = true;
          tour.current.pause();
        }}
        onMouseLeave={() => {
          hovered.current = false;
          if (!openRef.current) tour.current.idle();
        }}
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
                onKeyDown={(e) => {
                  const chips = [...(strip.current?.querySelectorAll<HTMLElement>('[data-topic]') ?? [])];
                  const i = chips.indexOf(e.currentTarget);
                  const go = e.key === 'ArrowRight' ? chips[i + 1] : e.key === 'ArrowLeft' ? chips[i - 1] : e.key === 'Home' ? chips[0] : e.key === 'End' ? chips.at(-1) : undefined;
                  if (go) {
                    e.preventDefault();
                    go.focus({ preventScroll: true });
                  } else if (e.key === 'ArrowDown') {
                    // Open this topic's examples and step into them
                    e.preventDefault();
                    setOpen(t.id);
                    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-examples] [data-example]')?.focus());
                  } else if (e.key === 'ArrowUp' && open) {
                    e.preventDefault();
                    setOpen(null);
                  }
                }}
                // The real chips are hidden under the drawing, so show keyboard focus as a highlight on the dial
                onFocus={(e) => {
                  if (!e.currentTarget.matches(':focus-visible')) return;
                  e.currentTarget.setAttribute('data-hover', '');
                  tour.current.pause();
                  centreOn(t.id, 'smooth');
                }}
                onBlur={(e) => {
                  e.currentTarget.removeAttribute('data-hover');
                  if (!openRef.current && !hovered.current) tour.current.idle();
                }}
                aria-expanded={isOpen}
                className={cx(
                  'relative shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition data-[hover]:scale-105',
                  isOpen ? 'border-accent bg-accent text-accent-fg shadow-sm' : isActive ? 'border-accent/50 bg-accent-soft text-accent' : 'border-line bg-surface text-muted data-[hover]:border-accent/40 data-[hover]:text-fg data-[hover]:shadow-[0_0_10px_1px_color-mix(in_oklab,var(--accent)_40%,transparent)] focus-visible:border-accent focus-visible:text-fg',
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
          className="relative z-10 mx-auto mt-1 flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] text-muted transition hover:text-fg"
        >
          <motion.span animate={{ rotate: open === 'all' ? -90 : 90 }} className="inline-flex">
            <ChevronRightIcon size={12} />
          </motion.span>
          {/* Swiping is for fingers; with a mouse, this is just a button */}
          <span className="pointer-coarse:hidden">{open === 'all' ? 'Hide the examples' : 'See every example'}</span>
          <span className="hidden pointer-coarse:inline">{open === 'all' ? 'Swipe up to close' : 'Swipe down for every example'}</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
            <div
              data-examples
              // Arrows move between the examples
              onKeyDown={(e) => {
                const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-example]')];
                const i = all.indexOf(e.target as HTMLElement);
                if (i < 0) return;
                const go = { ArrowRight: all[i + 1], ArrowDown: all[i + 1], ArrowLeft: all[i - 1], ArrowUp: all[i - 1] }[e.key];
                if (!go && e.key === 'ArrowUp') {
                  // Off the top: back to the topic
                  e.preventDefault();
                  strip.current?.querySelector<HTMLElement>(`[data-topic="${open}"]`)?.focus({ preventScroll: true });
                  return;
                }
                if (!go) return;
                e.preventDefault();
                go.focus();
              }}
              className="relative mt-2 max-h-[45dvh] overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface/85 p-4 shadow-xl shadow-black/[0.04] backdrop-blur sm:p-5">
              <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="absolute top-3 right-3 rounded-xl p-1.5 text-muted hover:bg-surface-2 hover:text-fg">
                <XIcon size={16} />
              </button>
              {shown.map((g) => (
              <div key={g.name} className="not-first:mt-7">
              {open === 'all' && <h2 className="mb-3 pr-8 font-semibold">{g.name}</h2>}
              <div className={cx('grid grid-cols-1 gap-x-8 gap-y-5', open === 'all' && 'sm:grid-cols-2')}>
                {g.topics.map((t, i) => (
                  <motion.section key={t.id} className="min-w-0" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: open === 'all' ? Math.min(i, 8) * 0.035 : 0 }}>
                    <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted uppercase">{t.name}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {t.examples.map((ex) => (
                        <button
                          key={ex.input}
                          type="button"
                          data-example
                          onClick={() => pick(ex.input)}
                          className="max-w-full min-w-0 rounded-xl border border-line bg-surface px-3 py-1.5 text-left font-mono text-[13px] break-words text-fg transition hover:border-accent/60 hover:bg-accent-soft"
                        >
                          {ex.label ?? ex.input}
                        </button>
                      ))}
                    </div>
                  </motion.section>
                ))}
              </div>
              </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
