import { by, sayQuestion, uk } from '@/core/region';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { install, useInstall } from '@/core/install';
import { route } from '@/core/router';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, PlusIcon, XIcon } from '@/core/ui/icons';
import { SPRING_SOFT } from '@/core/ui/motion';
import { rolled } from '@/core/ui/Rolling';
import { Button, Chip, Toggle, cx } from '@/core/ui/primitives';
import { homeCity } from '@/topics/weather/logic/weather';
import { useActive } from '@/active';
import type { TopicModule } from '@/core/topic';
import { topics as everything } from '@/topics';
import { SetupCard, setNowOn, useNowOn, useNowTiles } from './Extras';
import { nowName } from './now';
import { DEFAULT, isPinned, movePin, renamePin, setPins, togglePin, unpin, usePins } from './pins';
import { Tile } from './tiles';
import type { Face } from './tiles';

const IDEAS = ['my day', `weather in ${homeCity()}`, 'news', 'S&P 500', 'my stocks', 'bitcoin price', uk ? 'Arsenal score' : 'Lakers score', '$1 to euros', 'time in New York', 'days until Christmas', 'next holiday', "what's next", 'my homework', 'my habits', 'my week', 'daily review', 'my spending', 'what should I wear', 'air quality', 'daily number puzzle', 'practice mixed', 'y = sin(x)', 'when do the clocks change'].map(sayQuestion);

/** Opens the tiles for editing from elsewhere on the page. */
export const editTiles = () => window.dispatchEvent(new Event('edit-tiles'));

const HOLD = 480; // ms
const SLIP = 10; // px it can move and still be a hold
/** Holding down on a tile, like on a phone's home screen. The tap that would follow is swallowed. */
function useTileHold(on: boolean, done: () => void) {
  const box = useRef<HTMLUListElement>(null);
  const then = useRef(done);
  then.current = done;
  useEffect(() => {
    const el = box.current;
    if (!el || !on) return;
    let timer = 0;
    let from = { x: 0, y: 0 };
    const stop = () => {
      clearTimeout(timer);
      timer = 0;
      el.querySelector('[data-held]')?.removeAttribute('data-held');
    };
    const swallow = (e: Event) => (e.preventDefault(), e.stopPropagation());
    const down = (e: PointerEvent) => {
      const tile = (e.target as Element).closest('li');
      stop();
      if (!tile || e.button !== 0 || !e.isPrimary) return;
      from = { x: e.clientX, y: e.clientY };
      tile.setAttribute('data-held', '');
      timer = window.setTimeout(() => {
        stop();
        navigator.vibrate?.(12);
        // Letting go would otherwise press, or start typing in, whatever's just appeared under the finger
        window.addEventListener('touchend', swallow, { capture: true, passive: false, once: true });
        window.addEventListener('click', swallow, true);
        // Nor should the phone take the hold for its own, and pick a word in there
        el.setAttribute('data-holding', '');
        const over = () => setTimeout(() => {
          el.removeAttribute('data-holding');
          window.removeEventListener('click', swallow, true);
          window.removeEventListener('touchend', swallow, true);
        }, 60);
        window.addEventListener('pointerup', over, { once: true });
        window.addEventListener('pointercancel', over, { once: true });
        then.current();
      }, HOLD);
    };
    const move = (e: PointerEvent) => timer && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLIP && stop();
    // Or Android's own menu comes up over it
    const menu = (e: Event) => timer && e.preventDefault();
    el.addEventListener('pointerdown', down);
    el.addEventListener('contextmenu', menu);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      stop();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('contextmenu', menu);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [on]);
  return box;
}

/** The start page: whatever you've pinned, up to date. Each tile opens the full answer. */
export function Start({ onPick }: { onPick: (input: string) => void }) {
  const pins = usePins();
  const [editing, setEditing] = useState(false);
  const now = useNowTiles();
  const tiles = useTileHold(!editing, () => setEditing(true));
  useEffect(() => {
    const open = () => setEditing(true);
    window.addEventListener('edit-tiles', open);
    return () => window.removeEventListener('edit-tiles', open);
  }, []);
  // On the first page, the opening animation brings the tiles in
  const [first] = useState(() => /\b(?:intro|flip)\b/.test(document.documentElement.className));
  return (
    <motion.div initial={first ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING_SOFT, delay: 0.15 }} className="mx-auto mt-4 max-w-2xl">
      {!editing && <SetupCard onPick={onPick} />}
      <ul ref={tiles} className="tiles grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <AnimatePresence initial={false} mode="popLayout">
          {!editing && now.map((q) => (
            <motion.li key={`now ${q}`} data-in="tile" layout="position" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} className={cx('min-w-0', (now.length + pins.length) % 2 === 1 && q === now[0] && 'col-span-2')}>
              <Tile q={q} show={(f) => <Front f={f} now onClick={() => onPick(q)} />} />
            </motion.li>
          ))}
          {pins.map((p, i) => (
            <motion.li key={p.q} data-in="tile" layout="position" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} className={cx('min-w-0', editing && 'jiggle')}>
              <Tile
                q={p.q}
                show={(f) =>
                  editing ? (
                    <div className="h-full rounded-2xl border border-dashed border-accent/50 bg-surface/80 px-3 py-2.5">
                      <input
                        aria-label={`Name for ${p.q}`}
                        value={p.name ?? ''}
                        maxLength={24}
                        placeholder={typeof f.label === 'string' ? f.label : p.q}
                        onChange={(e) => renamePin(i, e.target.value)}
                        className="w-full rounded-lg border border-line bg-surface-2/60 px-2 py-1 text-xs outline-none placeholder:text-muted focus:border-accent/60"
                      />
                      <div className="mt-1.5 flex justify-between">
                        <Mini label={`Move ${p.q} earlier`} disabled={i === 0} onClick={() => movePin(i, -1)}><ChevronLeftIcon size={16} /></Mini>
                        <Mini label={`Move ${p.q} later`} disabled={i === pins.length - 1} onClick={() => movePin(i, 1)}><ChevronRightIcon size={16} /></Mini>
                        <Mini label={`Remove ${p.q}`} onClick={() => unpin(i)}><XIcon size={16} /></Mini>
                      </div>
                    </div>
                  ) : (
                    <Front f={p.name ? { ...f, label: p.name } : f} onClick={() => onPick(p.q)} />
                  )
                }
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {editing && <Add changed={JSON.stringify(pins) !== JSON.stringify(DEFAULT)} />}
      <div data-in className="mt-3 flex flex-wrap items-center justify-center gap-1">
        {/* With tiles there, holding one does this. The button's still here for keyboards and screen readers */}
        <Button size="sm" variant={editing ? 'primary' : 'ghost'} className={cx(!editing && pins.length > 0 && 'sr-only focus-visible:not-sr-only')} onClick={() => setEditing((e) => !e)}>{editing ? 'Done' : pins.length ? 'Edit tiles' : <><PlusIcon size={14} /> Add tiles</>}</Button>
        {!editing && <Install />}
      </div>
    </motion.div>
  );
}

/** A tile as it usually looks. The ones for the time of day have a little mark. */
function Front({ f, now, onClick }: { f: Face; now?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cx('block h-full w-full min-w-0 rounded-2xl border bg-surface/80 px-3.5 py-3 text-left backdrop-blur hover:border-accent/50', now ? 'border-accent/30' : 'border-line')}>
      <span className="flex items-center gap-1.5 text-xs text-muted">{now && <span role="img" aria-label={nowName(new Date().getHours())} title={nowName(new Date().getHours())} className="size-1.5 shrink-0 rounded-full bg-accent" />}<span className="truncate">{f.label}</span></span>
      <span className="mt-0.5 block truncate text-xl font-semibold tracking-tight whitespace-nowrap tabular-nums">{rolled(f.value)}</span>
      {f.note && <span className="block truncate text-xs text-muted">{f.note}</span>}
    </button>
  );
}

