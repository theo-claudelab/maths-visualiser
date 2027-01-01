import { RemoteError, getJson } from '@/core/live/useRemote';
import { FACTS } from '@/topics/facts/logic/facts';
import { QUANTITIES } from '@/topics/formulas/logic/equations';

/**
 * Words that start questions the other topics answer. While one of these is being typed ("factor…",
 * "days unt…"), it isn't something to look up, and it shouldn't be sent anywhere.
 */
const TAKEN =
  'second derivative differentiate integral integrate antiderivative limit lim log ln expand condense correlation standard deviation variance z-score box plot five line of best fit outliers outlier percentile quartiles iqr regression flashcards flashcard my progress cite citation crossword sudoku minesweeper momentum density velocity acceleration weight work pressure frequency wavelength torque efficiency magnification balance formula molar moles punnett complementary mrna transcribe amino truth conjugate conjugation yo ellos nosotros nous ils wir ihr ich image population capital force speed initial depth charge wave map width speeds spring mass concentration kinetic voltage current power useful flux actual spot heart sample slope gcf pythagorean systems radicals radical simplifying cent scientific trapezoid rectangular federal thanksgiving wordle word math mathematics homework round estimate error simplify expand factorise factorize factors factor prime hcf lcm nth next first term terms sequence mean median mode range averages average area volume surface sector perimeter circumference make rearrange solve complete completing turning point gradient line through parallel perpendicular midpoint find equation table values graph number frequency tree probability two dice red blue green yellow increase decrease percentage percent after reverse compound simple share write ratio the rationalise rationalize surds surd pythagoras hypotenuse opposite adjacent angle sin cos tan triangle distance cylinder cone sphere trapezium people pens workers how what when who time clock timer countdown stopwatch set start days weeks months today tomorrow yesterday born age between weather forecast temperature sunrise sunset convert flip toss roll throw random pick choose colour color define definition meaning synonyms moon week date day usd gbp eur euros pounds dollars there and has are sum total standard ordinary form plot draw sketch inequality subject calculate work divide easter christmas halloween pomodoro rgb hsl new group grouped win bag graph plot draw translate translator tip split mortgage loan metronome bpm breathing breathe box calculator converter unit currency exchange password generate spin practise practice quiz test revise revision games play noughts tic snake daily puzzle numbers history recent element elements periodic symbol atomic electron roman numerals numeral bank public holidays holiday clocks daylight count character letter word qr spanish french japanese thank'.split(
    ' ',
  );
const EXACT = new Set(TAKEN);
// …though these start plenty of other things once there's more: "history of Rome"
for (const w of 'initial depth charge wave map width history games balance formula image population capital force speed spring mass concentration kinetic voltage current power useful flux actual spot heart sample cent scientific rectangular math mathematics homework systems radical derivative integral limit lim log condense correlation standard deviation variance z-score box plot five line best fit outliers outlier my crossword momentum density velocity acceleration weight work pressure frequency wavelength torque efficiency magnification second'.split(' ')) EXACT.delete(w);

