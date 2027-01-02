import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { SymbolsIcon, XIcon } from './icons';
import { cx } from './primitives';
import { HOLD as HOLD_FOR, useHold } from './useHold';
import { SPRING, SPRING_SNAPPY } from './motion';

/** The symbols drawer slides open, then its keys pop in one after another; closing folds them away in reverse. */
const DRAWER = {
  open: { height: 'auto', opacity: 1, transition: { height: SPRING, opacity: { duration: 0.15 }, staggerChildren: 0.022, delayChildren: 0.05 } },
  closed: { height: 0, opacity: 0, transition: { height: { duration: 0.22, ease: 'easeInOut' }, opacity: { duration: 0.2, delay: 0.05 }, staggerChildren: 0.012, staggerDirection: -1 } },
} as const;
const KEY = {
  open: { opacity: 1, y: 0, scale: 1, transition: SPRING_SNAPPY },
  closed: { opacity: 0, y: -10, scale: 0.6, transition: { duration: 0.12 } },
} as const;

const POWER = 'xⁿ';
// 15 keys: one row of 15 on wider screens, two rows of 8 on phones (see the drawer's grid). Keep the grid in step if keys change.
const KEYS = ['<', '>', '≤', '≥', '=', '(', ')', '²', '³', POWER, '√', '/', 'x', 'y', ','];
/** What a key shows, when it differs from what it types: ² types just the power, after the letter you already typed. */
const LABELS: Record<string, string> = { '²': 'x²', '³': 'x³' };
const SUPERSCRIPT: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  badge?: string;
  error?: string;
  /** Ways to finish what's being typed. */
  suggestions?: string[];
  placeholders: string[];
  /** Questions asked before, newest first, for ↑ and ↓ to go through. */
  before?: string[];
  /** An extra button beside the clear one. */
  action?: React.ReactNode;
  big: boolean;
  /** Held down: shows the questions asked before. */
  onHold: () => void;
  holding: boolean;
}