function Mini({ label, ...rest }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} title={label} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" {...rest} />;
}

/** Nothing that belongs to a feature that's been switched off. */
const activeMatch = (q: string, on: TopicModule[]) => {
  const r = route(q, everything);
  return r.kind !== 'match' || on.includes(r.module);
};
/** Type any question to pin it, or pick from a few ideas. */
function Add({ changed }: { changed: boolean }) {
  const pins = usePins();
  const nowOn = useNowOn();
  const [text, setText] = useState('');
  const { topics } = useActive();
  const r = route(text, topics);
  const ready = r.kind === 'match' && !isPinned(pins, text);
  return (
    <motion.div initial={{ opacity: 0, y: -12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="mt-3 rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) togglePin(text);
          if (ready) setText('');
        }}
        className="flex gap-2"
      >
        <input
          aria-label="Question to pin"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Any question, like “days until ${by('June 14', '14 June')}”`}
          autoCapitalize="off"
          autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface-2/60 px-3 text-sm outline-none placeholder:text-muted focus:border-accent/60"
        />
        <Button type="submit" variant="primary" disabled={!ready}>Add</Button>
      </form>
      <div className="trickle mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Ideas">
        {IDEAS.filter((q) => !isPinned(pins, q) && activeMatch(q, topics)).map((q) => <Chip key={q} onClick={() => togglePin(q)}>+ {q}</Chip>)}
      </div>
      <div className="mt-4"><Toggle checked={nowOn} onChange={setNowOn} label="A couple of tiles that change with the time of day" /></div>
      <p className="mt-3 text-xs text-muted">
        You can also pin any answer while you're looking at it. Type over a tile's name to call it something else.
        {changed && <button type="button" onClick={() => setPins(DEFAULT)} className="ml-1 underline underline-offset-2 hover:text-fg">Put the first four back</button>}
      </p>
    </motion.div>
  );
}

function Install() {
  const how = useInstall();
  const [open, setOpen] = useState(false);
  if (!how) return null;
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => (how === 'offer' ? void install() : setOpen((o) => !o))}><DownloadIcon size={14} /> Install Asyou</Button>
      {open && how === 'by hand' && <p className="w-full pt-1 text-center text-xs text-muted">In Safari, tap Share, then “Add to Home Screen”. It works with no internet too.</p>}
    </>
  );
}
