import { expect, it } from 'vitest';
import { inAmerica, placeName, readDanger, readQuakes, readWarnings } from './quakes';

it.each([['recent earthquakes', 'quakes', null], ['earthquakes near San Francisco', 'quakes', 'san francisco'], ['was there an earthquake just now', 'quakes', null], ['earthquakes', 'quakes', null], ['weather warnings', 'warnings', null], ['tornado warning', 'warnings', null], ['weather alerts in Oklahoma City', 'warnings', 'oklahoma city'], ['storms near me', 'warnings', null]])('%s', (q, about, place) => expect(readDanger(q)).toEqual({ about, place }));
it.each(['earthquake', 'what causes earthquakes', '1906 earthquake', 'storm', 'hurricane'])('leaves %s alone', (q) => expect(readDanger(q)).toBeNull());
it('reads earthquakes, and not quarry blasts', () => {
  const f = (type: string, mag: number | null, time: number) => ({ id: `${type}${time}`, properties: { mag, place: null, time, url: 'https://evil.example/', tsunami: 0, felt: null, type }, geometry: { coordinates: [-120, 35, 9] as [number, number, number] } });
  const q = readQuakes({ features: [f('earthquake', 4.44, 1), f('quarry blast', 3, 2), f('earthquake', null, 3), f('earthquake', 5, 4)] });
  expect(q.map((x) => x.size)).toEqual([5, 4.4]);
  expect(q[0]).toMatchObject({ lat: 35, lon: -120, url: 'https://earthquake.usgs.gov/' });
});
it('gives distances in miles in America', () => {
  expect(placeName('17 km SW of Toms Place, CA', false)).toBe('11 mi SW of Toms Place, CA');
  expect(placeName('17 km SW of Toms Place, CA', true)).toBe('17 km SW of Toms Place, CA');
});
it('puts the worst warnings first and drops ones that are over', () => {
  const now = Date.parse('2027-02-03T12:00:00Z');
  const a = (event: string, severity: string, ends: string) => ({ id: event, properties: { event, severity, areaDesc: 'Here; There', ends, expires: ends, description: 'One\ntwo.\n\nThree', instruction: null }, geometry: { type: 'Polygon', coordinates: [[[-97, 35], [-96, 35], [-96, 36]]] } });
  const w = readWarnings({ features: [a('Wind Advisory', 'Moderate', '2027-02-04T00:00:00Z'), a('Tornado Watch', 'Extreme', '2027-02-04T00:00:00Z'), a('Tornado Warning', 'Extreme', '2027-02-04T00:00:00Z'), a('Heat Advisory', 'Severe', '2027-02-01T00:00:00Z')] }, now);
  expect(w.map((x) => x.event)).toEqual(['Tornado Warning', 'Tornado Watch', 'Wind Advisory']);
  expect(w[0]).toMatchObject({ what: 'One two.\n\nThree', where: 'Here, There', shapes: [[[35, -97], [35, -96], [36, -96]]] });
});
it('knows where its warnings cover', () => {
  expect(inAmerica({ latitude: 34, longitude: -118 })).toBe(true);
  expect(inAmerica({ latitude: 21.3, longitude: -157.8 })).toBe(true);
  expect(inAmerica({ latitude: 51.5, longitude: -0.1 })).toBe(false);
});
