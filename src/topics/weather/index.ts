import { lazyScene } from '@/core/lazyScene';
import type { TopicModule } from '@/core/topic';
import { readWeather } from './logic/weather';
import type { WeatherQuery } from './logic/weather';

const WeatherScene = lazyScene(() => import('./components/WeatherScene'), 'WeatherScene');

/** The weather here or anywhere: now, the next day, and the week. */
export const weather: TopicModule<WeatherQuery> = {
  id: 'weather',
  name: 'Weather',
  live: true,
  examples: [{ input: 'weather' }, { input: 'weather in Paris' }, { input: 'forecast for Edinburgh' }, { input: 'sunset in Sydney' }, { input: 'New York' }],
  recognise(input) {
    const problem = readWeather(input);
    return problem && { problem };
  },
  Scene: WeatherScene,
};
