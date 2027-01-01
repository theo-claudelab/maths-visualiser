import { storedList } from '@/core/stored';
import type { Sheet } from './sheet';

export const sheets = storedList<Sheet>('sheets', []);
/** A name nobody else has: "Budget", then "Budget 2". */
export function freeName(name: string, taken: string[]): string {
  const has = (n: string) => taken.some((t) => t.toLowerCase() === n.toLowerCase());
  for (let i = 1; ; i++) {
    const n = i === 1 ? name : `${name} ${i}`;
    if (!has(n)) return n;
  }
}
export const saveSheet = (s: Sheet) => sheets.set(sheets.get().some((x) => x.id === s.id) ? sheets.get().map((x) => (x.id === s.id ? s : x)) : [s, ...sheets.get()].slice(0, 60));
export function newSheet(name: string, lines: string[]): Sheet {
  const s = { id: crypto.randomUUID(), name: freeName(name, sheets.get().map((x) => x.name)), lines, at: Date.now() };
  saveSheet(s);
  return s;
}
