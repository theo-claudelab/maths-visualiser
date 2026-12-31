export type Game = 'noughts' | 'snake' | 'numbers' | 'wordle';
export interface GameQuery {
  game: Game | 'menu';
}
export const GAMES: Record<Game, { name: string; ask: string; about: string }> = {
  numbers: { name: 'Daily numbers', ask: 'daily number puzzle', about: 'Six numbers, one target. A new one every day.' },
  noughts: { name: 'Tic-tac-toe', ask: 'tic tac toe', about: 'Against the computer, or a friend.' },
  wordle: { name: 'Daily word', ask: 'wordle', about: 'Five letters, six guesses. A new one every day.' },
  snake: { name: 'Snake Plus', ask: 'snake', about: 'Modes, unlocks, and a daily challenge.' },
};

export function readGame(input: string): GameQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/[\s-]+/g, ' ').replace(/^(?:play|start) (?:a |the )?(?:game of )?/, '');
  if (/^(?:quick |mini )?games?$/.test(s)) return { game: 'menu' };
  if (/^(?:noughts (?:and|&|n) crosses|tic ?tac ?toe|xs? and os?)(?: game)?$/.test(s)) return { game: 'noughts' };
  if (/^snake(?: ?(?:plus|\+))?(?: game)?$/.test(s)) return { game: 'snake' };
  if (/^(?:(?:the |today'?s )?(?:daily )?wordle|(?:the |today'?s )?(?:daily|today'?s) word(?: (?:game|puzzle))?|word (?:game|puzzle)|guess the word)(?: game)?$/.test(s)) return { game: 'wordle' };
  if (/^(?:(?:the |today'?s )?(?:daily|today'?s) (?:number(?:s)? ?(?:puzzle|game)?|puzzle|maths? puzzle|game)|numbers? (?:puzzle|game|round)|puzzle)$/.test(s)) return { game: 'numbers' };
  return null;
}
