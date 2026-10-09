import { describe, expect, it } from 'vitest';
import { parseExpression, parseStatement, ParseError } from './parser';
import { nodeToLatex, statementToLatex } from './latex';

const tex = (s: string) => nodeToLatex(parseExpression(s));

describe('parser', () => {
  it('parses implicit multiplication and brackets', () => {
    expect(tex('2(x + 1)')).toBe('2\\left(x + 1\\right)');
    expect(tex('3x - 5')).toBe('3x - 5');
    expect(tex('-2x+4')).toBe('-2x + 4');
    expect(tex('(x+3)/4')).toBe('\\frac{x + 3}{4}');
    expect(tex('x/2 + 1')).toBe('\\frac{x}{2} + 1');
  });

  it('keeps operator precedence', () => {
    expect(tex('2 + 3 * 4')).toBe('2 + 3 \\times 4');
    expect(tex('(2 + 3) * 4')).toBe('\\left(2 + 3\\right) \\times 4');
    expect(tex('3 - -2')).toBe('3 - \\left(-2\\right)');
  });

  it('parses relation chains and unicode symbols', () => {
    const s = parseStatement('-3 < 2x + 1 ≤ 7');
    expect(s.ops).toEqual(['<', '<=']);
    expect(s.parts).toHaveLength(3);
    expect(statementToLatex(s)).toBe('-3 < 2x + 1 \\le 7');
    expect(parseStatement('x ⩾ 2').ops).toEqual(['>=']);
    expect(parseStatement('x => 2').ops).toEqual(['>=']);
    expect(parseStatement('5 − x > 1').parts[0].type).toBe('sub');
  });

  it('gives helpful errors', () => {
    expect(() => parseStatement('2(x + 1 > 3')).toThrow(/closing bracket/);
    expect(() => parseStatement('x + > 3')).toThrow(ParseError);
    expect(() => parseStatement('x # 3')).toThrow(/symbol/);
    expect(() => parseStatement('')).toThrow(ParseError);
    expect(() => parseStatement('2 3 > x')).toThrow(/operator/);
  });
});
