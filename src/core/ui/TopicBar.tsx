import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { TopicModule } from '../topic';
import { ChevronRightIcon, XIcon } from './icons';
import { cx } from './primitives';
import { useCurl } from './curl';
import { introducing } from './intro';
import { SPRING } from './motion';

type Open = null | 'all' | string;

export interface TopicGroup {
  name: string;
  topics: TopicModule[];
  /** Topics in it that are pages of their own, so they open when tapped rather than showing examples. */
  opens?: string[];
}
interface Props {
  groups: TopicGroup[];
  /** The same in their usual places, for the list of every example. */
  all: TopicGroup[];
  /** The ones used most are at the front, so it starts there and stays put rather than touring. */
  still?: boolean;
  activeId?: string;
  /** Other things to try, which take turns with how to see every example. Pressing one does it. */
  hints: { touch: string; mouse: string; go: () => void }[];
  onPick: (input: string) => void;
}

const SWIPE = 36;
/** Whether to jump rather than glide. */
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/**
 * The idle tour glides slowly and steadily through the topics at `speed` px/s, with no stops: it eases
 * into a gentle turn at each end (over about `turn` seconds) and heads back. Any interaction pauses it;
 * it picks up again after `idle` ms of leaving it alone.
 */
const TOUR = { delay: introducing ? 3600 : 1200, speed: 26, turn: 1.2, idle: 10000 };

/**
 * A scrollable strip of every topic under the input box, with the names of the groups above it. The two move
 * together: sliding the strip moves the highlight along the groups, and choosing a group slides the strip to it.
 * - Drag it, flick it, turn the mouse wheel or use the arrows at the ends to move along.
 * - Tap a topic: show that topic's examples.
 * - Swipe down on the strip, or hover it and press Enter: show every topic's examples.
 * - Swipe up (or tap ×) to close.
 */
