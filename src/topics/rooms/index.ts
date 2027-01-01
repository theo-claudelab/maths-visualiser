import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readRoom } from './logic/room';
import type { RoomQuery } from './logic/room';

/** Solving and playing with other people, live. */
export const rooms: TopicModule<RoomQuery> = {
  id: 'rooms',
  name: 'Live rooms',
  live: true,
  examples: [{ input: 'live room' }, { input: 'play with friends' }, { input: 'study together' }, { input: 'live quiz' }, { input: 'live quiz on biology' }],
  recognise(input) {
    const problem = readRoom(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/RoomsScene'), 'RoomsScene'),
};
