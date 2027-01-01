import { readCode } from '@/core/sync/code';
import { by } from '@/core/region';
import { storedList } from '@/core/stored';
import type { LeagueId } from '@/topics/sports/logic/sports';
import { freeName } from '@/topics/sheets/logic/store';

/** The league people mean by the sport. */
const GAMES: Record<string, LeagueId> = { nfl: 'nfl', nba: 'nba', mlb: 'mlb', nhl: 'nhl', wnba: 'wnba', mls: 'mls', 'college football': 'cfb', 'college basketball': 'cbb', basketball: 'nba', baseball: 'mlb', hockey: 'nhl', 'premier league': 'epl', 'champions league': 'ucl', soccer: by('mls', 'epl'), football: by('nfl', 'epl') };
/** The boards this device has been to, by the names they have here. */
export interface Mine { code: string; name: string }
export const boards = storedList<Mine>('boards', []);
export const boardQuestion = (name: string) => `${name} board`;
export const codeQuestion = (code: string) => `board ${code}`;
/** Keep a board, under a name no other one here has. */
export function keepBoard(code: string, name: string): string {
  const others = boards.get().filter((b) => b.code !== code);
  const n = freeName(name.replace(/\s*board$/i, '').trim() || 'Our', others.map((b) => b.name));
  const was = boards.get().find((b) => b.code === code);
  if (was?.name !== n) boards.set(was ? boards.get().map((b) => (b.code === code ? { code, name: n } : b)) : [{ code, name: n }, ...others].slice(0, 30));
  return n;
}
export const dropBoard = (code: string) => boards.set(boards.get().filter((b) => b.code !== code));

export type BoardQuery = { kind: 'list' } | { kind: 'open'; code: string } | { kind: 'new'; name: string; what?: Starter; league?: LeagueId };
export type Starter = 'split' | 'league' | 'study';
export function readBoardQuery(input: string, mine = boards.get()): BoardQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:join )?(?:shared )?board:? ([\w -]{20,26})$/i.exec(s);
  const code = m && readCode(m[1]);
  if (code) return { kind: 'open', code };
  if (/^(?:(?:my|our|new|make a|start a|shared|live|create a) )*(?:shared )?boards?$/i.test(s) && !/^(?:board|live board)$/i.test(s)) return { kind: 'list' };
  if (/^(?:split|share|track|divide) (?:the |our |some )?(?:costs?|expenses|bills|money)(?: (?:with|between) (?:my )?(?:friends|roommates|flatmates|housemates|people|everyone|us))?$|^(?:shared (?:costs|expenses|bills)|who owes (?:who|whom|what)|settle up)$/i.test(s)) return { kind: 'new', name: 'Shared costs', what: 'split' };
  const picks = /^(?:(?:my|our|make|weekly|sports?|game|score|(nfl|nba|mlb|nhl|wnba|mls|college football|college basketball|football|basketball|baseball|hockey|soccer|premier league|champions league)) )*(?:picks|pick ?['’]?em|predictions?)(?: (?:league|game|contest))?(?: with (?:my )?friends)?$/i.exec(s);
  if (picks && !/^(?:my |our |make )*(?:picks|predictions?)$/i.test(s)) return { kind: 'new', name: 'Picks', what: 'league', league: GAMES[picks[1]?.toLowerCase() ?? ''] };
  if (/^(?:study (?:with (?:my )?friends|group)|share (?:my |a |some )?(?:flashcards|deck|flashcard set)(?: with friends)?)$/i.test(s)) return { kind: 'new', name: 'Study group', what: 'study' };
  const named = /^(?:open |my |our |the )*(.{1,40}?) board$/i.exec(s)?.[1] ?? /^(?:new |shared )?board:? (.{1,40})$/i.exec(s)?.[1];
  if (!named) return null;
  const b = mine.find((x) => x.name.toLowerCase() === named.toLowerCase());
  if (b) return { kind: 'open', code: b.code };
  return /^(?:family|team|house|home|trip|class|party|roommates?|work|group|friends?|vacation|holiday|wedding|club|study group|game night|road trip|band|dorm|office)$/i.test(named) ? { kind: 'new', name: named[0].toUpperCase() + named.slice(1) } : null;
}
