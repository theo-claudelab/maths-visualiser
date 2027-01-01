import { LOCALE } from '@/core/region';
import { useEffect, useRef, useState } from 'react';
import { useFlash } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { dayNumber } from '../logic/numbers';
import { LETTERS, TRIES, grid, isWord, keyMarks, mark, randomWord, wordOfTheDay } from '../logic/wordle';
import type { Mark } from '../logic/wordle';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const PAINT: Record<Mark, string> = { right: 'border-transparent bg-[#15803d] text-white', near: 'border-transparent bg-[#a88200] text-white', no: 'border-transparent bg-[#4b5563] text-white' };
const SAY: Record<Mark, string> = { right: 'right place', near: 'wrong place', no: 'not in the word' };
const PRAISE = ['First try!', 'Brilliant.', 'Great work.', 'Nice.', 'Got it.', 'Just in time.'];

interface Saved { day: number; guesses: string[] }
interface Stats { last: number; run: number; best: number; /** How many days took 1, 2… 6 guesses, and how many weren't found. */ wins: number[]; missed: number }

export function Wordle() {
  const today = dayNumber(new Date());
  // After today's, as many more as you like
  const [extra, setExtra] = useState<string | null>(null);
  const [spare, setSpare] = useState<string[]>([]);
  const [saved, setSaved] = useStoredState<Saved>('wordle-today', { day: today, guesses: [] });
  const [stats, setStats] = useStoredState<Stats>('wordle-stats', { last: 0, run: 0, best: 0, wins: [0, 0, 0, 0, 0, 0], missed: 0 });
  const answer = extra ?? wordOfTheDay(new Date());
  const guesses = extra ? spare : saved.day === today ? saved.guesses : [];
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const [copied, flash] = useFlash();
  const won = guesses.at(-1) === answer;
  const over = won || guesses.length === TRIES;
  const keys = keyMarks(guesses, answer);

  const press = (key: string) => {
    if (over) return;
    if (key === 'back') return setNote(''), setTyped((t) => t.slice(0, -1));
    if (key !== 'enter') return setNote(''), setTyped((t) => (t.length < LETTERS ? t + key : t));
    if (typed.length < LETTERS) return setNote('Five letters, please.');
    if (guesses.includes(typed)) return setNote("You've tried that one.");
    if (!isWord(typed)) return setNote("That's not in the word list.");
    const next = [...guesses, typed];
    setTyped('');
    setNote('');
    if (extra) return setSpare(next);
    setSaved({ day: today, guesses: next });
    const found = typed === answer;
    if ((found || next.length === TRIES) && stats.last !== today) {
      const run = found ? (stats.last === today - 1 ? stats.run + 1 : 1) : 0;
      setStats({ last: today, run, best: Math.max(run, stats.best), wins: stats.wins.map((n, i) => (found && i === next.length - 1 ? n + 1 : n)), missed: stats.missed + (found ? 0 : 1) });
    }
  };
  const ref = useRef(press);
  ref.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      // You've probably just typed "wordle" in the box: Enter there hands the keyboard to the game
      if (el?.closest('input, textarea, select')) {
        if (e.key === 'Enter') e.preventDefault(), el.blur();
        return;
      }
      const key = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.key === 'Backspace' ? 'back' : e.key === 'Enter' && !el?.closest('button, a') ? 'enter' : null;
      if (!key) return;
      e.preventDefault();
      e.stopPropagation();
      ref.current(key);
    };
    // Before the page's own shortcuts see them
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const again = () => {
    setSpare([]);
    setTyped('');
    setNote('');
    setExtra(randomWord());
  };
  const share = async () => {
    const text = `Asyou daily word ${today}: ${won ? guesses.length : 'X'}/${TRIES}\n${grid(guesses, answer)}\nhttps://asyou.vercel.app/?q=wordle`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return void navigator.share({ text }).catch(() => {});
    await navigator.clipboard?.writeText(text).then(flash, () => {});
  };
  const played = stats.wins.reduce((a, b) => a + b, 0) + stats.missed;
  const run = stats.last >= today - 1 ? stats.run : 0;
  const most = Math.max(1, ...stats.wins);

  return (
    <Panel title={extra ? 'Extra word' : `Daily word · ${new Date().toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })}`} actions={run > 0 && <span className="text-xs text-muted">{run} day{run === 1 ? '' : 's'} in a row</span>}>
      <div className="mx-auto grid w-full max-w-60 gap-1.5 sm:max-w-72" role="group" aria-label="Your guesses">
        {Array.from({ length: TRIES }, (_, r) => {
          const guess = guesses[r];
          const letters = guess ?? (r === guesses.length ? typed : '');
          const marks = guess && mark(guess, answer);
          return (
            <div key={r} className={cx('grid grid-cols-5 gap-1.5', note && r === guesses.length && 'shake')}>
              {Array.from({ length: LETTERS }, (_, i) => (
                <div
                  key={i}
                  role="img"
                  aria-label={letters[i] ? `${letters[i].toUpperCase()}${marks ? `, ${SAY[marks[i]]}` : ''}` : 'empty'}
                  className={cx('flex aspect-square items-center justify-center rounded-xl border-2 text-2xl font-bold uppercase transition-colors duration-100 motion-reduce:transition-none', marks && 'turn-over', marks ? PAINT[marks[i]] : letters[i] ? 'border-muted' : 'border-line')}
                  style={marks ? { transitionDelay: `${i * 160 + 220}ms`, animationDelay: `${i * 160}ms` } : undefined}
                >
                  <span key={letters[i]} className={cx(letters[i] && !marks && 'pop', won && r === guesses.length - 1 && 'hop')} style={won && marks ? { animationDelay: `${1000 + i * 90}ms` } : undefined}>{letters[i]}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <p role="status" className={cx('mt-4 min-h-5 text-center text-sm', note ? 'text-warn' : over ? 'font-semibold' : 'text-muted')}>
        {note || (won ? PRAISE[guesses.length - 1] : over ? `The word was ${answer.toUpperCase()}.` : !guesses.length && !typed ? (
          <>
            Guess the five-letter word. Green is the right place, yellow is the wrong place.
            <span className="pointer-coarse:hidden"> Press Enter, then type.</span>
          </>
        ) : '')}
      </p>
      {over ? (
        <>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!extra && <Button onClick={() => void share()}>{copied ? 'Copied' : 'Share'}</Button>}
            <Button variant="primary" onClick={again}>Another one</Button>
          </div>
          {!extra && played > 0 && (
            <div className="mx-auto mt-6 max-w-72 text-sm">
              <p className="mb-2 text-center text-muted">Played {played}, best run {stats.best}</p>
              {stats.wins.map((n, i) => (
                <div key={i} className="mt-1 flex items-center gap-2 tabular-nums">
                  <span className="w-3 text-muted">{i + 1}</span>
                  <span className={cx('rounded px-2 text-right font-semibold', won && i === guesses.length - 1 ? 'bg-[#15803d] text-white' : 'bg-surface-2')} style={{ width: `${12 + (n / most) * 85}%` }}>{n}</span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="mx-auto mt-4 max-w-lg space-y-1.5" role="group" aria-label="Keyboard">
          {ROWS.map((row, r) => (
            <div key={row} className="flex justify-center gap-1 sm:gap-1.5">
              {r === 2 && <Key wide label="Enter" onClick={() => press('enter')}>Enter</Key>}
              {[...row].map((k) => <Key key={k} label={keys[k] ? `${k.toUpperCase()}, ${SAY[keys[k]]}` : k.toUpperCase()} paint={keys[k] && PAINT[keys[k]]} dim={keys[k] === 'no'} onClick={() => press(k)}>{k.toUpperCase()}</Key>)}
              {r === 2 && <Key wide label="Delete" onClick={() => press('back')}>⌫</Key>}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Key({ label, wide, paint, dim, onClick, children }: { label: string; wide?: boolean; paint?: string; dim?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onPointerDown={(e) => e.preventDefault()} onClick={onClick} style={paint ? { transition: 'background-color .3s 1s, border-color .3s 1s, color .3s 1s, opacity .3s 1s, scale .3s' } : undefined} className={cx('flex h-13 min-w-0 touch-manipulation items-center justify-center rounded-lg border font-semibold', wide ? 'flex-[1.6] text-xs sm:text-sm' : 'flex-1', paint ?? 'border-line bg-surface-2 hover:border-accent/50', dim && 'opacity-45')}>
      {children}
    </button>
  );
}
