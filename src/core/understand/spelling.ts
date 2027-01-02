import { knownPlaces } from '../live/places';
import type { TopicModule } from '../topic';
import { CURRENCIES } from '@/topics/currency/logic/currency';

/** Everyday words that aren't mistakes, though they're close to words that matter here. */
const COMMON =
  "play show start stop open pick choose save keep turn walk drive live eat drink buy sell pay spend win won lose lost born died made song movie film team match a an the is are was were be been do does did have has had will would can could should i you he she it we they me my your his her its our their this that these those what when where which who why how and or but if then than of in on at to for from by with about into over under between out up down off all any some no not more most much many few little very just like make get go come see know think take find tell ask work seem feel try leave call good new first last long great own other old right big high different small large next early young important public bad same able best better cost costs price much there here now also after before because while during without within good morning night week month year day hour minute second time people man woman child world life hand part place case point company number group problem fact house home water room mother area money story book eye job word business issue side kind head service friend father power game line end members city community name president team idea body information back parent face others level office door health person art war history party result change reason research girl guy moment air teacher force education run ran rate rates rain train trains gain main pain wine fine fire fare fair hair pair near dear year bear wear tear one two three four five six seven eight nine ten hundred thousand top bottom king queen saint north south east west green black white blue yellow brown star stars sun sea earth wall road street park river lake ball club cup league season episode chapter series show shows true false real dead alive lord dame sir doctor notre".split(' ');

