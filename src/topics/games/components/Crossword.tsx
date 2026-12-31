import { useMemo, useState } from 'react';
import { LOCALE, say } from '@/core/region';
import { useFlash } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { ChevronRightIcon } from '@/core/ui/icons';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { crosswordOf } from '../logic/crossword';
import type { Entry } from '../logic/crossword';
import { dayNumber } from '../logic/numbers';
import { ARROWS, clock, useGameKeys, useSeconds } from './useGameKeys';

interface Saved { day: number; typed: Record<number, string>; secs: number; helped: boolean }
interface Stats { last: number; run: number }
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export function Crossword() {
  const today = dayNumber(new Date());
  // Earlier days' are there once today's is done
  const [day, setDay] = useState(today);
  const c = useMemo(() => crosswordOf(day), [day]);
  const [stored, setStored] = useStoredState<Saved>('crossword', { day: today, typed: {}, secs: 0, helped: false });
  const [old, setOld] = useState<Saved>({ day: 0, typed: {}, secs: 0, helped: false });
  const blank: Saved = { day, typed: {}, secs: 0, helped: false };
  const held = day === today ? stored : old;
  const s = held.day === day ? held : blank;
  const set = day === today ? setStored : setOld;
  const [stats, setStats] = useStoredState<Stats>('crossword-stats', { last: 0, run: 0 });
  const [entry, setEntry] = useState<Entry>(c.entries[0]);
  const [at, setAt] = useState(c.entries[0].cells[0]);
  const [wrong, setWrong] = useState<number[]>([]);
  const [copied, flash] = useFlash();
  const cells = c.letters.flatMap((l, i) => (l ? [i] : []));
  const solved = (typed: Record<number, string>) => cells.every((i) => typed[i] === c.letters[i]);
  const done = solved(s.typed);
  const full = cells.every((i) => s.typed[i]);
  useSeconds(!done, () => set({ ...s, secs: s.secs + 1 }));

  const pick = (e: Entry, cell = e.cells.find((i) => !s.typed[i]) ?? e.cells[0]) => (setEntry(e), setAt(cell));
  const step = (by: number) => pick(c.entries[(c.entries.findIndex((e) => e.n === entry.n && e.across === entry.across) + by + c.entries.length) % c.entries.length]);
  const tap = (i: number) => {
    const here = c.entries.filter((e) => e.cells.includes(i));
    // A second tap turns the corner
    const same = here.find((e) => e.across === entry.across);
    pick((i === at ? here.find((e) => e.across !== entry.across) : same) ?? here[0], i);
  };
  const store = (typed: Record<number, string>, helped = s.helped) => {
    set({ ...s, typed, helped });
    if (solved(typed) && day === today && stats.last !== today) setStats({ last: today, run: stats.last === today - 1 ? stats.run + 1 : 1 });
  };
  const type = (letter: string) => {
    if (done) return;
    const typed = { ...s.typed, [at]: letter };
    setWrong(wrong.filter((k) => k !== at));
    store(typed);
    const i = entry.cells.indexOf(at);
    const next = entry.cells.slice(i + 1).find((k) => !typed[k]) ?? entry.cells[i + 1];
    if (next !== undefined && !entry.cells.every((k) => typed[k])) setAt(next);
    else {
      // Finished this word: on to the next with a gap
      const from = c.entries.indexOf(c.entries.find((e) => e.n === entry.n && e.across === entry.across)!);
      const open = [...c.entries.slice(from + 1), ...c.entries.slice(0, from)].find((e) => e.cells.some((k) => !typed[k]));
      if (open) setEntry(open), setAt(open.cells.find((k) => !typed[k])!);
    }
  };
  const erase = () => {
    if (done) return;
    const i = entry.cells.indexOf(at);
    const target = s.typed[at] ? at : (entry.cells[i - 1] ?? at);
    setWrong(wrong.filter((k) => k !== target));
    store({ ...s.typed, [target]: '' });
    setAt(target);
  };
  useGameKeys((key, e) => {
    if (/^[a-z]$/i.test(key)) return type(key.toLowerCase()), true;
    if (key === 'Backspace') return erase(), true;
    if (key === 'Tab') return step(e.shiftKey ? -1 : 1), true;
    if (key === ' ' || key === 'Enter') return tap(at), true;
    const way = ARROWS[key as keyof typeof ARROWS];
    if (!way) return false;
    const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[way];
    let [x, y] = [at % c.size, Math.floor(at / c.size)];
    do [x, y] = [x + dx, y + dy]; while (x >= 0 && y >= 0 && x < c.size && y < c.size && !c.letters[y * c.size + x]);
    if (x < 0 || y < 0 || x >= c.size || y >= c.size) return true;
    const to = y * c.size + x;
    const here = c.entries.filter((k) => k.cells.includes(to));
    setEntry(here.find((k) => k.across === (dx !== 0)) ?? here[0]);
    setAt(to);
    return true;
  });
  const open = (d: number) => { setDay(d); setWrong([]); const e = crosswordOf(d).entries[0]; setEntry(e); setAt(e.cells[0]); };
  const share = async () => {
    const text = `Asyou daily crossword ${today}: ${clock(s.secs)}${s.helped ? ' (with a little help)' : ''}\nhttps://asyou.vercel.app/?q=crossword`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return void navigator.share({ text }).catch(() => {});
    await navigator.clipboard?.writeText(text).then(flash, () => {});
  };
  const run = stats.last >= today - 1 ? stats.run : 0;
  const dated = new Date(Date.now() - (today - day) * 86_400_000).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' });
  return (
    <Panel title={`Daily crossword · ${dated}`} actions={<span className="text-sm text-muted tabular-nums">{run > 1 && `${run} days in a row · `}{clock(s.secs)}</span>}>
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <div data-game role="grid" aria-label="Crossword" className="mx-auto grid max-w-60 gap-[3px] select-none sm:max-w-none" style={{ gridTemplateColumns: `repeat(${c.size}, minmax(0, 1fr))` }}>
            {c.letters.map((l, i) =>
              l ? (
                <button key={i} type="button" role="gridcell" tabIndex={-1} aria-selected={i === at} aria-label={`${c.entries.filter((e) => e.cells.includes(i)).map((e) => `${e.n} ${e.across ? 'across' : 'down'}`).join(', ')}: ${s.typed[i] || 'empty'}`} onClick={() => tap(i)} className={cx('relative flex aspect-square items-center justify-center rounded-md border text-2xl font-semibold uppercase outline-none', done ? 'border-good/50 bg-good/15' : i === at ? 'border-accent bg-accent/40' : entry.cells.includes(i) ? 'border-accent/40 bg-accent/15' : 'border-line bg-surface', wrong.includes(i) && 'text-bad')}>
                  {c.numbers[i] && <span className="absolute top-0.5 left-1 text-[10px] leading-none font-normal text-muted">{c.numbers[i]}</span>}
                  {s.typed[i]}
                </button>
              ) : <div key={i} className="aspect-square rounded-md bg-muted/25" aria-hidden />,
            )}
          </div>
          <p role="status" className={cx('mt-3 min-h-5 text-center text-sm', done ? 'font-semibold' : 'text-warn')}>{done ? `Done in ${clock(s.secs)}!` : full ? "Something isn't right yet." : wrong.length ? `${wrong.length} wrong` : ''}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {done ? (
              <>
                {day === today && <Button onClick={() => void share()}>{copied ? 'Copied' : 'Share'}</Button>}
                <Button variant="primary" onClick={() => open(day - 1)}>{say("Play the day before's")}</Button>
              </>
            ) : (
              <>
                <Button size="sm" onClick={() => setWrong(cells.filter((i) => s.typed[i] && s.typed[i] !== c.letters[i]))}>Check</Button>
                <Button size="sm" onClick={() => (setWrong(wrong.filter((k) => k !== at)), store({ ...s.typed, [at]: c.letters[at] }, true))}>Show this letter</Button>
                {day !== today && <Button size="sm" onClick={() => open(today)}>Back to today</Button>}
              </>
            )}
          </div>
        </div>
        <div className="hidden space-y-4 sm:block">
          {[true, false].map((across) => (
            <div key={String(across)}>
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">{across ? 'Across' : 'Down'}</h3>
              <ul className="mt-1">
                {c.entries.filter((e) => e.across === across).map((e) => (
                  <li key={e.n}><button type="button" onClick={() => pick(e)} className={cx('flex w-full gap-2 rounded-lg px-2 py-1 text-left text-sm', e.n === entry.n && e.across === entry.across ? 'bg-accent/15' : 'hover:bg-surface-2', e.cells.every((i) => s.typed[i]) && 'text-muted')}><b className="w-4 shrink-0 text-right tabular-nums">{e.n}</b><span>{say(e.clue)}</span></button></li>
                ))}
              </ul>
            </div>
          ))}
          <p className="px-2 text-xs text-muted pointer-coarse:hidden">Press Enter if you're still in the search box, then type.</p>
        </div>
      </div>
      {!done && (
        <div className="mt-4 hidden max-sm:block pointer-coarse:block">
          <div className="mb-2 flex items-center gap-1 rounded-xl bg-accent-soft p-1">
            <button type="button" aria-label="Previous clue" onClick={() => step(-1)} className="rotate-180 rounded-lg p-2"><ChevronRightIcon size={16} /></button>
            <button type="button" onClick={() => tap(at)} className="min-h-10 min-w-0 flex-1 text-center text-sm"><b>{entry.n} {entry.across ? 'across' : 'down'}</b> {say(entry.clue)}</button>
            <button type="button" aria-label="Next clue" onClick={() => step(1)} className="rounded-lg p-2"><ChevronRightIcon size={16} /></button>
          </div>
          <div className="mx-auto max-w-lg space-y-1.5" role="group" aria-label="Keyboard">
            {ROWS.map((row, r) => (
              <div key={row} className="flex justify-center gap-1">
                {[...row].map((k) => <button key={k} type="button" onClick={() => type(k)} className="flex h-12 min-w-0 flex-1 touch-manipulation items-center justify-center rounded-lg border border-line bg-surface font-semibold uppercase active:bg-accent-soft">{k}</button>)}
                {r === 2 && <button type="button" aria-label="Delete" onClick={erase} className="flex h-12 flex-[1.6] touch-manipulation items-center justify-center rounded-lg border border-line bg-surface-2">⌫</button>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}
