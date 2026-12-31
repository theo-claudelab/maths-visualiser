import { describe, expect, it } from 'vitest';
import { convert, readUnits, rule, ticks, tidy } from './units';

const answer = (s: string) => {
  const c = readUnits(s);
  return c?.to ? `${tidy(convert(c.value, c.from, c.to))} ${c.to.id}` : c && 'all';
};
describe('units', () => {
  it.each([
    ['5 miles in km', '8.04672 km'], ['72 F to C', '22.2222 °C'], ['-40 c in f', '-40 °F'], ['0 kelvin in c', '-273.15 °C'], ['100°C to °F', '212 °F'],
    ['5 ft 11 in cm', '180.34 cm'], ['5\'11" in cm', '180.34 cm'], ['5 foot 11 inches in m', '1.8034 m'],
    ['how many pints in 2 litres', '4.22675 pt'], ['how many cups in 2 liters', '8.45351 cup'], ['1 gallon in quarts', '4 qt'], ['1 UK pint in ml', '568.261 ml'], ['how many km are there in a mile', '1.60934 km'], ['11 stone in kg', '69.8532 kg'],
    ['60 mph in m/s', '26.8224 m/s'], ['3.5 GB in MB', '3,500 MB'], ['1,000 m in km', '1 km'], ['2 acres in m2', '8,093.71 m²'], ['5 m in cm', '500 cm'], ['12 in in cm', '30.48 cm'],
  ])('%s = %s', (q, a) => expect(answer(q)).toBe(a));
  it('shows them all until there is a target', () => {
    for (const s of ['250 grams', '5 miles', '5 miles in', '5 miles in k', '5 miles in kilo', '5 ft 11']) expect(answer(s), s).toBe('all');
  });
  it('explains a mismatch', () => expect(() => readUnits('5 miles in kg')).toThrow('Length'.toLowerCase()));
  it.each(['5m', '3 g', '12:18', '3 pens cost £4', '5 miles in a day out', '10 minutes ago', '5'])('leaves %s alone', (s) => expect(readUnits(s)).toBeNull());
  it('rules and rulers', () => {
    expect(rule(readUnits('5 miles in km')!.from, readUnits('5 miles in km')!.to!)).toBe('1 mi = 1.60934 km');
    expect(ticks(0, 6.75)).toEqual([0, 2, 4, 6]);
  });
  it('writes very big and small numbers in standard form', () => {
    expect(tidy(9.4607e18)).toBe('9.461 × 10¹⁸');
    expect(tidy(1.5e-9)).toBe('1.5 × 10⁻⁹');
  });
});
