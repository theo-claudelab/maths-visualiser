import { describe, expect, it, vi } from 'vitest';

// The region is chosen as the page loads, so the British half of everything is tested in a file of its own
vi.hoisted(() => {
  const kept: Record<string, string> = { region: 'uk' };
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), removeItem: () => {} }, configurable: true });
});
const { route } = await import('./core/router');
const { topics } = await import('./topics');
const { british, britishQuestion, uk } = await import('./core/region');

const problem = (q: string) => {
  const r = route(q, topics);
  return r.kind === 'match' ? { id: r.module.id, ...(r.problem as Record<string, any>) } : { id: r.kind };
};
/** Every string inside something. */
const strings = (x: unknown): string[] => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype ? Object.values(x).flatMap(strings) : []);

describe('with British chosen', () => {
  it('is on', () => expect(uk).toBe(true));
  for (const t of topics)
    for (const ex of t.examples)
      it(`${t.id}: ${ex.input}`, () => {
        const r = route(ex.input, topics);
        expect(r.kind === 'match' ? r.module.id : r.kind === 'error' ? `error: ${r.message}` : r.kind).toBe(t.id);
      });

  it.each([
    ['5 pints in ml', { id: 'units' }],
    ['3/4/2027', { id: 'dates', date: new Date(2027, 3, 3) }],
    ["mother's day 2027", { id: 'dates', date: new Date(2027, 2, 7) }],
    ['holidays', { id: 'holidays', where: 'england' }],
    ['federal holidays', { id: 'holidays', where: 'us' }],
  ])('%s', (q, want) => expect(problem(q)).toMatchObject(want));

  it('writes lines as y = mx + c', () => {
    const all = strings(problem('gradient 3 through (2, 5)')).join('\n');
    expect(all).toContain('mx + c');
    expect(all).not.toMatch(/mx \+ b/);
  });
  it('uses s and u in physics', () => {
    const all = strings(problem('initial speed 5 m/s, acceleration 2 m/s², distance 36 m, find the final speed')).join('\n');
    expect(all).toContain('v^2 - u^2 = 2as');
  });
});

describe('american to british', () => {
  it.each([
    ['Expand the parentheses, then combine like terms.', 'Expand the brackets, then combine like terms.'],
    ['Factor out the greatest common factor.', 'Take out the highest common factor.'],
    ['Every factor of 12', 'Every factor of 12'],
    ['Look for a common factor.', 'Look for a common factor.'],
    ['Factor $x^2 + 5x$', 'Factorise $x^2 + 5x$'],
    ['The slope is 3', 'The gradient is 3'],
    ['Write it in scientific notation.', 'Write it in standard form.'],
    ['Use the Pythagorean theorem', "Use Pythagoras' theorem"],
    ['GCF', 'HCF'],
    ['Colors', 'Colours'],
    ['5 meters', '5 metres'],
    ['speedometer', 'speedometer'],
    ['math', 'maths'],
  ])('%s', (us, uk) => expect(british(us)).toBe(uk));
  it.each([
    ['solve v = u + at for t', 'make t the subject of v = u + at'],
    ['days between March 1 and June 25', 'days between 1 March and 25 June'],
    ['what day was July 20, 1969', 'what day was 20 July 1969'],
    ['20% off $60', '20% off £60'],
  ])('%s', (us, uk) => expect(britishQuestion(us)).toBe(uk));
});
