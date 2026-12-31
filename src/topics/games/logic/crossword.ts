import { CLUES, GRIDS } from './crosswords';

export interface Entry { n: number; across: boolean; cells: number[]; word: string; clue: string }
export interface Crossword { size: number; /** '' for a black square. */ letters: string[]; numbers: (number | null)[]; entries: Entry[] }

/** Numbered from a grid like "##rug/#tone/…". */
export function lay(grid: string): Crossword {
  const rows = grid.split('/');
  const size = rows.length;
  const letters = rows.flatMap((r) => [...r].map((c) => (c === '#' ? '' : c)));
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= size || y >= size ? '' : letters[y * size + x]);
  const numbers: (number | null)[] = [];
  const entries: Entry[] = [];
  let n = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const starts = [[1, 0], [0, 1]].map(([a, b]) => !!at(x, y) && !at(x - a, y - b) && !!at(x + a, y + b));
      numbers.push(starts.some(Boolean) ? ++n : null);
      starts.forEach((s, k) => {
        if (!s) return;
        const [a, b] = k ? [0, 1] : [1, 0];
        const cells: number[] = [];
        for (let i = 0; at(x + a * i, y + b * i); i++) cells.push((y + b * i) * size + x + a * i);
        const word = cells.map((c) => letters[c]).join('');
        entries.push({ n, across: !k, cells, word, clue: CLUES[word] });
      });
    }
  return { size, letters, numbers, entries: [...entries.filter((e) => e.across), ...entries.filter((e) => !e.across)] };
}
export const crosswordOf = (day: number) => lay(GRIDS[((day % GRIDS.length) + GRIDS.length) % GRIDS.length]);
