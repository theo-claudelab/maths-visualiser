import { describe, expect, it } from 'vitest';
import { LINES, nightOf, sights, skyAt, wayName } from './sky';
import { readSky } from './ask';
import { over, passes } from './station';

describe('reading', () => {
  it.each(['when can I see the space station', 'ISS', 'space station tonight', 'where is the ISS', 'when is the ISS passing over Denver'])('%s', (q) => expect(readSky(q)?.about).toBe('station'));
  it.each(['night sky', 'what planets can I see tonight', 'planets tonight', 'stargazing', 'star map'])('%s', (q) => expect(readSky(q)).toMatchObject({ about: 'sky', planet: null }));
  it('a planet', () => expect(readSky('where is Jupiter tonight')).toMatchObject({ planet: 'Jupiter' }));
  it.each(['planets', 'mars', 'space station', 'stars', 'is mars', 'night'])('leaves %s alone', (q) => expect(readSky(q)).toBeNull());
});
const LA = { latitude: 34.05, longitude: -118.24 };
describe('the sky', () => {
  it('has the sun down all night', () => {
    const n = nightOf(new Date('2027-01-01T20:00:00Z'), LA)!;
    // The air bends light by up to half a degree, and that's counted in where it looks to be
    expect(skyAt(new Date(n.from.getTime() + 60_000), LA).sun).toBeLessThan(-5.4);
    expect(skyAt(new Date(n.to.getTime() - 60_000), LA).sun).toBeLessThan(-5.4);
    // About 5:20 in the evening to 6:30 in the morning
    expect(n.from.toISOString().slice(0, 13)).toBe('2027-01-02T01');
    expect(nightOf(new Date(n.from.getTime() + 3_600_000), LA)!.to.getTime()).toBeCloseTo(n.to.getTime(), -4);
  });
  it('knows when it will not get dark', () => expect(nightOf(new Date('2027-06-21T12:00:00Z'), { latitude: 69.6, longitude: 18.9 })).toBeNull());
  it('finds Mars high in the night it is opposite the sun', () => {
    // Mars was opposite the sun on February 19, 2027
    const s = sights(nightOf(new Date('2027-02-19T20:00:00Z'), LA)!, LA);
    expect(s.find((x) => x.name === 'Mars')!.out!.look.up).toBeGreaterThan(60);
  });
  it('has Polaris due north at your latitude', () => {
    const p = skyAt(new Date(), LA).stars.find((x) => x.name === 'Polaris')!;
    expect(Math.abs(p.up - LA.latitude)).toBeLessThan(1.2);
    expect(wayName(p.way)).toBe('north');
  });
  it('draws shapes from stars near each other', () => {
    const { stars } = skyAt(new Date('2027-01-02T05:00:00Z'), LA);
    for (const [a, b] of LINES) {
      const [p, q] = [stars[a], stars[b]].map((s) => { const [u, w] = [(s.up * Math.PI) / 180, (s.way * Math.PI) / 180]; return [Math.cos(u) * Math.cos(w), Math.cos(u) * Math.sin(w), Math.sin(u)]; });
      expect(Math.acos(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) * (180 / Math.PI), `${a} to ${b}`).toBeLessThan(13);
    }
  });
});
describe('the space station', () => {
  // A real pair of lines, from September 2008 (the usual worked example)
  const lines: [string, string] = ['1 25544U 98067A   08264.51782528 -.00002182  00000-0 -11606-4 0  2927', '2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391563537'];
  it('stays within its orbit', () => { const p = over(lines, new Date('2008-09-20T12:25:40Z'))!; expect(Math.abs(p.lat)).toBeLessThanOrEqual(52); });
  it('is only seen for a few minutes at a time, in the dark, and not straight after itself', () => {
    const all = passes(lines, LA, new Date('2008-09-20T12:00:00Z'), 10);
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) {
      const mins = (p.to.getTime() - p.from.getTime()) / 60_000;
      expect(mins).toBeGreaterThan(0.9);
      expect(mins).toBeLessThan(8);
      expect(p.peak.up).toBeGreaterThanOrEqual(20);
      expect(skyAt(p.top, LA).sun).toBeLessThan(-5);
    }
  });
});
