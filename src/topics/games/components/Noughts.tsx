import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { free, put, reply, turn, winner } from '../logic/noughts';
import type { Board, Level, Mark } from '../logic/noughts';

type Against = Level | 'friend';
const EMPTY: Board = Array(9).fill(null);

export function Noughts() {
  const [against, setAgainst] = useStoredState<Against>('noughts-against', 'medium');
  const [board, setBoard] = useState<Board>(EMPTY);
  // You're X one game and O the next, so going first is shared
  const [me, setMe] = useState<Mark>('X');
  const [score, setScore] = useState({ X: 0, O: 0, me: 0, them: 0, draws: 0 });
  const won = winner(board);
  const over = !!won || !free(board).length;
  const who = turn(board);
  const waiting = against !== 'friend' && !over && who !== me;

  const play = (i: number) => {
    if (board[i] || over) return;
    const next = put(board, i, who);
    setBoard(next);
    const w = winner(next);
    if (w) setScore((s) => ({ ...s, [w.mark]: s[w.mark] + 1, ...(w.mark === me ? { me: s.me + 1 } : { them: s.them + 1 }) }));
    else if (!free(next).length) setScore((s) => ({ ...s, draws: s.draws + 1 }));
  };
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => play(reply(board, against as Level)), 450);
    return () => clearTimeout(t);
  }, [waiting, board]);
  const again = () => (setBoard(EMPTY), setMe((m) => (m === 'X' ? 'O' : 'X')));

  const friend = against === 'friend';
  const say = won ? (friend ? `${won.mark} wins` : won.mark === me ? 'You win' : 'The computer wins') : over ? 'A draw' : friend ? `${who} to play` : waiting ? 'Thinking…' : `Your turn. You're ${me}.`;
  return (
    <Panel>
      <div className="flex justify-center">
        <Segmented<Against> label="Play against" value={against} onChange={(a) => (setAgainst(a), setBoard(EMPTY), setMe('X'), setScore({ X: 0, O: 0, me: 0, them: 0, draws: 0 }))} options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }, { value: 'friend', label: 'Friend' }]} />
      </div>
      <p role="status" className="mt-5 text-center text-lg font-semibold">{say}</p>
      <div className="mx-auto mt-4 grid max-w-72 grid-cols-3 gap-2">
        {board.map((m, i) => (
          <button
            key={i}
            type="button"
            disabled={!!m || over || waiting}
            onClick={() => play(i)}
            aria-label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${m ?? 'empty'}`}
            className={cx('flex aspect-square items-center justify-center rounded-2xl border bg-surface-2/60', won?.line.includes(i) ? 'border-good bg-good-soft' : 'border-line', !m && !over && !waiting && 'hover:border-accent/60')}
          >
            {m && (
              <svg viewBox="-10 -10 20 20" className="w-3/5" fill="none" strokeWidth={2.6} strokeLinecap="round">
                {m === 'X' ? (
                  <motion.path d="M-7-7 7 7M7-7-7 7" stroke="var(--s1)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }} />
                ) : (
                  <motion.circle r={7} stroke="var(--s2)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }} />
                )}
              </svg>
            )}
          </button>
        ))}
      </div>
      <div className="mt-5 flex justify-center">
        <Button variant={over ? 'primary' : 'secondary'} onClick={again}>{over ? 'Play again' : 'Start again'}</Button>
      </div>
      <p className="mt-4 text-center text-sm text-muted tabular-nums">{friend ? `X ${score.X} · O ${score.O}` : `You ${score.me} · Computer ${score.them}`} · Draws {score.draws}</p>
    </Panel>
  );
}
