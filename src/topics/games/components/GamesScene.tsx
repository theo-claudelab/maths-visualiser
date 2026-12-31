import { Suspense, lazy } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button } from '@/core/ui/primitives';
import { GAMES } from '../logic/games';
import type { Game, GameQuery } from '../logic/games';
import { Noughts } from './Noughts';
import { Numbers } from './Numbers';

// (Its word list is worth fetching only when it's played)
const Wordle = lazy(() => import('./Wordle').then((m) => ({ default: m.Wordle })));
const Crossword = lazy(() => import('./Crossword').then((m) => ({ default: m.Crossword })));
const Sudoku = lazy(() => import('./Sudoku').then((m) => ({ default: m.SudokuGame })));
const Tiles = lazy(() => import('./Tiles').then((m) => ({ default: m.Tiles })));
const Mines = lazy(() => import('./Mines').then((m) => ({ default: m.Mines })));
const SnakeGame = lazy(() => import('./Snake').then((m) => ({ default: m.SnakeGame })));
const PLAY: Record<Game, React.ComponentType> = { noughts: Noughts, snake: SnakeGame, numbers: Numbers, wordle: Wordle, crossword: Crossword, sudoku: Sudoku, tiles: Tiles, mines: Mines };

export function GamesScene({ problem: { game } }: { problem: GameQuery }) {
  const ask = useAsk();
  if (game === 'menu')
    return (
      <AnswerLayout>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.values(GAMES).map((g) => (
            <button key={g.ask} type="button" onClick={() => ask(g.ask)} className="rounded-3xl border border-line bg-surface/80 p-5 text-left backdrop-blur hover:border-accent/50">
              <span className="block text-lg font-semibold">{g.name}</span>
              <span className="mt-1 block text-sm text-muted">{g.about}</span>
            </button>
          ))}
        </div>
      </AnswerLayout>
    );
  const Play = PLAY[game];
  return (
    <AnswerLayout>
      <Suspense><Play key={game} /></Suspense>
      <div className="flex justify-center"><Button size="sm" variant="ghost" onClick={() => ask('games')}>More games</Button></div>
    </AnswerLayout>
  );
}
