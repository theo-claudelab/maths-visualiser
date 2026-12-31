import { describe, expect, it } from 'vitest';
import { lay } from './crossword';
import { CLUES, GRIDS } from './crosswords';
import { readGame } from './games';
import { around, count, flag, lost, newField, openAt, won } from './mines';
import { answers, clashes, makeSudoku } from './sudoku';
import { slide, start, stuck } from './tiles';
import type { Board } from './tiles';

const seeded = (k: number) => () => (k = (k * 16807) % 2147483647) / 2147483647;
describe('2048', () => {
  const board = (g: number[]): Board => ({ tiles: g.flatMap((value, at) => (value ? [{ id: at + 1, value, at }] : [])), next: 99, score: 0 });
  const values = (b: Board) => Array.from({ length: 16 }, (_, i) => b.tiles.find((t) => t.at === i)?.value ?? 0);
  it('joins pairs once each', () => {
    const b = slide(board([2, 2, 2, 2, 4, 0, 4, 8, 0, 0, 0, 0, 0, 0, 0, 0]), 'left');
    expect(values(b).slice(0, 8)).toEqual([4, 4, 0, 0, 8, 8, 0, 0]);
    expect(b.score).toBe(16);
    expect(values(slide(board([2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 'right')).slice(0, 4)).toEqual([0, 0, 2, 4]);
    expect(values(slide(board([2, 0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]), 'down')).filter((_, i) => i % 4 === 0)).toEqual([0, 0, 4, 4]);
  });
  it('knows when nothing can move', () => {
    const full = board([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]);
    expect(stuck(full)).toBe(true);
    expect(slide(full, 'left')).toBe(full);
    expect(start(seeded(3)).tiles).toHaveLength(2);
  });
});
describe('minesweeper', () => {
  it('never starts on a mine, and can be won', () => {
    for (let s = 1; s < 40; s++) {
      let f = openAt(newField('medium'), 30, seeded(s));
      expect(f.at).toHaveLength(26);
      expect(count(f, 30)).toBe(0);
      expect(around(f, 30).every((k) => f.open.includes(k))).toBe(true);
      for (let i = 0; i < f.w * f.h; i++) if (!f.at.includes(i) && !f.open.includes(i)) f = openAt(f, i);
      expect(won(f)).toBe(true);
    }
  });
  it('keeps flagged squares shut, and opens around a finished number', () => {
    let f = { ...openAt(newField('easy'), 0, seeded(5)), at: [2], mines: 1, open: [1], flags: [] as number[] };
    expect(openAt(f, 1)).toBe(f);
    f = flag(f, 2) as typeof f;
    expect(openAt(f, 2)).toBe(f);
    expect(openAt(f, 1).open.length).toBeGreaterThan(5);
    expect(lost(openAt({ ...f, flags: [] }, 2))).toBe(true);
  });
});
describe('sudoku', () => {
  it.each(['easy', 'medium', 'hard'] as const)('%s ones have exactly one answer', (level) => {
    for (let s = 1; s < 6; s++) {
      const { puzzle, answer } = makeSudoku(level, seeded(s * 7));
      expect(answers(puzzle)).toBe(1);
      expect(clashes(answer).size).toBe(0);
      expect(answer.every((v) => v >= 1 && v <= 9)).toBe(true);
      expect(puzzle.every((v, i) => !v || v === answer[i])).toBe(true);
      expect(puzzle.filter(Boolean).length).toBeLessThan(level === 'easy' ? 42 : level === 'medium' ? 34 : 32);
    }
  });
});
it('has a clue for every crossword answer, and no grid or answer twice', () => {
  expect(new Set(GRIDS).size).toBe(GRIDS.length);
  for (const g of GRIDS) {
    const { entries } = lay(g);
    expect(new Set(entries.map((e) => e.word)).size, g).toBe(entries.length);
    for (const e of entries) {
      expect(e.clue, e.word).toBeTruthy();
      expect(e.clue.toLowerCase(), e.word).not.toMatch(new RegExp(`\\b${e.word}\\b`));
    }
  }
  expect(Object.keys(CLUES).length).toBeGreaterThan(200);
});
it('knows the new games by name', () => {
  expect(['2048', 'play 2048', 'minesweeper', 'sudoku', 'daily sudoku', 'crossword', 'mini crossword', "today's crossword"].map((q) => readGame(q)?.game)).toEqual(['tiles', 'tiles', 'mines', 'sudoku', 'sudoku', 'crossword', 'crossword', 'crossword']);
  expect(readGame('2048 / 2')).toBeNull();
});
