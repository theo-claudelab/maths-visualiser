import { describe, expect, it } from 'vitest';
import { checkArea, readArea, solveArea, vTex } from './area';

const solve = (s: string) => {
  const r = solveArea(s);
  return [vTex(r.value), r.rounded];
};

describe('working out', () => {
  it.each([
    ['area of a circle with radius 5 cm', '25\\pi', '78.5'],
    ['circumference of a circle diameter 8', '8\\pi', '25.1'],
    ['area of a circle diameter 10', '25\\pi', '78.5'],
    ['area of a rectangle 5 by 3', '15', '15'],
    ['perimeter of a rectangle 5cm by 3cm', '16', '16'],
    ['area of a triangle base 6 height 4', '12', '12'],
    ['area of a trapezium parallel sides 3 and 5 height 4', '16', '16'],
    ['trapezium a=3 b=5 h=4', '16', '16'],
    ['parallelogram base 7 height 3', '21', '21'],
    ['square side 4 perimeter', '16', '16'],
    ['perimeter of a triangle with sides 3, 4 and 5', '12', '12'],
    ['semicircle radius 4 perimeter', '4\\pi + 8', '20.6'],
    ['sector radius 6 angle 60', '6\\pi', '18.8'],
    ['arc length of a sector radius 6 and angle 60°', '2\\pi', '6.3'],
    ['volume of a cylinder radius 3 height 10', '90\\pi', '282.7'],
    ['volume of a cylinder diameter 6 height 5', '45\\pi', '141.4'],
    ['surface area of a cylinder r=3 h=10', '78\\pi', '245.0'],
    ['volume of a cone radius 3 height 4', '12\\pi', '37.7'],
    ['surface area of a cone r = 3, h = 4', '24\\pi', '75.4'],
    ['curved surface area of a cone radius 5 slant height 13', '65\\pi', '204.2'],
    ['volume of a sphere radius 6', '288\\pi', '904.8'],
    ['surface area of a sphere r=2.5', '25\\pi', '78.5'],
    ['hemisphere radius 3 volume', '18\\pi', '56.5'],
    ['cuboid 2 x 3 x 4', '24', '24'],
    ['surface area of a cuboid 2cm by 3cm by 4cm', '52', '52'],
    ['cube side 5 surface area', '150', '150'],
    ['prism cross-section area 12 cm length 10', '120', '120'],
    ['square based pyramid side 6 height 4', '48', '48'],
    ['volume of a sphere radius 3 to 2 dp', '36\\pi', '113.10'],
    ['area of a circle radius 7 to 3 sf', '49\\pi', '154'],
    ['volume of a sphere radius 1', '\\frac{4}{3}\\pi', '4.2'],
  ])('%s', (s, exact, rounded) => expect(solve(s)).toEqual([exact, rounded]));

  it('halves a diameter first', () => expect(solveArea('area of a circle diameter 10').steps[0].title).toMatch(/Halve the diameter/));
  it('finds a cone slant height with Pythagoras', () => expect(solveArea('surface area of a cone r = 3, h = 4').steps[0].title).toMatch(/slant height/));
  it('gives π answers when asked', () => expect(solveArea('volume of a sphere radius 6 in terms of π').answer).toBe('V = 288\\pi \\text{ units}^3'));
  it('uses units', () => expect(solveArea('area of a circle with radius 5 cm').answer).toBe('A = 25\\pi \\approx 78.5\\text{ cm}^2'));
  it('asks for missing lengths', () => expect(() => solveArea('area of a circle')).toThrow(/radius/));
  it.each(['complete the square x^2 + 6x + 5', 'triangle a=5 b=7 C=40° area', 'rectangle with sides x + 2 and 3', 'simplify √72', '3x - 5 = 10', 'round 3.14159 to 2 dp', "pascal's triangle"])('leaves %s alone', (s) => expect(readArea(s)).toBeNull());
});

describe('checking', () => {
  const circle = solveArea('area of a circle with radius 5 cm');
  it.each([
    ['78.5', 'correct'],
    ['78.54', 'correct'],
    ['78.5 cm²', 'correct'],
    ['25π', 'correct'],
    ['25pi', 'correct'],
    ['78.4', 'partial'],
    ['314.2', 'incorrect'],
    ['abc', 'invalid'],
  ])('%s → %s', (a, status) => expect(checkArea(a, circle).status).toBe(status));
  it('spots a diameter used as the radius', () => expect(checkArea('314.2', solveArea('area of a circle diameter 10')).message).toMatch(/diameter/));
  it('spots a forgotten half', () => expect(checkArea('24', solveArea('area of a triangle base 6 height 4')).message).toMatch(/halve/));
  it('reads π answers with fractions', () => expect(checkArea('4π/3', solveArea('volume of a sphere radius 1')).status).toBe('correct'));
});
