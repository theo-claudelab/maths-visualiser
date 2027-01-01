import { describe, expect, it } from 'vitest';
import { pieces } from './snake-draw';
import { TALL, WIDE, newSnake, step, turn } from './snake';

const { cols: COLS, rows: ROWS } = WIDE;

describe('snake', () => {
  it('grows and scores when it eats', () => {
    const s = newSnake();
    for (let i = 0; i < 7; i++) expect(step(s)).toBe('moved');
    expect(step(s, () => 0)).toBe('ate');
    expect([s.score, s.cells.length, s.cells[0].fed, s.apple]).toEqual([1, 4, true, { x: 0, y: 0 }]);
  });
  it('gets one step to turn away from a wall', () => {
    const s = newSnake();
    s.apple = { x: 0, y: 0 };
    for (let i = 0; i < 12; i++) step(s);
    expect(step(s)).toBe('waiting');
    turn(s, 'up');
    expect(step(s)).toBe('moved');
    for (let i = 0; i < 6; i++) step(s);
    expect(step(s)).toBe('waiting');
    expect(step(s)).toBe('over');
    expect(s.over).toBe('crashed');
  });
  it("won't turn back on itself, and remembers quick turns", () => {
    const s = newSnake();
    expect(turn(s, 'left')).toBe(false);
    expect([turn(s, 'up'), turn(s, 'left'), turn(s, 'right')]).toEqual([true, true, false]);
    step(s);
    step(s);
    expect(s.cells.slice(0, 3)).toEqual([{ x: 3, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 7 }]);
  });
  it('can follow its own tail', () => {
    const s = newSnake();
    s.cells = [{ x: 4, y: 7 }, { x: 4, y: 8 }, { x: 5, y: 8 }, { x: 5, y: 7 }];
    s.dir = 'up';
    turn(s, 'right');
    expect(step(s)).toBe('moved');
  });
  it('comes back on the other side when the edges are open', () => {
    const s = newSnake(true);
    s.apple = { x: 0, y: 0 };
    for (let i = 0; i < 13; i++) step(s);
    expect(s.cells[0]).toEqual({ x: 0, y: 7 });
    // Drawn leaving one side and arriving on the other, never streaking across the board
    for (const p of [0, 0.3, 0.8, 1]) for (const line of pieces(s, p)) for (let i = 1; i < line.length; i++) expect(Math.abs(line[i][0] - line[i - 1][0])).toBeLessThanOrEqual(1);
    expect(pieces(s, 0.5).map((l) => l.at(-1)![0])).toEqual([17, 0]);
  });
  it('stops as won when there is nowhere left for food', () => {
    const s = newSnake();
    const all = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => ({ x: y % 2 ? COLS - 1 - x : x, y }))).flat();
    s.apple = all[0];
    s.cells = all.slice(1);
    s.dir = 'left';
    expect(step(s)).toBe('ate');
    expect(s.over).toBe('won');
  });
  it('has an upright board for phones', () => {
    const s = newSnake(false, TALL);
    for (let i = 0; i < 4; i++) step(s);
    expect([s.score, s.cells[0].x]).toEqual([1, 8]);
    step(s), step(s);
    expect(step(s)).toBe('waiting');
  });
});
