export type Game = 'noughts' | 'snake' | 'numbers';
export interface GameQuery {
  game: Game | 'menu';
}
export const GAMES: Record<Game, { name: string; ask: string; about: string }> = {
  numbers: { name: 'Daily numbers', ask: 'daily number puzzle', about: 'Six numbers, one target. A new one every day.' },
  noughts: { name: 'Noughts and crosses', ask: 'noughts and crosses', about: 'Against the computer, or a friend.' },
  snake: { name: 'Snake', ask: 'snake', about: 'Eat, grow, and mind the walls.' },
};

export function readGame(input: string): GameQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/[\s-]+/g, ' ').replace(/^(?:play|start) (?:a |the )?(?:game of )?/, '');
  if (/^(?:quick |mini )?games?$/.test(s)) return { game: 'menu' };
  if (/^(?:noughts (?:and|&|n) crosses|tic ?tac ?toe|xs? and os?)(?: game)?$/.test(s)) return { game: 'noughts' };
  if (/^snake(?: game)?$/.test(s)) return { game: 'snake' };
  if (/^(?:(?:the |today'?s )?(?:daily|today'?s) (?:number(?:s)? ?(?:puzzle|game)?|puzzle|maths puzzle|game)|numbers? (?:puzzle|game|round)|puzzle)$/.test(s)) return { game: 'numbers' };
  return null;
}
