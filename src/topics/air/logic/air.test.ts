import { expect, it } from 'vitest';
import { AIR, UV, along, bandOf, readAir, readAirAt } from './air';

it.each([['air quality', 'air', null], ['air quality in Los Angeles', 'air', 'los angeles'], ["what's the air quality today", 'air', null], ['uv index', 'uv', null], ['uv tomorrow in miami', 'uv', 'miami'], ['pollen count', 'pollen', null], ['Denver air quality', 'air', 'denver'], ['do I need sunscreen', 'uv', null]])('%s', (q, about, place) => expect(readAir(q)).toEqual({ about, place }));
it.each(['air', 'what is air pollution caused by', 'pollen grain', 'uv light'])('not %s', (q) => expect(readAir(q)).toBeNull());
it('names the number', () => {
  expect(['Good', 'Moderate', 'Unhealthy for some', 'Hazardous']).toEqual([50, 51, 149.6, 400].map((v) => bandOf(AIR, v).name).slice(0, 3).concat(bandOf(AIR, 400).name));
  expect(bandOf(UV, 6).name).toBe('High');
  expect(along(AIR, 0)).toBe(0);
  expect(along(AIR, 9999)).toBe(1);
});
it('copes with what is not measured', () => {
  const raw = { timezone: 'America/Denver', current: { time: '2027-02-03T10:15', us_aqi: 42, pm2_5: 8.1, grass_pollen: null, uv_index: 3.2 }, hourly: { time: ['2027-02-03T09:00', '2027-02-03T10:00'], us_aqi: [40, null], uv_index: [1, 3] } };
  expect(readAirAt({} as never, raw as never)).toMatchObject({ now: 42, uv: 3.2, start: 1, pollen: [], parts: [{ value: 8.1 }], hours: [{ air: 40 }, { air: null }] });
});