let vocabulary: Map<string, number> | null = null;
/** The words the box knows: everything in the examples, places and money, with how often each comes up. */
function words(topics: TopicModule[]): Map<string, number> {
  if (vocabulary) return vocabulary;
  const all = new Map<string, number>();
  const add = (text: string, n = 1) => text.toLowerCase().match(/[a-zà-ÿ']{3,}/g)?.forEach((w) => all.set(w, (all.get(w) ?? 0) + n));
  for (const t of topics) {
    if (t.id === 'lookup') continue;
    add(t.name, 2);
    for (const e of t.examples) add(e.input, 2);
  }
  for (const p of knownPlaces()) add(p);
  for (const [, names] of Object.values(CURRENCIES)) add(names);
  add('tomorrow today tonight yesterday monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december weather temperature forecast percent percentage kilometers meters inches pounds ounces grams kilograms calendar birthday christmas thanksgiving easter halloween multiply divide square triangle rectangle circle probability equation definition translate convert calculate calculator dollars euros stock score scores schedule news headlines directions distance movie album song practice wordle snake sudoku crossword minesweeper', 3);
  return (vocabulary = all);
}

/** How many single slips (a wrong, missing, extra or swapped letter) turn one word into another, up to a limit. */
export function slips(a: string, b: string, limit = 2): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let [before, last] = [[] as number[], Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return limit + 1;
    [before, last] = [last, row];
  }
  return last[b.length];
}

/** The letters beside each one, for a finger that lands a little off. */
const BESIDE: Record<string, string> = { q: 'wa', w: 'qesa', e: 'wrds', r: 'etfd', t: 'ryfg', y: 'tugh', u: 'yihj', i: 'uojk', o: 'ipkl', p: 'ol', a: 'qwsz', s: 'awedxz', d: 'serfcx', f: 'drtgvc', g: 'ftyhbv', h: 'gyujnb', j: 'huikmn', k: 'jiolm', l: 'kop', z: 'asx', x: 'zsdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk' };
/** Little words, which are only ever one slip away, and only count as part of a longer question. */
const LITTLE = new Map('a i am an as at be by do go he if in is it me my of on or so to up us vs we the and are can did for get has her him his how its let new not now off one our out own per say see set she the too two was way who why you day end run sum age buy'.split(' ').map((w) => [w, 2]));
LITTLE.set('my', 5).set('in', 5).set('the', 5).set('of', 4).set('to', 4).set('is', 4);

/** How likely it is that one word was meant as another, one or two slips away: lower is likelier. */
function unlikely(typed: string, meant: string, allowed: number): number {
  const d = slips(typed, meant, allowed);
  if (d > allowed) return Infinity;
  let at = 0;
  while (at < typed.length && typed[at] === meant[at]) at++;
  const [a, b] = [typed[at], meant[at]];
  const beside = typed.length === meant.length && typed.slice(at + 1) === meant.slice(at + 1) && !!BESIDE[a]?.includes(b);
  const swapped = a === meant[at + 1] && b === typed[at + 1];
  const doubled = typed.length !== meant.length && at > 0 && (a === typed[at - 1] || b === meant[at - 1]);
  // People rarely get the first letter wrong, unless it's the key next door
  return d - (beside || swapped || doubled ? 0.35 : 0) + (at || beside || swapped ? 0 : 0.5);
}

/** What a word we don't know might have been meant as, likeliest first. */
function meanings(w: string, known: Map<string, number>, alone: boolean): { w: string; score: number }[] {
  const allowed = w.length >= 8 ? 2 : 1;
  const all: { w: string; score: number }[] = [];
  const consider = (k: string, n: number) => {
    const u = unlikely(w, k, allowed);
    if (u < Infinity) all.push({ w: k, score: u - Math.min(n, 9) * 0.03 });
  };
  if (w.length >= 4) for (const [k, n] of known) consider(k, n);
  if (!alone) {
    if (w.length === 3) for (const [k, n] of known) if (k.length === 3 || k.length === 4) consider(k, n);
    if (w.length <= 4) for (const [k, n] of LITTLE) consider(k, n);
    if (w.length >= 3) for (const k of COMMON) consider(k, 0);
    // A space that was missed: "weatherin", "timein"
    for (let i = 2; i <= w.length - 2; i++) {
      const [a, b] = [w.slice(0, i), w.slice(i)];
      if (w.length >= 5 && [a, b].every((x) => LITTLE.has(x) || (x.length > 3 && (known.has(x) || COMMON.includes(x))))) all.push({ w: `${a} ${b}`, score: 0.6 });
    }
  }
  const seen = new Set<string>();
  return all.sort((a, b) => a.score - b.score).filter((o) => !seen.has(o.w) && seen.add(o.w)).slice(0, 4);
}

/** The ways a question might have been meant, with each word that isn't one we know put right, likeliest first. */
export function respell(s: string, topics: TopicModule[]): string[] {
  const known = words(topics);
  // "rationalize5" is two things
  const text = s.replace(/([a-zà-ÿ]{3,})(?=\d)/gi, (w) => (known.has(w.toLowerCase()) ? `${w} ` : w));
  const parts = text.split(/([a-zà-ÿ']+)/i);
  const alone = parts.length === 3 && !parts[0].trim() && !parts[2].trim();
  let ways: { q: string[]; score: number }[] = [{ q: parts, score: 0 }];
  let changed = 0;
  for (let i = 1; i < parts.length; i += 2) {
    const l = parts[i].toLowerCase();
    // (A letter on its own is more likely an unknown in a sum)
    if (known.has(l) || LITTLE.has(l) || COMMON.includes(l) || (l.endsWith('s') && (known.has(l.slice(0, -1)) || COMMON.includes(l.slice(0, -1)))) || l.length < (/[a-z]{3}/i.test(text) && !/[=^+*/²√]/.test(text) ? 1 : 3)) continue;
    const options = meanings(l, known, alone);
    if (!options.length || ++changed > 3) continue;
    // Any one of them might have been right after all: a name, or a unit
    ways = ways.flatMap((way) => [...options.map((o) => ({ q: way.q.map((x, j) => (j === i ? o.w : x)), score: way.score + o.score })), { q: way.q, score: way.score + 1.2 }]).sort((a, b) => a.score - b.score).slice(0, 12);
  }
  return [...new Set(ways.map((way) => way.q.join('')))].filter((q) => q !== s);
}

const phrases = new WeakMap<TopicModule[], { text: string; low: string; digits: string }[]>();
const numbers = (s: string) => s.replace(/[^\d]+/g, ' ').trim();
/** One of the examples, when what's typed is a slip or two away from the whole of it: "ny day", "myday". */
export function nearly(s: string, topics: TopicModule[]): string | null {
  let all = phrases.get(topics);
  if (!all) phrases.set(topics, (all = topics.filter((t) => t.id !== 'lookup').flatMap((t) => t.examples.map((e) => ({ text: e.input, low: e.input.toLowerCase(), digits: numbers(e.input) }))).filter((e) => /[a-z]{2,} .*[a-z]{2,}/.test(e.low))));
  const known = words(topics);
  const low = s.trim().toLowerCase().replace(/\s+/g, ' ');
  if (low.length < 5) return null;
  const real = (w: string) => known.has(w) || LITTLE.has(w) || COMMON.includes(w);
  let best: { text: string; score: number } | null = null;
  for (const e of all) {
    const allowed = low.length >= 14 ? 2 : 1;
    if (Math.abs(e.low.length - low.length) > allowed || e.digits !== numbers(low)) continue;
    const score = unlikely(low, e.low, allowed);
    if (score === Infinity || (best && best.score <= score)) continue;
    // In a short one, a real word is what was meant: "may day" isn't "my day"
    const wanted = e.low.split(' ');
    const odd = low.split(' ').filter((w) => !wanted.includes(w));
    if (low.length < 12 && odd.length && odd.every(real)) continue;
    best = { text: e.text, score };
  }
  return best && best.text;
}
