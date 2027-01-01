import { describe, expect, it } from 'vitest';
import { apart, fit, lasts, pickSights, pickTown, readMaps, splitRegion, unpack, wording } from './maps';

describe('reading', () => {
  it.each([
    ['directions from Boston to New York', 'boston', 'new york', 'car'],
    ['how far is Chicago from Detroit', 'detroit', 'chicago', 'car'],
    ['how far is it from Dallas to Austin', 'dallas', 'austin', 'car'],
    ['how long to drive from Miami to Orlando', 'miami', 'orlando', 'car'],
    ['how long does it take to drive from Miami to Orlando', 'miami', 'orlando', 'car'],
    ['distance between Paris and Rome', 'paris', 'rome', 'car'],
    ['walk from Central Park to Times Square', 'central park', 'times square', 'foot'],
    ['Seattle to Portland by bike', 'seattle', 'portland', 'bike'],
    ['directions to the Eiffel Tower', null, 'the eiffel tower', 'car'],
    ['how do I get to Boston', null, 'boston', 'car'],
    ['how far is Tokyo', null, 'tokyo', 'car'],
  ])('%s', (q, from, to, by) => expect(readMaps(q)).toEqual({ kind: 'route', from, to, by }));
  it.each([
    ['map of Paris', { kind: 'place', text: 'paris' }],
    ['where is Tokyo', { kind: 'place', text: 'tokyo' }],
    ['things to do in Rome', { kind: 'sights', text: 'rome' }],
    ['landmarks near me', { kind: 'sights', text: null }],
    ['coffee near me', { kind: 'nearby', what: 'coffee', where: null }],
    ['nearest gas station', { kind: 'nearby', what: 'gas station', where: null }],
    ['restaurants in Chicago', { kind: 'nearby', what: 'restaurants', where: 'chicago' }],
  ])('%s', (q, want) => expect(readMaps(q)).toEqual(want));
  it.each(['how far is the moon', 'how far is the sun from earth', 'distance from (1, 2) to (3, 4)', 'round to the nearest hundred', 'where is the mitochondria', 'map', 'distance', 'weather near me', '5 miles to km', 'map of the world', '3 to 5', 'distance between x and y'])('leaves %s alone', (q) => expect(readMaps(q)).toBeNull());
});
it('tells towns with one name apart', () => {
  expect(splitRegion('portland, or')).toEqual({ name: 'portland', region: 'Oregon' });
  expect(splitRegion('portland maine')).toEqual({ name: 'portland', region: 'Maine' });
  expect(splitRegion('new york')).toEqual({ name: 'new york', region: null });
  const hits = [{ name: 'Portland', admin1: 'Oregon', country: 'United States', latitude: 45, longitude: -122 }, { name: 'Portland', admin1: 'Maine', country: 'United States', latitude: 43, longitude: -70 }];
  expect(pickTown(hits, 'portland', 'Maine')?.latitude).toBe(43);
  expect(pickTown(hits, 'portland', null)?.latitude).toBe(45);
  expect(pickTown([{ name: 'Central Parker', latitude: 1, longitude: 1 }], 'central park', null)).toBeUndefined();
});
it('measures', () => {
  expect(apart({ lat: 40.71, lon: -74.01 }, { lat: 34.05, lon: -118.24 })).toBeCloseTo(2446, -1);
  expect([lasts(222), lasts(12.4), lasts(60), lasts(1500)]).toEqual(['3 hr 42 min', '12 min', '1 hr', '1 day 1 hr']);
});
it('unpacks a line', () => expect(unpack('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]));
it('words the steps', () => {
  expect(wording({ name: 'Main St', maneuver: { type: 'turn', modifier: 'left' } })).toBe('Turn left onto Main St');
  expect(wording({ name: '', ref: 'I 95', maneuver: { type: 'merge', modifier: 'slight left' } })).toBe('Merge onto I 95');
  expect(wording({ name: '', destinations: 'I 95 North: New Haven, Boston', maneuver: { type: 'on ramp', modifier: 'right' } })).toBe('Take the ramp toward New Haven');
});
it('fits the view', () => expect(fit([[40.7, -74], [42.36, -71.06]], 360, 340).z).toBe(6));
it('picks what is worth seeing', () => {
  const p = (title: string, description: string, length: number) => ({ title, description, length, fullurl: '', thumbnail: { source: 'x' }, coordinates: [{ lat: 1, lon: 1 }] });
  expect(pickSights([p('Small chapel', 'Church', 900), p('Colosseum', 'Ancient amphitheater', 90_000), p('Rome', 'Capital city of Italy', 200_000)]).map((s) => s.title)).toEqual(['Colosseum', 'Small chapel']);
});
