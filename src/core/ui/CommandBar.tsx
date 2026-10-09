import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { KeyboardIcon, XIcon } from './icons';
import { cx } from './primitives';

const KEYS = ['<', '>', '≤', '≥', '=', '(', ')', '²', '/', 'x', 'y', ',', '⌫'];

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  badge?: string;
  error?: string;
  placeholders: string[];
  big: boolean;
}

/** The one input box: type anything, see what it was recognised as. */
export function CommandBar({ value, onChange, onSubmit, badge, error, placeholders, big }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const fade = useOverflowFade(ref, value);
  const [focused, setFocused] = useState(false);
  const [marqueeEdges, setMarqueeEdges] = useState<Edges>({ left: false, right: true });
  // When you're not typing and the text doesn't fit, it glides along so you can read all of it
  const marquee = !focused && !!value && fade.overflow > 4 && !reducedMotion();
  const textSize = big ? 'text-xl sm:text-2xl' : 'text-lg';
  const [keypad, setKeypad] = useState(false);
  // The suggestions take turns; each one says when it has been shown long enough (long ones glide first)
  const [turn, setTurn] = useState(0);
  const placeholder = placeholders[turn % placeholders.length] ?? '';

  const insert = (sym: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const text = sym === '⌫' ? '' : sym;
    const from = sym === '⌫' && start === end ? Math.max(0, start - 1) : start;
    onChange(value.slice(0, from) + text + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from + text.length, from + text.length);
    });
  };

  return (
    <div>
      <motion.div
        layout
        className={cx(
          'flex items-center gap-2 rounded-3xl border bg-surface pr-2 pl-4 shadow-xl shadow-black/[0.04] transition-colors focus-within:ring-4 dark:shadow-black/30',
          error ? 'border-bad/50 focus-within:ring-bad/10' : 'border-line focus-within:border-accent/60 focus-within:ring-accent/10',
          big ? 'h-16 sm:h-[4.5rem]' : 'h-14',
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {badge && (
            <motion.span
              key={badge}
              initial={{ opacity: 0, scale: 0.7, x: -8 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
              className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-accent"
            >
              {badge}
            </motion.span>
          )}
        </AnimatePresence>
        <div className="relative min-w-0 flex-1" style={maskFor(marquee ? marqueeEdges : fade.edges)}>
          <input
            ref={ref}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={fade.update}
            onSelect={fade.update}
            onKeyUp={fade.update}
            onFocus={() => setFocused(true)}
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
                onSubmit();
              }
            }}
            aria-label="Type a maths problem"
            aria-invalid={!!error}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoFocus
            className={cx('w-full bg-transparent font-mono outline-none', textSize, marquee && 'text-transparent')}
          />
          {marquee && <Marquee key={value} text={value} distance={fade.overflow} className={textSize} onEdges={setMarqueeEdges} />}
          {!value && (
            <AnimatePresence mode="wait">
              <motion.div key={placeholder} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="pointer-events-none absolute inset-0">
                <Suggestion text={placeholder} className={textSize} onDone={() => setTurn((n) => n + 1)} />
              </motion.div>
            </AnimatePresence>
          )}
        </div>
        {value && (
          <button type="button" onClick={() => (onChange(''), ref.current?.focus())} aria-label="Clear" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-muted transition hover:bg-surface-2 hover:text-fg">
            <XIcon size={18} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setKeypad((k) => !k)}
          aria-label="Symbols"
          aria-pressed={keypad}
          className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition', keypad ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}
        >
          <KeyboardIcon size={19} />
        </button>
      </motion.div>

      <AnimatePresence>
        {keypad && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="flex flex-wrap justify-center gap-1.5 pt-3">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insert(k)}
                  className="h-10 min-w-10 rounded-xl border border-line bg-surface px-3 font-mono text-base shadow-sm transition hover:border-accent/50 active:scale-95"
                >
                  {k}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2.5 px-4 text-sm text-bad">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

type Edges = { left: boolean; right: boolean };

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fade the text out at whichever edges it is cut off (right before the buttons, left into the badge). */
function maskFor(edges: Edges): React.CSSProperties {
  if (!edges.left && !edges.right) return {};
  const start = edges.left ? 'transparent 0, black 1.75rem' : 'black 0';
  const end = edges.right ? 'black calc(100% - 2.75rem), transparent 100%' : 'black 100%';
  const mask = `linear-gradient(to right, ${start}, ${end})`;
  return { maskImage: mask, WebkitMaskImage: mask };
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
    <div ref={box} className="absolute inset-0 overflow-hidden" style={maskFor(edges)}>
      <motion.span ref={span} style={{ x }} className={cx('absolute inset-y-0 left-0 flex items-center font-mono whitespace-pre text-muted/70', className)}>
        {text}
      </motion.span>
    </div>
  );
}
