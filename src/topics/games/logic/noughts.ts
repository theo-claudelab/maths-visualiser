export type Mark = 'X' | 'O';
export type Board = (Mark | null)[];
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const winner = (b: Board): { mark: Mark; line: number[] } | null => {
  for (const line of LINES) {
    const m = b[line[0]];
    if (m && line.every((i) => b[i] === m)) return { mark: m, line };
  }
  return null;
};
export const free = (b: Board) => b.flatMap((m, i) => (m ? [] : [i]));
export const turn = (b: Board): Mark => (free(b).length % 2 ? 'X' : 'O');

export const put = (b: Board, at: number, m: Mark): Board => b.map((x, i) => (i === at ? m : x));

/** How a position turns out if both play perfectly: 1 a win for `me`, 0 a draw, −1 a loss (sooner counts for more). */
function value(b: Board, me: Mark, depth: number): number {
  const w = winner(b);
  if (w) return w.mark === me ? 10 - depth : depth - 10;
  const moves = free(b);
  if (!moves.length) return 0;
  const who = turn(b);
  const all = moves.map((i) => value(put(b, i, who), me, depth + 1));
  return who === me ? Math.max(...all) : Math.min(...all);
}
export type Level = 'easy' | 'medium' | 'hard';
/** The computer's move. Hard never loses; the others slip up some of the time. */
export function reply(b: Board, level: Level, rand: () => number = Math.random): number {
  const moves = free(b);
  if (rand() < { easy: 0.75, medium: 0.3, hard: 0 }[level]) return moves[Math.floor(rand() * moves.length)];
  const me = turn(b);
  const scores = moves.map((i) => value(put(b, i, me), me, 0));
  const best = Math.max(...scores);
  const good = moves.filter((_, k) => scores[k] === best);
  return good[Math.floor(rand() * good.length)];
}
