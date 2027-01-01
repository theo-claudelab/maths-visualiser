import { by } from '@/core/region';

/** Words that are everywhere anyway, so using them a lot says nothing. */
const PLAIN = new Set(
  "the a an and or but of to in on at is it its was were are be been being am for with as by that this these those i you he she we they me him us them his her hers their theirs my mine your yours our ours not no nor from had has have having do does did done so if then than there here when where who whom whose which what why how can could will would shall should may might must about into out up down over under after before because while also just one two all any some more most other each every own same such only between through during until against both few it's that's don't doesn't didn't isn't wasn't aren't can't won't i'm he's she's they're we're you're there's i've".split(' '),
);
/** Words that usually say nothing, and some that say more. */
const WEAK: Record<string, string> = {
  very: 'leave it out, or find a stronger word', really: 'leave it out', just: 'leave it out', basically: 'leave it out', actually: 'leave it out', literally: 'leave it out', totally: 'leave it out', definitely: 'leave it out',
  'a lot': 'many, much or often', 'kind of': 'leave it out', 'sort of': 'leave it out', 'in order to': 'to', 'due to the fact that': 'because', 'at this point in time': 'now', things: 'say what they are', stuff: 'say what it is', good: 'useful, strong or kind', bad: 'harmful, weak or cruel', big: 'large, major or severe', nice: 'pleasant, kind or welcome', 'i think': 'just say it', 'i feel like': 'just say it', gonna: 'going to', wanna: 'want to', gotta: 'have to', kids: 'children',
};