/** The one input box: type anything, see what it was recognised as. */
export function CommandBar({ value, onChange, onSubmit, badge, error, suggestions = [], placeholders, before = [], action, big, onHold, holding }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const held = useHold(box, ref, () => {
    // On a phone, the keyboard would cover the list
    if (matchMedia('(pointer: coarse)').matches) ref.current?.blur();
    onHold();
  });
  const fade = useOverflowFade(ref, value);
  const [focused, setFocused] = useState(false);
  const [marqueeEdges, setMarqueeEdges] = useState<Edges>({ left: false, right: true });
  // When you're not typing and the text doesn't fit, it glides along so you can read all of it
  const marquee = !focused && !!value && fade.overflow > 4 && !reducedMotion();
  const textSize = big ? 'text-xl sm:text-2xl' : 'text-lg';
  const [keypad, setKeypad] = useState(false);
  // Power mode (the xⁿ key): digits typed next come out raised, as a power, until something else is typed
  const [power, setPower] = useState(false);

  // Typing anywhere on the page (outside another box) goes straight into the search bar. Once a question
  // has been sent with Enter, typing starts a new one (like a browser's address bar), rather than adding on.
  const valueRef = useRef(value);
  valueRef.current = value;
  const fresh = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const inBox = e.target instanceof Element ? e.target.closest('input, textarea, select, [contenteditable="true"]') : null;
      // Esc: out of any other box, or from anywhere else back to the search bar, ready to type over
      if (e.key === 'Escape') {
        if (inBox && inBox !== ref.current) return (inBox as HTMLElement).blur();
        if (inBox) return;
        e.preventDefault();
        ref.current?.focus();
        ref.current?.select();
        return;
      }
      // Single printable characters only; space and the arrows still step through the working
      if (e.key.length !== 1 || e.key === ' ') return;
      if (inBox) return;
      e.preventDefault();
      const next = fresh.current ? e.key : valueRef.current + e.key;
      fresh.current = false;
      onChangeRef.current(next);
      place(next.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // How far back ↑ has gone, and what was in the box before it started
  const back = useRef<{ at: number; list: string[]; draft: string } | null>(null);
  const recall = (by: 1 | -1) => {
    const b = (back.current ??= { at: -1, list: before.filter((q) => q !== value.trim()), draft: value });
    const at = Math.min(b.at + by, b.list.length - 1);
    if (at < -1 || at === b.at) return;
    b.at = at;
    const next = at === -1 ? b.draft : b.list[at];
    onChange(next);
    place(next.length);
  };

  const place = (pos: number) =>
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });

  const change = (next: string) => {
    back.current = null;
    if (power) {
      // Work out what was just typed: everything between the unchanged start and end
      let a = 0;
      while (a < value.length && a < next.length && value[a] === next[a]) a++;
      let b = 0;
      while (b < value.length - a && b < next.length - a && value[value.length - 1 - b] === next[next.length - 1 - b]) b++;
      const typed = next.slice(a, next.length - b);
      if (/^[0-9-]+$/.test(typed)) {
        const raised = [...typed].map((c) => SUPERSCRIPT[c]).join('');
        onChange(next.slice(0, a) + raised + next.slice(next.length - b));
        place(a + raised.length);
        return;
      }
      if (typed) setPower(false);
    }
    onChange(next);
  };
  // The suggestions take turns; each one says when it has been shown long enough (long ones glide first)
  const [turn, setTurn] = useState(() => (document.documentElement.classList.contains('flip') ? Number(sessionStorage.getItem('example')) || 0 : 0));
  useEffect(() => {
    try {
      // For when the page starts again and should look like it never stopped
      sessionStorage.setItem('example', String(turn));
    } catch {
      /* it'll start from the first */
    }
  }, [turn]);
  const placeholder = placeholders[turn % placeholders.length] ?? '';

  const insert = (sym: string) => {
    if (sym === POWER) {
      setPower((p) => !p);
      ref.current?.focus();
      return;
    }
    setPower(false);
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const text = sym;
    const from = start;
    onChange(value.slice(0, from) + text + value.slice(end));
    place(from + text.length);
  };

  return (
    <div>
      <motion.div
        ref={box}
        layout
        // (As a style, so it can be kept round while the bar changes size)
        style={{ borderRadius: 24 }}
        // Gives a little under the finger, and springs back
        animate={{ scale: held ? 0.97 : 1 }}
        className={cx(
          'relative flex items-center gap-2 border bg-surface pr-2 pl-4 shadow-xl shadow-black/[0.04] transition-colors focus-within:ring-4 dark:shadow-black/30',
          error ? 'border-bad/50 focus-within:ring-bad/10' : 'border-line focus-within:border-accent/60 focus-within:ring-accent/10',
          big ? 'h-16 sm:h-[4.5rem]' : 'h-14',
        )}
      >
        {/* A line runs all the way round while it's held */}
        {held && (
          <svg aria-hidden width={held.w} height={held.h} className="pointer-events-none absolute -top-px -left-px overflow-visible drop-shadow-[0_0_7px_var(--cursor)]">
            <motion.rect x={1} y={1} width={held.w - 2} height={held.h - 2} rx={23} fill="none" stroke="var(--cursor)" strokeWidth={2.5} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: HOLD_FOR / 1000, ease: 'easeInOut' }} />
          </svg>
        )}
        <AnimatePresence mode="popLayout" initial={false}>
          {badge && (
            <motion.span
              key={badge}
              layout="position"
              initial={{ opacity: 0, scale: 0.7, x: -8 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
              className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-accent"
            >
              {badge}
            </motion.span>
          )}
        </AnimatePresence>
        <motion.div layout="position" className="edge-fade relative min-w-0 flex-1" style={maskFor(marquee ? marqueeEdges : fade.edges)}>
          <input
            ref={ref}
            value={value}
            onChange={(e) => change(e.target.value)}
            onScroll={fade.update}
            onSelect={fade.update}
            onKeyUp={fade.update}
            onFocus={() => {
              setFocused(true);
              fresh.current = false;
              back.current = null;
            }}
            onBlur={() => {
              setFocused(false);
              // Start the glide from the beginning
              if (ref.current) ref.current.scrollLeft = 0;
              fade.update();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                ref.current?.blur();
                fresh.current = true;
                onSubmit();
              } else if (e.key === 'ArrowDown' && !back.current && !holding) {
                // The same list, for the keyboard
                e.preventDefault();
                onHold();
              } else if ((e.key === 'ArrowUp' && before.length) || (e.key === 'ArrowDown' && back.current)) {
                e.preventDefault();
                recall(e.key === 'ArrowUp' ? 1 : -1);
              } else if (e.key === 'Escape') {
                // Close the symbols first, then step out of the box (so the arrows drive the working again)
                e.preventDefault();
                if (keypad) setKeypad(false);
                else ref.current?.blur();
              }
            }}
            aria-label="Ask anything, or type a math problem"
            aria-description="Hold, or press the down arrow, for the questions you've asked"
            aria-invalid={!!error}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoFocus
            className={cx('w-full bg-transparent font-mono outline-none', textSize, marquee && 'text-transparent')}
          />
          {marquee && <Marquee key={value} text={value} distance={fade.overflow} className={textSize} onEdges={setMarqueeEdges} />}
          {!value && (
            <div data-turns className="pointer-events-none absolute inset-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={placeholder} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="pointer-events-none absolute inset-0">
                  <Suggestion text={placeholder} className={textSize} onDone={() => setTurn((n) => n + 1)} />
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </motion.div>
        {value && action}
        {value && (
          <motion.button layout="position" initial={{ opacity: 0, scale: 0.4, rotate: -90 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} type="button" onClick={() => (onChange(''), ref.current?.focus())} aria-label="Clear" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-muted transition-colors hover:bg-surface-2 hover:text-fg">
            <XIcon size={18} />
          </motion.button>
        )}
        <motion.button
          layout="position"
          type="button"
          onClick={() => {
            setKeypad((k) => !k);
            setPower(false);
          }}
          aria-label={keypad ? 'Hide math symbols' : 'Show math symbols'}
          title="Math symbols: < ≥ ( ) x² xⁿ …"
          aria-pressed={keypad}
          className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-colors', keypad ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={keypad ? 'close' : 'open'}
              initial={{ rotate: keypad ? -90 : 90, scale: 0.4, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: keypad ? 90 : -90, scale: 0.4, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="inline-flex"
            >
              {keypad ? <XIcon size={18} /> : <SymbolsIcon size={20} />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </motion.div>

      <AnimatePresence>
        {keypad && (
          <motion.div variants={DRAWER} initial="closed" animate="open" exit="closed" className="overflow-hidden">
            {/* Every key on one row on wider screens, two rows on phones: the keys share the width rather than wrapping */}
            <div className="grid grid-cols-8 gap-1.5 pt-3 pb-1 sm:grid-cols-15">
              {KEYS.map((k) => (
                <motion.button
                  variants={KEY}
                  key={k}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insert(k)}
                  aria-label={k === POWER ? 'Power: type the next digits as a power' : LABELS[k] ? `Power ${k === '²' ? 'squared' : 'cubed'}` : undefined}
                  aria-pressed={k === POWER ? power : undefined}
                  title={k === POWER ? 'Tap, then type digits: x⁴, x¹⁰, x⁻¹' : undefined}
                  className={cx(
                    'h-10 min-w-0 rounded-xl border px-0 font-mono text-base shadow-sm transition-colors active:scale-95',
                    k === POWER && power ? 'border-accent bg-accent text-accent-fg shadow-[0_0_12px_1px_color-mix(in_oklab,var(--accent)_55%,transparent)]' : 'border-line bg-surface hover:border-accent/50',
                  )}
                >
                  {LABELS[k] ?? k}
                </motion.button>
              ))}
            </div>
            <AnimatePresence>
              {power && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="pt-2 text-center text-xs text-accent">
                  Now type the power, like 4 for x⁴. Type anything else to keep typing as normal.
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          // The space opens and closes smoothly too, so the topic bar below glides rather than jumps
          <motion.div
            key="error"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, transition: { height: SPRING, opacity: { duration: 0.12 } } }}
            transition={{ height: SPRING, opacity: { duration: 0.2, delay: 0.05 } }}
            className="overflow-hidden"
          >
            <motion.p layout="position" className="px-4 pt-2.5 text-sm text-bad">
              {error}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {suggestions.length > 0 && (
          <motion.div
            key="suggestions"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.15 } }}
            transition={{ height: SPRING, opacity: { duration: 0.2 } }}
            className="overflow-hidden"
          >
            <div className="trickle flex flex-wrap gap-1.5 px-3 pt-3 pb-1" role="group" aria-label="Suggestions">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    onChange(s);
                    place(s.length);
                  }}
                  className="max-w-full truncate rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[13px] text-muted hover:border-accent/60 hover:text-fg"
                >
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type Edges = { left: boolean; right: boolean };

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fade the text out at whichever edges it is cut off (right before the buttons, left into the badge). */
/** The fade widths for each edge. The .edge-fade class turns them into a mask and eases them in and out, so an edge never snaps. */
function maskFor(edges: Edges): React.CSSProperties {
  return { '--fade-l': edges.left ? '1.75rem' : '0px', '--fade-r': edges.right ? '2.75rem' : '0px' } as React.CSSProperties;
}

/** Track where the typed text is cut off, and by how much it overflows the box. */
function useOverflowFade(ref: React.RefObject<HTMLInputElement | null>, value: string) {
  const [edges, setEdges] = useState<Edges>({ left: false, right: false });
  const [overflow, setOverflow] = useState(0);
  const update = () => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
    setOverflow(Math.max(0, el.scrollWidth - el.clientWidth));
  };
  useEffect(() => {
    // After typing, the browser scrolls the text to keep the caret visible; measure once that's happened
    const id = requestAnimationFrame(update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', update);
    };
  }, [value]); // re-measure whenever the text changes
  return { edges, overflow, update };
}

const SPEED = 40; // pixels per second
const PAUSE = 1.6; // seconds resting at each end

/**
 * The text drawn over the (transparent) input, gliding to the end, resting,
 * then gliding back, on repeat. Tapping goes straight through to the input.
 */
function Marquee({ text, distance, className, onEdges }: { text: string; distance: number; className: string; onEdges: (e: Edges) => void }) {
  const x = useMotionValue(0);
  useEffect(() => {
    const travel = distance / SPEED;
    const total = 2 * travel + 2 * PAUSE;
    const t = (s: number) => s / total;
    const controls = animate(x, [0, 0, -distance, -distance, 0], {
      duration: total,
      times: [0, t(PAUSE), t(PAUSE + travel), t(2 * PAUSE + travel), 1],
      ease: 'easeInOut',
      repeat: Infinity,
    });
    return () => controls.stop();
  }, [distance, x]);
  useMotionValueEvent(x, 'change', (v) => onEdges({ left: v < -2, right: v > -distance + 2 }));
  return (
    <motion.span aria-hidden style={{ x }} className={cx('pointer-events-none absolute inset-y-0 left-0 flex items-center font-mono whitespace-pre', className)}>
      {text}
    </motion.span>
  );
}

const HOLD = 2.6; // seconds a suggestion that fits stays up
const LEAD = 1; // seconds before a long suggestion starts to glide
const TAIL = 1.4; // seconds it rests at its end before the next one

/**
 * One suggested input, shown like typed text: it fades into the buttons when it's
 * too long, and glides along to show the rest. Calls onDone when it has had its turn.
 */
function Suggestion({ text, className, onDone }: { text: string; className: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const span = useRef<HTMLSpanElement>(null);
  const x = useMotionValue(0);
  const distance = useRef(0);
  const [edges, setEdges] = useState<Edges>({ left: false, right: false });
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const d = Math.max(0, (span.current?.scrollWidth ?? 0) - (box.current?.clientWidth ?? 0));
    distance.current = d;
    setEdges({ left: false, right: d > 1 });
    if (d <= 4 || reducedMotion()) {
      const t = setTimeout(() => done.current(), HOLD * 1000);
      return () => clearTimeout(t);
    }
    const travel = d / SPEED;
    const total = LEAD + travel + TAIL;
    const controls = animate(x, [0, 0, -d, -d], {
      duration: total,
      times: [0, LEAD / total, (LEAD + travel) / total, 1],
      ease: 'easeInOut',
      onComplete: () => done.current(),
    });
    return () => controls.stop();
  }, [text, x]);
  useMotionValueEvent(x, 'change', (v) => {
    const next = { left: v < -2, right: v > -distance.current + 2 };
    setEdges((e) => (e.left === next.left && e.right === next.right ? e : next));
  });

  return (
    <div ref={box} className="edge-fade absolute inset-0 overflow-hidden" style={maskFor(edges)}>
      <motion.span ref={span} style={{ x }} className={cx('absolute inset-y-0 left-0 flex items-center font-mono whitespace-pre text-muted/70', className)}>
        {text}
      </motion.span>
    </div>
  );
}
