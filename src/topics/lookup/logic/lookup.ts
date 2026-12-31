import { RemoteError, getJson } from '@/core/live/useRemote';

/**
 * Words that start questions the other topics answer. While one of these is being typed ("factor…",
 * "days unt…"), it isn't something to look up, and it shouldn't be sent anywhere.
 */
const TAKEN =
  'slope gcf pythagorean systems radicals radical simplifying cent scientific notation trapezoid rectangular federal national next thanksgiving wordle word guess math mathematics homework round estimate error simplify expand factorise factorize factors factor prime hcf lcm nth next first term terms sequence mean median mode range averages average area volume surface sector perimeter circumference make rearrange solve complete completing turning point gradient line through parallel perpendicular midpoint find equation table values graph number frequency tree probability two dice red blue green yellow increase decrease percentage percent after reverse compound simple share write ratio the rationalise rationalize surds surd pythagoras hypotenuse opposite adjacent angle sin cos tan triangle distance cylinder cone sphere trapezium people pens workers how what when who time clock timer countdown stopwatch set start days weeks months today tomorrow yesterday born age between weather forecast temperature sunrise sunset convert flip toss roll throw random pick choose colour color define definition meaning synonyms moon week date day usd gbp eur euros pounds dollars there and has are sum total standard ordinary form plot draw sketch inequality subject calculate work divide easter christmas halloween pomodoro rgb hsl new group grouped win bag graph plot draw translate translator tip split mortgage loan metronome bpm breathing breathe box calculator converter unit currency exchange password generate spin practise practice quiz test revise revision games play noughts tic snake daily puzzle numbers history recent element elements periodic symbol atomic electron roman numerals numeral bank public holidays holiday clocks daylight count character letter word qr spanish french japanese thank'.split(
    ' ',
  );
const EXACT = new Set(TAKEN);
// …though these start plenty of other things once there's more: "history of Rome"
for (const w of ['history', 'games']) EXACT.delete(w);

/** Something to look up: "who is ada lovelace", "wiki tides", or just a few words. */
export function readLookup(input: string): string | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (s.length > 100) return null;
  let m = /^(?:wiki(?:pedia)?|look up|tell me about|search(?: for)?) (.{2,})$/i.exec(s);
  if (m) return m[1];
  m = /^(?:who|what)(?:'s|'re| is| are| was| were) (?:an? |the )?(\p{L}.{2,})$/iu.exec(s);
  if (m) return /[=<>≤≥+×÷√^]/.test(m[1]) || (/ of\b/.test(m[1]) && EXACT.has(m[1].split(' ')[0].toLowerCase())) ? null : m[1];
  if (!/^\p{L}{3}[\p{L}\d'’&:,. -]*$/u.test(s)) return null;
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
