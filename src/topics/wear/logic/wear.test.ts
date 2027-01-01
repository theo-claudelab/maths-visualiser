import { describe, expect, it } from 'vitest';
import { rainText } from '@/topics/day/logic/day';
import type { Weather } from '@/topics/weather/logic/weather';
import { dress, readWear, verdict } from './wear';

const weather = (temp: number | ((h: number) => number), more: (h: number) => Partial<Weather['hours'][number]> = () => ({}), start = 8): Weather => ({
  at: { name: 'X' } as Weather['at'], now: {} as Weather['now'], start,
  hours: Array.from({ length: 48 }, (_, i) => { const h = i % 24; const t = typeof temp === 'number' ? temp : temp(h); return { time: `2027-02-0${i < 24 ? 3 : 4}T${String(h).padStart(2, '0')}:00`, temp: t, feels: t, rain: 0, wind: 5, code: 0, day: h > 6 && h < 19, ...more(h) }; }),
  days: ['2027-02-03', '2027-02-04'].map((date) => ({ date, uv: 2 })) as Weather['days'],
});
describe('dressing', () => {
  it.each([[28, 'tshirt', 'shorts', 'none'], [18, 'long', 'pants', 'none'], [13, 'hoodie', 'pants', 'none'], [7, 'jacket', 'pants', 'none'], [0, 'coat', 'pants', 'beanie'], [-12, 'puffer', 'warm', 'beanie']])('at %s°C', (t, top, legs, hat) => expect(dress(weather(t), 0, 0)).toMatchObject({ top, legs, hat }));
  it('goes by how easily you get cold', () => { expect(dress(weather(13), 0, -4).top).toBe('jacket'); expect(dress(weather(13), 0, 4).top).toBe('long'); });
  it('looks at the hours still to come', () => expect(dress(weather((h) => (h < 12 ? 25 : 8), undefined, 15), 0, 0).top).toBe('jacket'));
  it('takes an umbrella for rain and boots for snow', () => {
    const rain = dress(weather(15, (h) => (h === 16 ? { rain: 80, code: 61 } : {})), 0, 0);
    expect(rain).toMatchObject({ rain: 'yes', rainAt: '2027-02-03T16:00' });
    expect(verdict(rain, 'umbrella')).toMatch(/^Yes/);
    expect(dress(weather(-2, () => ({ rain: 80, code: 73 })), 1, 0)).toMatchObject({ snow: true, boots: true, rain: 'no' });
  });
});
it('reads the question', () => {
  expect(readWear('what should I wear')).toEqual({ day: 0, place: null, about: null });
  expect(readWear('what should I wear tomorrow in Chicago')).toEqual({ day: 1, place: 'chicago', about: null });
  expect(readWear('do I need a jacket')).toMatchObject({ about: 'coat' });
  expect(readWear('do I need an umbrella tomorrow?')).toMatchObject({ about: 'umbrella', day: 1 });
  expect(readWear('should I bring a charger')).toBeNull();
});
it('says when it will rain', () => {
  const at = (t: string) => `${Number(t.slice(11, 13))}:00`;
  expect(rainText(weather(10), at)).toBeNull();
  expect(rainText(weather(10, (h) => (h >= 15 && h < 18 ? { rain: 80, code: 61 } : {})), at)).toBe('Rain likely from about 15:00 to 18:00');
  expect(rainText(weather(10, (h) => (h < 11 ? { rain: 80, code: 61 } : {})), at)).toBe('Rain until about 11:00');
});
