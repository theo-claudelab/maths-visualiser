import { useAsk } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button } from '@/core/ui/primitives';
import { GAMES } from '../logic/games';
import type { Game, GameQuery } from '../logic/games';
import { Noughts } from './Noughts';
import { Numbers } from './Numbers';
import { SnakeGame } from './SnakeGame';

const PLAY: Record<Game, () => React.ReactNode> = { noughts: Noughts, snake: SnakeGame, numbers: Numbers };

export function GamesScene({ problem: { game } }: { problem: GameQuery }) {
  const ask = useAsk();
  if (game === 'menu')
    return (
      <AnswerLayout>
        <div className="grid gap-3 sm:grid-cols-3">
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
      <Play key={game} />
      <div className="flex justify-center"><Button size="sm" variant="ghost" onClick={() => ask('games')}>More games</Button></div>
    </AnswerLayout>
  );
}
