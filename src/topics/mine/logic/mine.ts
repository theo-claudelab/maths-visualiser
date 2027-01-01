import { history } from '@/core/history';
import { dateOf } from '@/core/log';
import { LOCALE } from '@/core/region';
import { storedList } from '@/core/stored';
import { boards } from '@/topics/boards/logic/store';
import { lessons } from '@/topics/classes/logic/classes';
import { habits } from '@/topics/habits/logic/habits';
import { homework } from '@/topics/homework/logic/homework';
import { cookbook } from '@/topics/recipes/logic/recipes';
import { cash, spent } from '@/topics/spending/logic/spending';
import { sources } from '@/topics/citations/logic/citations';
import { deckQuestion, decks } from '@/topics/flashcards/logic/flashcards';
import { sheets } from '@/topics/sheets/logic/store';
import { shortcuts } from '@/topics/shortcuts/logic/shortcuts';
import { pinList } from '@/start/pins';

export interface Note { id: string; text: string; at: number }
export const notes = storedList<Note>('notes', []);
export const addNote = (text: string): Note => {
  const n = { id: crypto.randomUUID(), text: text.trim().slice(0, 4000), at: Date.now() };
  notes.set([n, ...notes.get()].slice(0, 500));
  return n;
};
export const saveNote = (id: string, text: string) => notes.set(text.trim() ? notes.get().map((n) => (n.id === id ? { ...n, text: text.trim().slice(0, 4000), at: Date.now() } : n)) : notes.get().filter((n) => n.id !== id));

export type MineQuery = { kind: 'notes' } | { kind: 'note'; text: string } | { kind: 'find'; text: string };
export function readMine(input: string): MineQuery | null {
  const s = input.trim().replace(/[?!]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:(?:my|open|show|see|all|new|make a|write a|take a)(?: my| a)? )?notes?$|^notepad$/i.test(s)) return { kind: 'notes' };
  if (/^(?:search |find |look through |look in )?(?:my|your own) (?:stuff|things)$/i.test(s)) return { kind: 'find', text: '' };
  const find = /^(?:search|find|look for|look up|where(?:'s| is| are)) (?:my )?(.+?) (?:in|from|on) my (?:stuff|notes|things|cards|flash ?cards|history|sheets|own stuff)$/i.exec(s) ?? /^(?:search|find in|look in|look through) my (?:stuff|notes|things|cards|flash ?cards|history|sheets) (?:for )?(.+)$/i.exec(s);
  if (find) return { kind: 'find', text: find[1] };
  const note = /^(?:(?:new |make a |take a |quick |add a )?note(?: that| to self|:| -)?|jot down|write down) (.+)$/is.exec(input.trim());
  // (Not "note names" or "note values", which are about music)
  return note && !/^(?:names?|values?|frequenc(?:y|ies)|taking)$/i.test(note[1]) ? { kind: 'note', text: note[1].trim() } : null;
}

export interface Hit { kind: 'Note' | 'Card' | 'Deck' | 'Sheet' | 'Board' | 'Shortcut' | 'Source' | 'Class' | 'Habit' | 'Homework' | 'Recipe' | 'Spent' | 'Pinned' | 'Asked before'; title: string; more?: string; /** What to put in the box to get there. */ q: string }
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[‘’]/g, "'");
const SKIP = new Set('a,an,and,the,of,in,on,to,for,is,are,my,what,how,do,does,i,it,who,when,where,was,were,with,about'.split(','));
/** Everything here that has all of the words in it, with the best first: in the title, then at the start of a word, then anywhere. */
export function findMine(text: string, most = 40, all: Hit[] = everything()): Hit[] {
  const words = fold(text).split(/[^\p{L}\d']+/u).filter((w) => w.length > 1 && !SKIP.has(w));
  if (!words.length) return [];
  const starts = (s: string, w: string) => new RegExp(`(?:^|[^\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(s);
  const scored = all.flatMap((h, i) => {
    const [title, more] = [fold(h.title), fold(h.more ?? '')];
    let score = 0;
    for (const w of words) {
      const s = starts(title, w) ? 3 : starts(more, w) ? 2 : w.length > 3 && (title.includes(w) || more.includes(w)) ? 1 : 0;
      if (!s) return [];
      score += s;
    }
    return [{ h, score: score / words.length + (h.kind === 'Asked before' ? 0 : 0.5) - i / 1e6 }];
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, most).map((x) => x.h);
}
const first = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
export function everything(): Hit[] {
  return [
    ...notes.get().map((n): Hit => ({ kind: 'Note', title: first(n.text.split('\n')[0]), more: n.text, q: 'my notes' })),
    ...decks.get().flatMap((d): Hit[] => [{ kind: 'Deck', title: d.name, q: deckQuestion(d) }, ...d.cards.map((c): Hit => ({ kind: 'Card', title: c.front, more: `${c.back} · ${d.name}`, q: deckQuestion(d) }))]),
    ...sheets.get().map((s): Hit => ({ kind: 'Sheet', title: s.name, more: s.lines.filter(Boolean).join(' · '), q: `sheet ${s.name}` })),
    ...boards.get().map((b): Hit => ({ kind: 'Board', title: b.name, q: `${b.name} board` })),
    ...shortcuts.get().map((s): Hit => ({ kind: 'Shortcut', title: s.word, more: s.does.join(' · '), q: s.word })),
    ...sources.get().filter((c) => c.title).map((c): Hit => ({ kind: 'Source', title: c.title, more: [c.authors, c.within, c.publisher, c.date].filter(Boolean).join(' · '), q: 'citations' })),
    ...lessons.get().map((l): Hit => ({ kind: 'Class', title: l.name, more: l.room, q: `when is ${l.name}` })),
    ...habits.get().map((h): Hit => ({ kind: 'Habit', title: h.name, q: 'my habits' })),
    ...homework.get().map((h): Hit => ({ kind: 'Homework', title: h.text, more: [h.klass, h.done !== null ? 'finished' : h.due !== null && `due ${dateOf(h.due).toLocaleDateString(LOCALE, { month: 'long', day: 'numeric' })}`].filter(Boolean).join(', '), q: 'my homework' })),
    ...cookbook.get().map((r): Hit => ({ kind: 'Recipe', title: r.name, q: `${r.name} recipe` })),
    ...spent.get().map((x): Hit => ({ kind: 'Spent', title: x.what, more: `${cash(x.amount)}, ${dateOf(x.day).toLocaleDateString(LOCALE, { month: 'long', day: 'numeric' })}`, q: 'my spending' })),
    ...pinList.get().map((p): Hit => ({ kind: 'Pinned', title: p.q, more: p.name, q: p.q })),
    ...history().map((h): Hit => ({ kind: 'Asked before', title: h.q, q: h.q })),
  ];
}
