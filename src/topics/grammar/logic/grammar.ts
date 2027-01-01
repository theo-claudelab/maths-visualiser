import { PAIRS, PLURALS, VERBS } from './data';

export type GrammarQuery =
  | { kind: 'pair'; i: number }
  | { kind: 'verb'; verb: string; past: string; done: string; regular: boolean }
  | { kind: 'plural'; word: string; many: string; note?: string }
  | { kind: 'syllables'; words: { word: string; n: number }[] }
  | { kind: 'haiku'; lines: string[] }
  | { kind: 'reading'; text: string };

/** Words the rules below get wrong. */
const ODD: Record<string, number> = { the: 1, every: 2, evening: 2, different: 3, people: 2, something: 2, sometimes: 2, somewhere: 2, someone: 2, lonely: 2, area: 3, idea: 3, being: 2, seeing: 2, quiet: 2, poem: 2, poet: 2, poetry: 3, science: 2, lion: 2, giant: 2, diary: 3, create: 2, created: 3, real: 1, really: 2, ocean: 2, business: 2, chocolate: 3, family: 3, camera: 3, favorite: 3, beautiful: 3, hour: 1, our: 1, fire: 1, world: 1, girl: 1, rhythm: 2, recipe: 3, karate: 3, cafe: 2, café: 2, apostrophe: 4, catastrophe: 4, simile: 3, safety: 2, therefore: 2, forever: 3, homework: 2, lovely: 2, movement: 2, purely: 2, careful: 2, moonlight: 2, maybe: 2, whale: 1, queue: 1, eye: 1, eyes: 1, are: 1, were: 1, one: 1, once: 1, haiku: 2, museum: 3, radio: 3, video: 3, piano: 3, violin: 3, onomatopoeia: 6, supercalifragilisticexpialidocious: 14, refrigerator: 5, makes: 1, hopeful: 2, useful: 2, grateful: 2, wednesday: 2, usually: 4, actually: 4, going: 2, doing: 2, usual: 3, equal: 2, dial: 2, trial: 2, riot: 2, naive: 2, cooperate: 4, coincidence: 4, reality: 4, theater: 3, theatre: 3, orange: 2, banana: 3, antidisestablishmentarianism: 11, squirrel: 2, temperature: 4, vegetable: 4, comfortable: 4, interesting: 4, february: 4, library: 3, mischievous: 3, mosquito: 3, heroes: 2, echoes: 2, goes: 1, does: 1, shoes: 1, toes: 1, tired: 1, hundred: 2, naked: 2, wicked: 2, sacred: 2 };
export function syllablesIn(raw: string): number {
  const w = raw.toLowerCase().replace(/[^a-zà-ÿ']/g, '').replace(/'s$/, 's');
  if (!w) return 0;
  const bare = w.replace(/'/g, '');
  if (ODD[bare]) return ODD[bare];
  if (bare.endsWith('s') && ODD[bare.slice(0, -1)] && !/(?:[sxz]|ch|sh|ce|ge)s$/.test(bare)) return ODD[bare.slice(0, -1)];
  let t = bare.replace(/(?:[^laeiouyr]|[aeiouy]r)es$/, (x) => (/^(?:[sxzcg])es$/.test(x) ? x : 's')).replace(/(?<![td])ed$/, 'd').replace(/([^aeiouyl])e$/, '$1').replace(/([aeiouy])le$/, '$1l').replace(/e(ly|ful|less|ness|ment)$/, '$1').replace(/^y/, '');
  // Vowels side by side that are said apart
  const extra = (t.match(/i(?:a(?!l$|n$|g)|o(?!n|us)|u)|[aeiou]ing|(?<=[^cgtsqx])ious|(?<=[^cgtsx])i(?:al|an)$|eo(?=[a-z]{2})|ua(?=[lt])|uou|ism$|[^aeiou]n't$/g) ?? []).length;
  t = t.replace(/qu/g, 'q');
  return Math.max(1, (t.match(/[aeiouyà-ÿ]+/g) ?? []).length + extra);
}
export const countLine = (line: string) => (line.match(/[\p{L}'’-]+/gu) ?? []).flatMap((w) => w.split('-')).reduce((n, w) => n + syllablesIn(w.replace(/’/g, "'")), 0);

export function pastOf(verb: string): { past: string; done: string; regular: boolean } {
  const odd = VERBS.find(([b]) => b === verb);
  if (odd) return { past: odd[1].replace('/', ' or '), done: odd[2].replace('/', ' or '), regular: false };
  const doubles = /^(?:[^aeiou]*[aeiou][bdgklmnprtv]|.*(?:fer|mit|cur|gret|pel|trol))$/.test(verb) && !/(?:offer|suffer|differ|[wxy])$/.test(verb);
  const past = /e$/.test(verb) ? `${verb}d` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ied` : doubles ? `${verb}${verb.at(-1)}ed` : `${verb}ed`;
  return { past, done: past, regular: true };
}
export function pluralOf(word: string): [string, string?] {
  const known = PLURALS[word];
  if (known) return known;
  if (/[^aeiou]y$/.test(word)) return [`${word.slice(0, -1)}ies`];
  return [/(?:s|x|z|ch|sh)$/.test(word) ? `${word}es` : `${word}s`];
}

/** Flesch-Kincaid, and the rest of what makes writing easy or hard going. */
export function readingLevel(text: string) {
  const words = text.match(/[\p{L}'’-]+/gu) ?? [];
  const sentences = Math.max(1, (text.match(/[.!?]+(?=\s|$)/g) ?? []).length + (/[.!?]["”']?\s*$/.test(text) ? 0 : 1));
  const syllables = words.reduce((n, w) => n + syllablesIn(w), 0);
  const per = words.length / sentences;
  const each = syllables / Math.max(1, words.length);
  const longest = (text.match(/[^.!?]+/g) ?? []).map((s) => s.trim()).sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length)[0] ?? '';
  return { words: words.length, sentences, per, each, grade: Math.max(0, 0.39 * per + 11.8 * each - 15.59), ease: Math.max(0, Math.min(100, 206.835 - 1.015 * per - 84.6 * each)), longest };
}

const PAIR = new Map(PAIRS.flatMap((p, i) => p.words.flatMap((a) => p.words.filter((b) => b !== a).map((b) => [`${a} ${b}`, i] as const))));
export function readGrammar(input: string): GrammarQuery | null {
  const s = input.trim().toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ');
  const t = s.replace(/[?!]+$/, '').replace(/(?<!\b[ie]\.[eg])\.$/, '');
  const ws = t.replace(/^(?:what(?:'s| is) the |the )?difference between |^when (?:do (?:i|you) |to )use |^(?:is it|should i use) /, '');
  const pair = /^(.+?)(?:,? (?:vs\.?|versus|or|and)|,|\/) ?(.+?)(?:,? (?:or|and|vs\.?) .+|, .+)?$/.exec(ws);
  if (pair && !/^(?:i and me|good and well|to and two)$/.test(ws)) { const i = PAIR.get(`${pair[1]} ${pair[2]}`) ?? PAIR.get(`${pair[1]} ${pair[2].replace(/,.*/, '')}`); if (i !== undefined) return { kind: 'pair', i }; }
  let m = /^(?:what(?:'s| is) )?(?:the )?(?:simple )?(?:past(?: tense)?|past participle) (?:of|for) (?:to )?([a-z]{2,})$/.exec(t) ?? /^([a-z]{2,}) (?:in (?:the )?)?past tense$/.exec(t);
  if (m) return { kind: 'verb', verb: m[1], ...pastOf(m[1]) };
  m = /^(?:what(?:'s| is) )?(?:the )?plural (?:form )?(?:of|for) (?:an? )?([a-z][a-z -]+)$/.exec(t);
  if (m) { const [many, note] = pluralOf(m[1]); return { kind: 'plural', word: m[1], many, note }; }
  m = /^(?:how many )?syllables? (?:are )?(?:there )?(?:in|of|for)? ?(?:the word )?(.+)$/.exec(t) ?? /^(?:count )?(?:the )?syllables in (.+)$/.exec(t);
  if (m) { const words = (m[1].match(/[\p{L}'-]+/gu) ?? []).map((word) => ({ word, n: syllablesIn(word) })); return words.length ? { kind: 'syllables', words } : null; }
  const h = /^(?:is this a haiku|haiku(?: checker| check)?|check (?:my |this )?haiku)(?:\?|:)?(?: |$)(.*)$/i.exec(input.trim().replace(/\s+/g, ' '));
  if (h && (h[1] || /^(?:haiku check|check|is this)/i.test(input.trim()))) return { kind: 'haiku', lines: h[1] ? h[1].split(/\s*[/|]\s*/).slice(0, 3) : [] };
  const r = /^(?:reading (?:level|age|ease|grade)|readability)(?: (?:of|checker|test))?:?(?: |$)([\s\S]*)$/i.exec(input.trim());
  return r ? { kind: 'reading', text: r[1] } : null;
}
