import type { TopicModule } from '@/core/topic';
import { WeatherScene } from './components/WeatherScene';
import { readWeather } from './logic/weather';
import type { WeatherQuery } from './logic/weather';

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
