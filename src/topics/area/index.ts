import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { TopicInputError } from '@/core/topic';
import { AreaError, readArea, solveArea } from './logic/area';
import type { AreaSolution } from './logic/area';

const AreaScene = lazyScene(() => import('./components/AreaScene'), 'AreaScene');

const BADGE = { area: 'Area', perimeter: 'Perimeter', arc: 'Arc length', volume: 'Volume', surface: 'Surface area', curved: 'Surface area' } as const;

/** Area and perimeter of 2D shapes (circles and sectors too), and volume and surface area of solids. */
export const area: TopicModule<AreaSolution> = {
  id: 'area',
  name: 'Area & volume',
  examples: [
    { input: 'area of a circle with radius 5 cm' },
    { input: 'area of a trapezoid parallel sides 3 and 5 height 4' },
    { input: 'circumference of a circle diameter 8' },
    { input: 'sector radius 6 cm angle 60°' },
    { input: 'volume of a cylinder radius 3 height 10' },
    { input: 'surface area of a cone r = 3, h = 4' },
    { input: 'volume of a sphere radius 6 in terms of π' },
    { input: 'surface area of a rectangular prism 2cm by 3cm by 4cm' },
  ],
  recognise(input) {
    try {
      if (!readArea(input)) return null;
      const problem = solveArea(input);
      return { problem, badge: BADGE[problem.measure] };
    } catch (e) {
      if (e instanceof AreaError) throw new TopicInputError(e.message);
      throw e;
    }
  },
  Scene: AreaScene,
};
