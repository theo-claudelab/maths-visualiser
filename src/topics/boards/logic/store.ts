import { readCode } from '@/core/sync/code';
import { storedList } from '@/core/stored';
import { freeName } from '@/topics/sheets/logic/store';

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

export type BoardQuery = { kind: 'list' } | { kind: 'open'; code: string } | { kind: 'new'; name: string };
export function readBoardQuery(input: string, mine = boards.get()): BoardQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:join )?(?:shared )?board:? ([\w -]{20,26})$/i.exec(s);
  const code = m && readCode(m[1]);
  if (code) return { kind: 'open', code };
  if (/^(?:(?:my|our|new|make a|start a|shared|live|create a) )*(?:shared )?boards?$/i.test(s) && !/^(?:board|live board)$/i.test(s)) return { kind: 'list' };
  const named = /^(?:open |my |our |the )*(.{1,40}?) board$/i.exec(s)?.[1] ?? /^(?:new |shared )?board:? (.{1,40})$/i.exec(s)?.[1];
  if (!named) return null;
  const b = mine.find((x) => x.name.toLowerCase() === named.toLowerCase());
  if (b) return { kind: 'open', code: b.code };
  return /^(?:family|team|house|home|trip|class|party|roommates?|work|group|friends?|vacation|holiday|wedding|club|study group|game night|road trip|band|dorm|office)$/i.test(named) ? { kind: 'new', name: named[0].toUpperCase() + named.slice(1) } : null;
}
