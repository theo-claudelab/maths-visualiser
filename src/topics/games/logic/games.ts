export type Game = 'noughts' | 'snake' | 'numbers' | 'wordle' | 'crossword' | 'sudoku' | 'mines' | 'tiles';
export interface GameQuery {
  game: Game | 'menu';
}
export const GAMES: Record<Game, { name: string; ask: string; about: string }> = {
  crossword: { name: 'Daily crossword', ask: 'crossword', about: 'A small one, new every day.' },
  numbers: { name: 'Daily numbers', ask: 'daily number puzzle', about: 'Six numbers, one target. A new one every day.' },
  noughts: { name: 'Tic-tac-toe', ask: 'tic tac toe', about: 'Against the computer, or a friend.' },
  wordle: { name: 'Daily word', ask: 'wordle', about: 'Five letters, six guesses. A new one every day.' },
  sudoku: { name: 'Sudoku', ask: 'sudoku', about: 'One a day, or as many as you like, easy to hard.' },
  tiles: { name: '2048', ask: '2048', about: 'Slide the tiles and join them up.' },
  mines: { name: 'Minesweeper', ask: 'minesweeper', about: 'Clear the field without hitting a mine.' },
  snake: { name: 'Snake Plus', ask: 'snake', about: 'Modes, unlocks, and a daily challenge.' },
};

export function readGame(input: string): GameQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/[\s-]+/g, ' ').replace(/^(?:play|start) (?:a |the )?(?:game of )?/, '');
  if (/^(?:quick |mini )?games?$/.test(s)) return { game: 'menu' };
  if (/^(?:noughts (?:and|&|n) crosses|tic ?tac ?toe|xs? and os?)(?: game)?$/.test(s)) return { game: 'noughts' };
  if (/^snake(?: ?(?:plus|\+))?(?: game)?$/.test(s)) return { game: 'snake' };
  if (/^(?:(?:the |today'?s )?(?:daily )?wordle|(?:the |today'?s )?(?:daily|today'?s) word(?: (?:game|puzzle))?|word (?:game|puzzle)|guess the word)(?: game)?$/.test(s)) return { game: 'wordle' };
  if (/^(?:(?:the |today'?s )?(?:daily|today'?s) (?:number(?:s)? ?(?:puzzle|game)?|puzzle|maths? puzzle|game)|numbers? (?:puzzle|game|round)|puzzle)$/.test(s)) return { game: 'numbers' };
  if (/^(?:(?:the |today'?s |daily |mini )*crossword(?: puzzle)?)$/.test(s)) return { game: 'crossword' };
  if (/^(?:(?:the |today'?s |daily |easy |hard )*su ?doku(?: puzzle)?)$/.test(s)) return { game: 'sudoku' };
  if (/^(?:2048|join the tiles)(?: game)?$/.test(s)) return { game: 'tiles' };
  if (/^(?:mine ?sweeper|mines)(?: game)?$/.test(s)) return { game: 'mines' };
  return null;
}
