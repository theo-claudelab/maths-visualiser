import { lazyScene } from '@/core/lazyScene';
import { by, uk } from '@/core/region';
import type { TopicModule } from '@/core/topic';
import { readKitchen } from './logic/kitchen';
import type { Kitchen } from './logic/kitchen';
import { readSleep } from './logic/sleep';
import type { Sleep } from './logic/sleep';
import { readTrip } from './logic/trip';
import type { Trip } from './logic/trip';

/** A cup of flour isn't the same weight as a cup of sugar, so this has to know which. */
export const kitchen: TopicModule<Kitchen> = {
  id: 'kitchen',
  name: 'Kitchen',
  live: true,
  examples: ['2 cups of flour in grams', '1/2 cup butter in tablespoons', '100 g of sugar in cups', 'kitchen converter'].map((input) => ({ input })),
  recognise(input) {
    const problem = readKitchen(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/KitchenScene'), 'KitchenScene'),
};
/** When to go to bed so that the alarm doesn't catch you fast asleep. */
export const sleep: TopicModule<Sleep> = {
  id: 'sleep',
  name: 'Sleep',
  live: true,
  examples: ['wake up at 6:30 am', 'sleep calculator', 'when should I wake up'].map((input) => ({ input })),
  recognise(input) {
    const problem = readSleep(input);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/SleepScene'), 'SleepScene'),
};
export const trip: TopicModule<Trip> = {
  id: 'trip',
  name: 'Trip cost',
  live: true,
  examples: [by('gas cost for 300 miles at 28 mpg', 'petrol cost for 200 miles at 40 mpg'), 'trip cost calculator'].map((input) => ({ input })),
  recognise(input) {
    const problem = readTrip(input, uk);
    return problem && { problem };
  },
  Scene: lazyScene(() => import('./components/TripScene'), 'TripScene'),
};
