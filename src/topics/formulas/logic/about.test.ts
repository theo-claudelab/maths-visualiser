import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { fields, questionFrom, readAbout } from './about';
import { EQUATIONS } from './equations';
import type { FormulaProblem } from './solve';
import { equationTex } from './solve';

describe('a quantity on its own', () => {
  it.each(['force', 'force equation', 'formula for density', 'how do I find the pressure', 'net force', 'velocity', 'equation for momentum', 'force 50 N', 'mass 5 kg', 'speed 20 m/s', 'the voltage is 12 V'])('%s', (q) => {
    const r = route(q, topics);
    expect(r.kind === 'match' && r.module.id).toBe('equations');
  });
  it.each(['time', 'length', 'mass', 'area', 'volume', 'power of attorney', 'what is density', 'force majeure', 'mass 5 kg in lb', 'speed 60 mph in km/h', 'heart rate', 'time 5 pm', 'area 51'])('not %s', (q) => expect(readAbout(q) && route(q, topics)).not.toMatchObject({ module: { id: 'equations' } }));
  it('puts the equation for finding it first, and keeps what was given', () => {
    expect(equationTex(readAbout('force')!.equations[0])).toBe('F = m a');
    expect(readAbout('mass 1200 kg')!.given.m).toBe('1200');
    expect(readAbout('mass 5 g')!.given.m).toBe('5 g');
  });
  const TRY: Record<string, string> = { c: '4200', sc: '50000', eff: '0.5', useful: '40', total: '80', yield: '75', actualY: '12', theoryY: '16', Rf: '0.5', spot: '3', front: '6', v: '9', u: '4' };
  for (const e of EQUATIONS)
    for (const blank of fields(e))
      it(`${equationTex(e)} for ${blank}`, () => {
        const q = questionFrom(e, Object.fromEntries(fields(e).map((k) => [k, k === blank ? '' : (TRY[k] ?? '2')])))!;
        const r = route(q, topics);
        expect(r.kind === 'match' ? r.module.id : r.kind, q).not.toBe('error');
        const p = (r as { problem: FormulaProblem }).problem;
        expect(p.equation && equationTex(p.equation), q).toBe(equationTex(e));
        expect(p.target, q).toBe(blank);
      });
});
describe('messages for things in words', () => {
  const said = (q: string) => { const r = route(q, topics); return r.kind === 'error' ? r.message : r.kind; };
  it.each(['my dog is 5 years old', '5 dogs and 3 cats', 'distance from 5 to'])('%s', (q) => expect(said(q)).toMatch(/can't answer that one yet/));
  it('says what to add', () => {
    expect(said('solve')).toBe('Solve what? Add the rest, like “3x − 5 = 10”.');
    expect(said('factor')).toMatch(/^Factor what\? Add the rest, like “factor /);
    expect(said('3x + 1 5')).not.toMatch(/examples/);
  });
});
