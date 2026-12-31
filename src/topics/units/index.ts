import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { UnitError, readUnits } from './logic/units';
import type { Conversion } from './logic/units';

const UnitsScene = lazyScene(() => import('./components/UnitsScene'), 'UnitsScene');

/** Length, weight, volume, temperature, speed, area, time, data and energy. */
export const units: TopicModule<Conversion> = {
  id: 'units',
  name: 'Units',
  live: true,
  examples: [{ input: 'unit converter' }, { input: '5 miles in km' }, { input: '72 F to C' }, { input: '5 ft 11 in cm' }, { input: '11 stone in kg' }, { input: '60 mph in m/s' }, { input: '3.5 GB in MB' }, { input: 'how many pints in 2 litres' }, { input: '250 grams' }],
  recognise(input) {
    try {
      const problem = readUnits(input);
      return problem && { problem, badge: problem.from.kind };
    } catch (e) {
      if (e instanceof UnitError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: UnitsScene,
};
