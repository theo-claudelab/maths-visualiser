import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readChance } from './logic/chance';
import type { ChanceQuery } from './logic/chance';

const ChanceScene = lazyScene(() => import('./components/ChanceScene'), 'ChanceScene');

/** Coins, dice, random numbers and picking for you. */
export const chance: TopicModule<ChanceQuery> = {
  id: 'chance',
  name: 'Random',
  live: true,
  examples: [{ input: 'flip a coin' }, { input: 'roll a dice' }, { input: 'roll 3d6' }, { input: 'random number 1 to 100' }, { input: 'spin the wheel' }, { input: 'password generator' }, { input: 'pick pizza, tacos or sushi' }],
  recognise(input) {
    const problem = readChance(input);
    return problem && { problem, badge: 'Random' };
  },
  Scene: ChanceScene,
};