/** Runs of text that read as one sentence, with where each starts. */
export interface Sentence { text: string; at: number; words: number }
const SHORT = /(?:\b(?:mr|mrs|ms|dr|prof|st|vs|etc|e\.g|i\.e|jr|sr|no|fig|inc|u\.s|u\.k|a\.m|p\.m|approx)|\b[A-Z])\.$/i;
const wordsIn = (s: string): string[] => s.match(/[\p{L}\p{N}]+(?:['’.,-]?[\p{L}\p{N}]+)*/gu) ?? [];
export function sentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let from = 0;
  const end = (to: number) => {
    const raw = text.slice(from, to);
    const words = wordsIn(raw).length;
    if (words) out.push({ text: raw.trim(), at: from + raw.length - raw.trimStart().length, words });
    from = to;
  };
  for (const m of text.matchAll(/[.!?…]+["'”’)\]]*(?=\s|$)|\n+/g)) {
    const to = m.index + m[0].length;
    if (m[0].startsWith('.') && SHORT.test(text.slice(from, m.index + 1)) && /^\s+\S/.test(text.slice(to)) && !/^\s*\n/.test(text.slice(to))) continue;
    end(to);
  }
  end(text.length);
  return out;
}

/** About how many beats a word has. Right most of the time, which is enough over a page. */
export function beats(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|[^dt]ed|[^laeiouy]e)$/, (m) => m[0]).replace(/^y/, '');
  return Math.max(1, (w.match(/[aeiouy]+/g) ?? []).length + (/i[ao]|[^q]u[ao]|dea$|scie|creat/.test(w.replace(/[tcsg]i[ao]/g, '')) ? 1 : 0));
}

export type Problem = 'long' | 'weak' | 'repeat' | 'starts';
/** Something to look at, with where it is. */
export interface Spot { kind: Problem; at: number; to: number }
export interface Check {
  words: number;
  sentences: number;
  /** A school grade: 8 is eighth grade. Too little writing to say gives null. */
  grade: number | null;
  /** Words in each sentence, in order. */
  lengths: number[];
  long: Sentence[];
  repeats: { word: string; times: number }[];
  weak: { word: string; times: number; try: string }[];
  /** The same word starting sentence after sentence. */
  starts: { word: string; times: number; at: number }[];
  spots: Spot[];
}
export const LONG = 30;
export function check(text: string): Check {
  const all = sentences(text);
  const found = [...text.matchAll(/[\p{L}\p{N}]+(?:['’.,-]?[\p{L}\p{N}]+)*/gu)];
  const words = found.length;
  const spots: Spot[] = [];
  const long = all.filter((s) => s.words > LONG);
  for (const s of long) spots.push({ kind: 'long', at: s.at, to: s.at + s.text.length });

  const places = new Map<string, RegExpMatchArray[]>();
  for (const m of found) {
    const k = m[0].toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
    if (k.length > 2 && !PLAIN.has(k) && !/^\d/.test(k) && !WEAK[k]) places.set(k, [...(places.get(k) ?? []), m]);
  }
  // Often for its length: a longer piece can say its main word more times
  const many = Math.max(4, Math.ceil(words / 60));
  const repeats = [...places].filter(([, v]) => v.length >= many).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 6).map(([word, v]) => ({ word, times: v.length }));
  for (const r of repeats) for (const m of places.get(r.word)!) spots.push({ kind: 'repeat', at: m.index!, to: m.index! + m[0].length });

  const weak: Check['weak'] = [];
  for (const [word, instead] of Object.entries(WEAK)) {
    const hits = [...text.matchAll(new RegExp(`(?<![\\p{L}'’-])${word}(?![\\p{L}'’-])`, 'giu'))];
    if (!hits.length) continue;
    weak.push({ word, times: hits.length, try: instead });
    for (const m of hits) spots.push({ kind: 'weak', at: m.index, to: m.index + m[0].length });
  }
  weak.sort((a, b) => b.times - a.times);

  const starts: Check['starts'] = [];
  const firsts = all.map((s) => wordsIn(s.text)[0]?.toLowerCase() ?? '');
  for (let i = 0; i < all.length; ) {
    let j = i + 1;
    while (firsts[j] === firsts[i]) j++;
    if (j - i >= 3 && firsts[i]) {
      starts.push({ word: wordsIn(all[i].text)[0], times: j - i, at: all[i].at });
      for (let k = i; k < j; k++) spots.push({ kind: 'starts', at: all[k].at, to: all[k].at + firsts[k].length });
    }
    i = j;
  }
  const beat = found.reduce((n, m) => n + beats(m[0]), 0);
  // Flesch-Kincaid: longer sentences and longer words make it harder
  const grade = words >= 30 ? Math.max(0, 0.39 * (words / all.length) + 11.8 * (beat / words) - 15.59) : null;
  return { words, sentences: all.length, grade, lengths: all.map((s) => s.words), long, repeats, weak, starts, spots };
}
/** The level in the words people use for school years. */
export function gradeName(g: number): string {
  const n = Math.round(g);
  return by<string>(n < 1 ? 'Kindergarten' : n <= 12 ? `Grade ${n}` : n <= 16 ? 'College' : 'Graduate school', n < 1 ? 'Reception' : n <= 12 ? `Year ${n + 1}` : n <= 16 ? 'University' : 'Postgraduate');
}
export const gradeNote = (g: number) => (g < 6 ? 'Very easy to read' : g < 9 ? 'Easy for most people to read' : g < 13 ? 'Right for a school essay' : g < 17 ? 'Hard going: try shorter sentences' : 'Very hard to follow: try shorter sentences');

/** The text cut up so each piece is marked one way or not at all. Small things show over a long sentence. */
export function pieces(text: string, spots: Spot[]): { text: string; long: boolean; kind: Exclude<Problem, 'long'> | null; at: number }[] {
  const cuts = [...new Set([0, text.length, ...spots.flatMap((s) => [s.at, s.to])])].sort((a, b) => a - b);
  const over = (a: number, b: number, long: boolean) => spots.find((s) => (s.kind === 'long') === long && s.at <= a && s.to >= b);
  return cuts.slice(0, -1).map((a, i) => ({ text: text.slice(a, cuts[i + 1]), at: a, long: !!over(a, cuts[i + 1], true), kind: (over(a, cuts[i + 1], false)?.kind as Exclude<Problem, 'long'>) ?? null }));
}

const ASKS = /^(?:(?:my |an? |the |open )*(?:essay|paper|writing|report|text) (?:help(?:er)?|check(?:er)?|coach|feedback|score)|(?:check|grade|improve|help with|look over|fix) (?:my |an? )(?:essay|writing|paper|report)|(?:check (?:the |my )?)?(?:reading (?:level|grade|age)|readability) (?:of|for) (?:my|an?|the) (?:essay|writing|paper)|write an essay|essay)$/i;
/** "500 word essay" starts with that as the goal. */
export function readEssay(input: string): { goal: number | null } | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const n = /^(?:write )?(?:a |an |my )?(\d{2,5})[- ]words? (?:essay|paper|report)$/i.exec(s);
  if (n) return Number(n[1]) >= 50 && Number(n[1]) <= 20_000 ? { goal: Number(n[1]) } : null;
  return ASKS.test(s) ? { goal: null } : null;
}
