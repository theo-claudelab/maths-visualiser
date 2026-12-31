import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readGame } from './logic/games';
import type { GameQuery } from './logic/games';

const GamesScene = lazyScene(() => import('./components/GamesScene'), 'GamesScene');
const NAMES = { menu: 'Games', noughts: 'Tic-tac-toe', snake: 'Snake Plus', wordle: 'Daily word', numbers: 'Daily numbers' } as const;

/** Quick games. */
export const games: TopicModule<GameQuery> = {
  id: 'games',
  name: 'Games',
  live: true,
  examples: [{ input: 'games' }, { input: 'wordle' }, { input: 'tic tac toe' }, { input: 'snake' }, { input: 'daily number puzzle' }],
  recognise(input) {
    const problem = readGame(input);
    return problem && { problem, badge: NAMES[problem.game] };
  },
  Scene: GamesScene,
};
