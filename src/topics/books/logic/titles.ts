/** Books, and other ways of typing them. What's in each is in data.ts, which waits until it's needed. */
export const TITLES: Record<string, string[]> = {
  romeo: ['Romeo and Juliet'], hamlet: ['Hamlet'], macbeth: ['Macbeth'], dream: ["A Midsummer Night's Dream"], othello: ['Othello'], caesar: ['Julius Caesar'],
  gatsby: ['The Great Gatsby', 'Gatsby'], mockingbird: ['To Kill a Mockingbird', 'TKAM'], mice: ['Of Mice and Men'], flies: ['Lord of the Flies', 'LOTF'], '1984': ['1984', 'Nineteen Eighty-Four'], farm: ['Animal Farm'], fahrenheit: ['Fahrenheit 451'], catcher: ['The Catcher in the Rye', 'Catcher in the Rye'],
  frankenstein: ['Frankenstein'], pride: ['Pride and Prejudice'], eyre: ['Jane Eyre'], wuthering: ['Wuthering Heights'], carol: ['A Christmas Carol'], jekyll: ['Jekyll and Hyde', 'The Strange Case of Dr Jekyll and Mr Hyde', 'Dr Jekyll and Mr Hyde'], scarlet: ['The Scarlet Letter'], crucible: ['The Crucible'], salesman: ['Death of a Salesman'], inspector: ['An Inspector Calls'], raisin: ['A Raisin in the Sun'], odyssey: ['The Odyssey'], beowulf: ['Beowulf'], huck: ['Adventures of Huckleberry Finn', 'Huckleberry Finn', 'Huck Finn'], apart: ['Things Fall Apart'], night: ['Night by Elie Wiesel', 'Night'], giver: ['The Giver'], outsiders: ['The Outsiders'],
};
export type Section = 'summary' | 'themes' | 'characters' | 'quotes';
export interface BookQuery { id: string; title: string; section: Section }
const plain = (s: string) => s.toLowerCase().replace(/[’'.,]/g, '').replace(/^the /, '').replace(/\s+/g, ' ').trim();
const INDEX = new Map(Object.entries(TITLES).flatMap(([id, names]) => names.map((n) => [plain(n), { id, title: names[0].replace(/ by .*/, '') }] as const)));
const KEY: [RegExp, Section][] = [[/theme|motif|symbol/, 'themes'], [/character/, 'characters'], [/quote|quotation/, 'quotes'], [/summar|plot|about|happens|study guide|sparknotes/, 'summary']];

export function readBook(input: string): BookQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m =
    /^(?:what (?:are|is) the |give me (?:a |the )?|main |key |important |a )*(?:main |key |important |plot )*(themes?|symbols?|characters?|quotes?|quotations?|summary|plot|study guide)(?: summary)? (?:of|in|from|for|to) (.+)$/.exec(s) ??
    /^(what is|what happens in) (.+?)(?: about)?$/.exec(s) ??
    /^(summari[sz]e) (.+)$/.exec(s);
  const after = /^(.+?) (themes?|symbols?|characters?|quotes?|quotations?|(?:plot )?summary|plot|study guide|sparknotes)$/.exec(s);
  const [name, what] = m && (!/^what is$/.test(m[1]) || / about$/.test(s)) ? [m[2], m[1]] : after ? [after[1], after[2]] : [null, ''];
  const book = name && INDEX.get(plain(name));
  return book ? { ...book, section: KEY.find(([re]) => re.test(what))?.[1] ?? 'summary' } : null;
}
