import { describe, expect, it } from 'vitest';
import { frac } from '@/core/math/fraction';
import {
  autoViewport,
  checkPoints,
  integerPoints,
  intersection,
  lineInViewport,
  parseHalfPlane,
  pointLatex,
  regionPolygon,
  satisfies,
  sideOfLine,
  solveGraphical,
} from './graphical';

const hp = parseHalfPlane;
const P = (x: number, y: number) => ({ x: frac(x), y: frac(y) });
const vp = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 };

describe('parseHalfPlane', () => {
  it('parses and describes the boundary', () => {
    const h = hp('y > 2x + 1');
    expect(h.boundaryLatex).toBe('y = 2x + 1');
    expect(sideOfLine(h)).toBe('above');
    expect(sideOfLine(hp('x <= 3'))).toBe('left');
    expect(sideOfLine(hp('2x + 3y <= 12'))).toBe('below');
    expect(sideOfLine(hp('-y < x'))).toBe('above');
  });
  it('rejects bad input', () => {
    expect(() => hp('y = 2x')).toThrow(/equation/);
    expect(() => hp('z > 2')).toThrow(/only x and y/);
    expect(() => hp('y > x^2')).toThrow(/not linear/);
    expect(() => hp('1 < y < 3')).toThrow(/exactly one/);
  });
});

describe('satisfies', () => {
  it('respects strict vs inclusive boundaries exactly', () => {
    expect(satisfies(hp('y > 2x + 1'), P(0, 1))).toBe(false);
    expect(satisfies(hp('y >= 2x + 1'), P(0, 1))).toBe(true);
    expect(satisfies(hp('y > 2x + 1'), P(0, 2))).toBe(true);
    expect(satisfies(hp('x + y < 1/3'), { x: frac('1/6'), y: frac('1/6') })).toBe(false);
  });
});

describe('regions', () => {
  const hps = [hp('y > 1'), hp('x >= 0'), hp('y <= 4 - x')];
  it('finds the triangle where regions overlap', () => {
    const poly = regionPolygon(hps, vp);
    const pts = poly.map(pointLatex).sort();
    expect(pts).toEqual(['(0, 1)', '(0, 4)', '(3, 1)'].sort());
  });
  it('lists integer points, excluding dashed boundaries', () => {
    const pts = integerPoints(hps, vp).map(pointLatex);
    expect(pts).toEqual(['(0, 2)', '(0, 3)', '(0, 4)', '(1, 2)', '(1, 3)', '(2, 2)']);
  });
  it('solves with steps and visuals in sync', () => {
    const s = solveGraphical(hps, vp);
    expect(s.steps).toHaveLength(s.visuals.length);
    expect(s.bounded).toBe(true);
    expect(s.points).toHaveLength(6);
    expect(s.steps[0].explanation).toMatch(/dashed/);
    expect(s.steps[2].explanation).toMatch(/solid/);
    expect(s.steps.at(-1)?.title).toMatch(/Integer points/);
  });
  it('tests a different point when the line passes through the origin', () => {
    const s = solveGraphical([hp('y < 2x')], vp);
    expect(s.steps[1].explanation).toMatch(/\(1, 0\)/);
    expect(s.steps[1].title).toBe('Shade below the line');
    expect(solveGraphical([hp('x > 1')], vp).steps[1].title).toBe('Shade to the right of the line');
  });
  it('recognises unbounded regions', () => {
    expect(solveGraphical([hp('y > x')], vp).bounded).toBe(false);
  });
});

describe('geometry helpers', () => {
  it('intersects lines exactly', () => {
    const p = intersection(hp('y = 2x + 1'.replace('=', '>')), hp('x + y < 3'));
    expect(pointLatex(p!)).toBe('(\\frac{2}{3}, \\frac{7}{3})');
    expect(intersection(hp('y > x'), hp('y < x + 2'))).toBeNull();
  });
  it('clips lines to the viewport', () => {
    const seg = lineInViewport(hp('y > 2x + 1'), vp)!;
    expect(seg.map(pointLatex)).toEqual(['(-3, -5)', '(2, 5)']);
    expect(lineInViewport(hp('x > 9'), vp)).toBeNull();
  });
  it('chooses a square viewport that includes the key points', () => {
    const v = autoViewport([hp('2x + 3y <= 12')]);
    expect(v.xMax - v.xMin).toBe(v.yMax - v.yMin);
    expect(v.xMin).toBeLessThanOrEqual(0);
    expect(v.xMax).toBeGreaterThanOrEqual(6);
    expect(v.yMax).toBeGreaterThanOrEqual(4);
  });
});

describe('checkPoints', () => {
  const hps = [hp('y > 1'), hp('x >= 0'), hp('y <= 4 - x')];
  const s = solveGraphical(hps, vp);
  it('marks point lists', () => {
    expect(checkPoints('(0,2), (0,3), (0,4), (1,2), (1,3), (2,2)', hps, s).status).toBe('correct');
    expect(checkPoints('(0,2) (1,2)', hps, s).status).toBe('partial');
    expect(checkPoints('(0,1)', hps, s).status).toBe('incorrect');
    expect(checkPoints('0,1', hps, s).status).toBe('invalid');
  });
});