/** The start of a question for one of the school subjects, still being typed: "capital of Bra", "kinetic en", "force 50 N, dist". */
const NAMES = Object.values(QUANTITIES).flatMap((q) => q.names);
const OPENINGS = [...FACTS.geography.filter((f) => f.set !== 'term').map((f) => f.names[0].toLowerCase()), 'formula of ', ...NAMES.filter((n) => n.includes(' '))];
/** Longer questions that start with everyday words: "standard dev…" is on its way to one of these, "standard oil" isn't. */
const PHRASES = ['things to see in ', 'things to do in ', 'directions from ', 'directions to ', 'how far is ', 'how far from ', 'map of ', 'news about ', 'next episode of ', 'on tv tonight', 'who directed ', 'who sings ', 'cast of ', 'study plan for ', 'derivative of ', 'second derivative of ', 'integral of ', 'integral from ', 'antiderivative of ', 'limit of ', 'limit as x ', 'log base ', 'expand log', 'condense ', 'standard deviation of ', 'sample standard deviation of ', 'z-score of ', 'z-score for ', 'box plot of ', 'five number summary of ', 'line of best fit ', 'outliers in ', 'correlation of ', 'correlation between ', 'my progress', 'my flashcards', 'box breathing', 'frequency table', 'frequency tree', 'force equation', 'density formula'];
function halfTyped(s: string): boolean {
  const l = s.toLowerCase();
  if (l.includes(' ') && PHRASES.some((p) => p.startsWith(l) || l.startsWith(p))) return true;
  if (l.includes(' ') && OPENINGS.some((o) => o.startsWith(l))) return true;
  if (/^formula (?:of|for) /.test(l) || /^balance (?:the )?(?:equation )?[A-Z]/.test(s)) return true;
  // Genes (Aa, AaBb x Aa), a mass still waiting for its chemical, and a verb waiting for its tense
  if (/^(?:([a-z])\1){1,2}$/i.test(s.split(' ')[0]) && /^[A-Z][A-Za-z][A-Za-z]{0,2}(?: x\b.*)?$/.test(s)) return true;
  if (/^([A-Z])(?:\1|[a-z])[A-Z]$/.test(s) && s[0].toLowerCase() === s[1].toLowerCase()) return true;
  if (/^mass of (?:\d|[A-Z][A-Za-z]?\d|C$|CO$)/.test(s) || /^(?:je|tu|ils?|elles?|él|ella|tú|ich|du|er|sie|es|ihr) form\b/.test(l)) return true;
  // A quantity and then a number
  return NAMES.some((n) => l.startsWith(`${n.toLowerCase()} `) && /^[\d.]/.test(l.slice(n.length + 1))) || /^spot moved|^solvent moved/.test(l);
}

/** Something to look up: "who is ada lovelace", "wiki tides", or just a few words. */
export function readLookup(input: string): string | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (s.length > 100) return null;
  let m = /^(?:wiki(?:pedia)?|look up|tell me about|search(?: for)?) (.{2,})$/i.exec(s);
  if (m) return m[1];
  m = /^(?:who|what)(?:'s|'re| is| are| was| were) (?:an? |the )?(\p{L}.{2,})$/iu.exec(s);
  if (m) return /[=<>≤≥+×÷√^]/.test(m[1]) || (/ of\b/.test(m[1]) && EXACT.has(m[1].split(' ')[0].toLowerCase())) ? null : m[1];
  if (!/^\p{L}{3}[\p{L}\d'’&:,. -]*$/u.test(s)) return null;
  if (halfTyped(s)) return null;
  // A question that starts with someone's name
  if (/ (?:shares?|ratio|costs?|each|probability|percent|total)\b/i.test(s)) return null;
  const first = /^\p{L}+/u.exec(s)![0].toLowerCase();
  const more = s.length > first.length;
  return more ? (EXACT.has(first) ? null : s) : TAKEN.some((w) => w.startsWith(first)) ? null : s;
}

export interface Article {
  title: string;
  about: string | null;
  text: string;
  image: string | null;
  url: string;
}
type Page = { index?: number; title: string; description?: string; extract?: string; thumbnail?: { source: string }; fullurl: string; pageprops?: { disambiguation?: string } };

/** Wikipedia articles: titles that start with what was typed, or failing that a search. */
export async function fetchArticles(text: string, signal: AbortSignal): Promise<Article[]> {
  const ask = async (generator: string) => {
    const r = await getJson<{ query?: { pages?: Page[] } }>(
      `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&${generator}&prop=extracts|pageimages|description|info|pageprops&ppprop=disambiguation&inprop=url&exintro=1&explaintext=1&exsentences=4&exlimit=6&piprop=thumbnail&pithumbsize=480`,
      signal,
    );
    return readPages(r.query?.pages ?? []);
  };
  const q = encodeURIComponent(text);
  let found = await ask(`generator=prefixsearch&gpslimit=6&gpssearch=${q}`);
  if (!found.length) found = await ask(`generator=search&gsrlimit=6&gsrsearch=${q}`);
  if (!found.length) throw new RemoteError(`Nothing found for "${text}".`);
  return found;
}
/** In search order, but with "may refer to" lists after real articles. */
export function readPages(pages: Page[]): Article[] {
  return pages
    .filter((p) => p.extract?.trim())
    .sort((a, b) => Number(!!a.pageprops) - Number(!!b.pageprops) || (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({ title: p.title, about: p.description ?? null, text: p.extract!.trim(), image: p.thumbnail?.source ?? null, url: p.fullurl }));
}