export function TopicBar({ groups, all, still, activeId, hints, onPick }: Props) {
  const topics = groups.flatMap((g) => g.topics);
  // The group the strip has got to
  const [group, setGroup] = useState(groups[0].name);
  // Chosen on purpose: stays put until the strip is next moved by hand
  const chosen = useRef<string | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Groups come and go as features are switched, while some of what's below is only set up once
  const now = useRef(groups);
  now.current = groups;
  const groupOf = (id: string | undefined) => now.current.find((g) => g.topics.some((t) => t.id === id))?.name;
  const [open, setOpen] = useState<Open>(null);
  const hovered = useRef(false);
  const drag = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const tour = useRef<Record<'pause' | 'idle' | 'interact', () => void>>({ pause: () => {}, idle: () => {}, interact: () => void (chosen.current = null) });
  const openRef = useRef<Open>(null);
  openRef.current = open;

  // Slides the strip somewhere. The bar changes width as answers come and go, which stops the browser's own smooth
  // scrolling part way, so this works out where it's going afresh each frame.
  const gliding = useRef(0);
  const thrown = useRef(0);
  const wheeling = useRef(0);
  const stopWheel = () => {
    cancelAnimationFrame(wheeling.current);
    wheeling.current = 0;
  };
  const glideTo = (where: (el: HTMLElement) => number, behavior: ScrollBehavior = 'smooth') => {
    const el = strip.current;
    cancelAnimationFrame(gliding.current);
    cancelAnimationFrame(thrown.current);
    stopWheel();
    if (!el) return;
    const goal = () => Math.max(0, Math.min(el.scrollWidth - el.clientWidth, where(el)));
    if (calm() || behavior === 'auto') return void (el.scrollLeft = goal());
    const from = el.scrollLeft;
    const began = performance.now();
    const frame = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - began) / 550));
      el.scrollLeft = from + (goal() - from) * (1 - (1 - t) ** 4);
      if (t < 1) gliding.current = requestAnimationFrame(frame);
    };
    gliding.current = requestAnimationFrame(frame);
  };
  const centreOn = (id: string | undefined, behavior: ScrollBehavior) => {
    const el = strip.current;
    const chip = el?.querySelector<HTMLElement>(`[data-topic="${id}"]`);
    if (!el || !chip) {
      chosen.current = null;
      return glideTo(() => 0, behavior);
    }
    chosen.current = groupOf(id) ?? null;
    if (chosen.current) setGroup(chosen.current);
    glideTo(() => chip.offsetLeft - el.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2, behavior);
  };
  const fade = useRef<HTMLDivElement>(null);

  // The strip is a dial: its view bends smoothly round a drum (see curl.ts)
  useCurl(strip);

  // In a new order: work out again which group it's at
  useEffect(() => {
    strip.current?.dispatchEvent(new Event('scroll'));
  }, [groups]);

  // Fade an edge only while there are more topics hidden past it
  useEffect(() => {
    const el = strip.current;
    const wrap = fade.current;
    if (!el || !wrap) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      wrap.style.setProperty('--fade-l', el.scrollLeft > 2 ? 'var(--fade)' : '0px');
      wrap.style.setProperty('--fade-r', el.scrollLeft < max - 2 ? 'var(--fade)' : '0px');
      wrap.parentElement!.toggleAttribute('data-start', el.scrollLeft <= 2);
      wrap.parentElement!.toggleAttribute('data-end', el.scrollLeft >= max - 2);
      // Whatever is in the middle, except near the ends: there it looks further out, so the first and last groups get their turn
      const wide = wrap.clientWidth;
      const [before, after] = [el.scrollLeft / wide, (max - el.scrollLeft) / wide];
      const at = el.scrollLeft - el.offsetLeft + wide * (before < 0.5 ? before : after < 0.5 ? 1 - after : 0.5);
      let id: string | undefined;
      for (const chip of el.querySelectorAll<HTMLElement>('[data-topic]')) {
        if (id && chip.offsetLeft - el.offsetLeft > at) break;
        id = chip.dataset.topic;
      }
      const name = chosen.current ?? groupOf(id);
      if (name) setGroup(name);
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
    if (!el || still || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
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
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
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
      chosen.current = null;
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
      chosen.current = null;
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
      tour.current = { pause: () => {}, idle: () => {}, interact: () => void (chosen.current = null) };
    };
  }, [still]);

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
    const ease = () => {
      const d = target - el.scrollLeft;
      if (Math.abs(d) < 0.5) {
        el.scrollLeft = target;
        wheeling.current = 0;
        return;
      }
      const was = el.scrollLeft;
      el.scrollLeft += d * 0.22;
      // Up against the end, which can move when the bar changes width
      wheeling.current = el.scrollLeft === was ? 0 : requestAnimationFrame(ease);
    };
    const onWheel = (e: WheelEvent) => {
      // Sideways trackpad swipes already scroll the strip by themselves
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      e.preventDefault();
      const step = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? el.clientWidth : 1);
      if (!wheeling.current) target = el.scrollLeft;
      target = Math.max(0, Math.min(max, target + step));
      if (!wheeling.current) wheeling.current = requestAnimationFrame(ease);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      stopWheel();
    };
  }, []);

  // Slide the highlight to the group, and keep it in view where the names don't all fit
  useEffect(() => {
    const row = tabs.current;
    if (!row) return;
    const place = () => {
      const tab = row.querySelector<HTMLElement>('[aria-current]');
      if (!tab || !pill.current) return;
      pill.current.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.current.style.width = `${tab.offsetWidth}px`;
      row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
    };
    place();
    const ro = new ResizeObserver(place);
    for (const x of [row, ...row.children]) if (x !== pill.current) ro.observe(x);
    return () => ro.disconnect();
  }, [group]);
  /** With every example open, bring this group's to the top. */
  const showGroup = (name: string, behavior: ScrollBehavior) => {
    const box = panel.current;
    const section = [...(box?.querySelectorAll<HTMLElement>('[data-group]') ?? [])].find((x) => x.dataset.group === name);
    if (box && section) box.scrollTo({ top: section.offsetTop - 16, behavior: calm() ? 'auto' : behavior });
  };
  useEffect(() => {
    if (open === 'all') showGroup(group, 'auto');
  }, [open]);
  const chooseGroup = (name: string) => {
    tour.current.interact();
    if (open === 'all') showGroup(name, 'smooth');
    else setOpen(null);
    const el = strip.current;
    const chips = groups.find((g) => g.name === name)!.topics.map((t) => el?.querySelector<HTMLElement>(`[data-topic="${t.id}"]`));
    const [first, last] = [chips[0], chips.at(-1)];
    if (!el || !first || !last) return;
    chosen.current = name;
    setGroup(name);
    // In the middle if it all fits, otherwise from its first topic
    glideTo(() => {
      const seen = el.clientWidth + el.offsetLeft * 2;
      const wide = last.offsetLeft + last.offsetWidth - first.offsetLeft;
      return first.offsetLeft - (wide < seen * 0.8 ? (seen - wide) / 2 : seen * 0.12);
    });
  };
  const along = (way: 1 | -1) => {
    const el = strip.current;
    tour.current.interact();
    if (!el) return;
    const to = el.scrollLeft + way * (el.clientWidth + el.offsetLeft * 2) * 0.6;
    glideTo(() => to);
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

  // A mouse can take hold of the strip and throw it, like a finger can
  const justDragged = useRef(false);
  const stopMoving = () => {
    cancelAnimationFrame(gliding.current);
    cancelAnimationFrame(thrown.current);
  };
  useEffect(() => stopMoving, []);
  const grab = (e: React.PointerEvent) => {
    const el = strip.current;
    stopMoving();
    stopWheel();
    justDragged.current = false;
    if (!el || e.pointerType !== 'mouse' || e.button !== 0) return;
    startDrag(e.clientX, e.clientY);
    const [x0, y0, left] = [e.clientX, e.clientY, el.scrollLeft];
    let sliding = false;
    let [x, t, v] = [x0, e.timeStamp, 0];
    const move = (m: PointerEvent) => {
      if (!sliding && Math.abs(m.clientX - x0) > 5 && Math.abs(m.clientX - x0) > Math.abs(m.clientY - y0)) {
        sliding = justDragged.current = true;
        drag.current = null;
        document.documentElement.style.cursor = 'grabbing';
      }
      if (!sliding) return moveDrag(m.clientX, m.clientY);
      el.scrollLeft = left - (m.clientX - x0);
      const dt = Math.max(1, m.timeStamp - t);
      v = v * 0.6 + ((x - m.clientX) / dt) * 0.4;
      [x, t] = [m.clientX, m.timeStamp];
    };
    const drop = (u: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      drag.current = null;
      document.documentElement.style.cursor = '';
      // The click that ends a drag comes straight after this
      setTimeout(() => (justDragged.current = false));
      // Held still before letting go: leave it there
      if (!sliding || u.timeStamp - t > 60 || calm()) return;
      let [at, last] = [el.scrollLeft, performance.now()];
      const coast = (now: number) => {
        const dt = Math.min(40, now - last);
        last = now;
        at += v * dt;
        v *= Math.exp(-dt / 320);
        el.scrollLeft = at;
        if (Math.abs(v) > 0.02 && Math.abs(el.scrollLeft - at) < 2) thrown.current = requestAnimationFrame(coast);
      };
      thrown.current = requestAnimationFrame(coast);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  };

  const pick = (input: string) => {
    onPick(input);
    setOpen(null);
  };
  const shown = open === 'all' ? all : [{ name: '', topics: topics.filter((t) => t.id === open) }];

  return (
    <div className="mt-4">
      <div ref={tabs} role="group" aria-label="Kinds of topic" className="group-tabs relative z-10 mx-auto mb-2 flex w-fit max-w-full overflow-x-auto overscroll-x-contain">
        <span ref={pill} data-in="tab" aria-hidden className="absolute inset-y-0 left-0 rounded-full bg-accent-soft transition-[transform,width] duration-300 ease-out" />
        {groups.map(({ name }) => (
          <button
            key={name}
            data-in="tab"
            type="button"
            aria-current={group === name || undefined}
            onClick={() => chooseGroup(name)}
            className={cx('relative shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap pointer-coarse:py-2', group === name ? 'text-accent' : 'text-muted hover:text-fg')}
          >
            {name}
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
        onPointerDown={grab}
        onWheelCapture={stopMoving}
        onTouchStartCapture={stopMoving}
        onClickCapture={(e) => {
          if (!justDragged.current) return;
          e.preventDefault();
          e.stopPropagation();
        }}
        onTouchStart={(e) => startDrag(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => moveDrag(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={() => (drag.current = null)}
        // Let the browser scroll sideways, but hand vertical swipes to us
        style={{ touchAction: 'pan-x' }}
        className="group/bar relative select-none"
      >
        {/* Exactly as wide as the search bar. The fade lives on this still wrapper rather than the scroller itself
            (Safari can drop masks on scrolling boxes). The scroller is padded so the glow has room (a scroller clips
            shadows), with the chips lining up with the text inside the search bar. */}
        <div ref={fade} data-in="chips" className="topic-fade -my-5">
          <div ref={strip} className="topic-strip flex gap-2 overflow-x-auto px-4 py-5">
          {topics.map((t, n) => {
            const isOpen = open === t.id;
            const isActive = activeId === t.id;
            return (
              <button
                key={t.id}
                data-topic={t.id}
                type="button"
                onClick={() => {
                  if (groups.some((g) => g.opens?.includes(t.id))) return pick(t.examples[0].input);
                  setOpen(isOpen ? null : t.id);
                  if (!isOpen) centreOn(t.id, 'smooth');
                }}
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
                  // In from where the strip curls away, so what's used most is the easiest to see
                  n === 0 && still && 'ml-9',
                  // A wider gap where the next group starts
                  n > 0 && groups.some((g) => g.topics[0] === t) && 'ml-5',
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
        {([-1, 1] as const).map((way) => (
          <button
            key={way}
            data-in
            type="button"
            tabIndex={-1}
            aria-label={way < 0 ? 'Earlier topics' : 'More topics'}
            onClick={() => along(way)}
            className={cx('absolute top-0 z-10 hidden size-[34px] items-center justify-center rounded-full border border-line bg-surface text-muted hover:text-fg pointer-fine:flex', way < 0 ? 'left-0 rotate-180 group-data-start/bar:invisible lg:-left-11' : 'right-0 group-data-end/bar:invisible lg:-right-11')}
          >
            <ChevronRightIcon size={16} />
          </button>
        ))}
        <Hint all={open === 'all'} hints={hints} toggle={() => setOpen((o) => (o === 'all' ? null : 'all'))} />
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
              ref={panel}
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
              {shown.map((g, n) => (
              <div key={g.name} data-group={g.name} className={cx(n > 0 && 'mt-7')}>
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

const TURN = 4500; // ms
/** The line under the strip: how to see every example, taking turns with whatever else there is to try. */
function Hint({ all, hints, toggle }: { all: boolean; hints: Props['hints']; toggle: () => void }) {
  const [at, setAt] = useState(0);
  const many = hints.length + 1;
  useEffect(() => {
    setAt(0);
    if (all || many < 2) return;
    const t = setInterval(() => !document.hidden && setAt((n) => (n + 1) % many), TURN);
    return () => clearInterval(t);
  }, [all, many]);
  const hint = at ? hints[at - 1] : null;
  return (
    <button data-in type="button" onClick={hint ? hint.go : toggle} className="relative z-10 mx-auto mt-1 block max-w-full overflow-hidden rounded-full px-3 py-1 text-[11px] text-muted transition-colors hover:text-fg">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={all ? 'all' : at} initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -9 }} transition={{ duration: 0.22 }} className="flex items-center justify-center gap-1.5 whitespace-nowrap">
          {!hint && <motion.span animate={{ rotate: all ? -90 : 90 }} className="inline-flex"><ChevronRightIcon size={12} /></motion.span>}
          {/* Swiping is for fingers; with a mouse, this is just a button */}
          <span className="pointer-coarse:hidden">{hint ? hint.mouse : all ? 'Hide the examples' : 'See every example'}</span>
          <span className="hidden pointer-coarse:inline">{hint ? hint.touch : all ? 'Swipe up to close' : 'Swipe down for every example'}</span>
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
