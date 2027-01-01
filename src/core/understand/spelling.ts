import { knownPlaces } from '../live/places';
import type { TopicModule } from '../topic';
import { CURRENCIES } from '@/topics/currency/logic/currency';

/** Everyday words that aren't mistakes, though they're close to words that matter here. */
const COMMON =
  "play show start stop open pick choose save keep turn walk drive live eat drink buy sell pay spend win won lose lost born died made song movie film team match a an the is are was were be been do does did have has had will would can could should i you he she it we they me my your his her its our their this that these those what when where which who why how and or but if then than of in on at to for from by with about into over under between out up down off all any some no not more most much many few little very just like make get go come see know think take find tell ask work seem feel try leave call good new first last long great own other old right big high different small large next early young important public bad same able best better cost costs price much there here now also after before because while during without within good morning night week month year day hour minute second time people man woman child world life hand part place case point company number group problem fact house home water room mother area money story book eye job word business issue side kind head service friend father power game line end members city community name president team idea body information back parent face others level office door health person art war history party result change reason research girl guy moment air teacher force education run ran rate rates rain train trains gain main pain wine fine fire fare fair hair pair near dear year bear wear tear".split(' ');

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

/** Each word that isn't one we know, as the nearest that is. Null when there's nothing to put right. */
export function respell(s: string, topics: TopicModule[]): string | null {
  const known = words(topics);
  let changed = false;
  const out = s.replace(/[a-zà-ÿ']{4,}/gi, (w) => {
    const l = w.toLowerCase();
    if (known.has(l) || COMMON.includes(l) || (l.endsWith('s') && known.has(l.slice(0, -1)))) return w;
    const allowed = l.length >= 8 ? 2 : 1;
    let best: { w: string; score: number } | null = null;
    for (const [k, n] of known) {
      const d = slips(l, k, allowed);
      if (d > allowed) continue;
      // People rarely get the first letter wrong
      const score = d + (k[0] === l[0] ? 0 : 0.8) - Math.min(n, 9) * 0.03;
      if (!best || score < best.score) best = { w: k, score };
    }
    if (!best || best.score > allowed + 0.3) return w;
    changed = true;
    return best.w;
  });
  return changed ? out : null;
}
