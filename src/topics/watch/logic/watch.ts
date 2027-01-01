import { bare } from '@/core/live/infobox';
import { RemoteError, getJson } from '@/core/live/useRemote';
import { uk } from '@/core/region';

export type WatchQuery = { kind: 'tonight' } | { kind: 'show' | 'film' | 'either'; title: string };

/** "TV show" and "movie" mean plenty without a title in front of them. */
const EMPTY = /^(?:a|an|the|my|best|good|new|top|scary|funny|horror|action|comedy|romance|romantic|christmas|kids|popular|favorite|favourite|old|this|that|what|which|home|silent|short|next|last|first|stage|game|talk|talent|reality|television|slide|plaster|iron|ice|a good|some|now|watch|documentary|disney|marvel|pixar|netflix|animated|indie|french|foreign)$/;
const keep = (kind: 'show' | 'film' | 'either', title: string): WatchQuery | null => {
  const t = title.trim().replace(/^(?:the )?(?:movie|film|show|tv show|series) (?=.)/, '');
  return t.length < 2 || t.length > 60 || EMPTY.test(t) ? null : { kind, title: t };
};

export function readWatch(input: string): WatchQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (/^(?:what(?:'s| is) )?on (?:tv|television)(?: tonight| today| now| right now)?$|^(?:tv|television) (?:guide|schedule|listings|tonight)$|^what to watch tonight$/.test(s)) return { kind: 'tonight' };
  let m =
    /^(?:when(?:'s| is| does| will) )?(?:the )?(?:next|new|latest|last) (?:episode|ep|season|series) (?:of|for) (.+?)(?: (?:come|coming|be|out|start|air|release[sd]?)(?: out| back| on)?)?$/.exec(s) ??
    /^how many (?:seasons|episodes|series) (?:of|does|are (?:there )?(?:of|in)|are in) (.+?)(?: (?:have|has|are there))?$/.exec(s) ??
    /^when (?:does|is|will) (.+?) (?:return|come back|coming back|on(?: tv)?)$/.exec(s) ??
    /^(.+?) (?:next episode|episodes|episode list|season \d+|tv show|tv series|television show|show cast)$/.exec(s) ??
    /^(?:tv show|tv series|series) (.+)$/.exec(s);
  if (m) return keep('show', m[1]);
  m =
    /^who (?:directed|made|was the director of|is the director of|stars in|starred in|was in) (.+)$/.exec(s) ??
    /^(.+?) (?:box office|director|movie cast|film cast|budget and box office)$/.exec(s);
  if (m && !/^(?:who|what|the)$/.test(m[1])) return keep('film', m[1].replace(/ (?:movie|film)$/, ''));
  m = /^(.+?) (?:movie|film)$/.exec(s) ?? /^(?:movie|film) (.+)$/.exec(s);
  if (m) return keep('film', m[1]);
  m = /^(?:who(?:'s| is| was) in )?(?:the )?cast (?:of|from|in) (.+)$/.exec(s) ?? /^(.+?) cast$/.exec(s) ?? /^who plays .+ in (.+)$/.exec(s);
  if (m && !/^(?:orthopedic|plaster|arm|leg|type|over|die|open|down|broad|fore|pod|iron)$/.test(m[1])) return keep('either', m[1]);
  m = /^(.+?) show$/.exec(s);
  return m && m[1].length > 2 && !/^(?:tv|light|magic|trade|fashion|car|dog|cat|air|boat|craft|variety|puppet|news|radio|game|slide|laser|fireworks|i|can you|please)$/.test(m[1]) && !/\b(?:the|me|to|a)$/.test(m[1]) ? keep('show', m[1]) : null;
}

export interface Episode {
  name: string;
  season: number;
  number: number | null;
  airdate: string | null;
  airstamp: string | null;
  summary: string | null;
}
export interface Show {
  id: number;
  name: string;
  url: string;
  genres: string[];
  status: string;
  premiered: string | null;
  ended: string | null;
  averageRuntime: number | null;
  rating: { average: number | null };
  network: { name: string } | null;
  webChannel: { name: string } | null;
  image: { medium: string } | null;
  summary: string | null;
  seasons: number;
  episodes: number;
  next: Episode | null;
  last: Episode | null;
  cast: { who: string; as: string; image: string | null; url: string }[];
}
type Raw = Omit<Show, 'seasons' | 'episodes' | 'next' | 'last' | 'cast'> & {
  _embedded?: { nextepisode?: Episode; previousepisode?: Episode; episodes?: Episode[]; cast?: { person: { name: string; url: string; image: { medium: string } | null }; character: { name: string; image: { medium: string } | null } }[] };
};

export const plainText = (html: string | null) =>
  (html ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();

const MAZE = 'https://api.tvmaze.com';
export function readShow(r: Raw): Show {
  const e = r._embedded ?? {};
  const all = e.episodes ?? [];
  return {
    ...r,
    seasons: new Set(all.map((x) => x.season)).size,
    episodes: all.length,
    next: e.nextepisode ?? null,
    last: e.previousepisode ?? null,
    cast: (e.cast ?? []).slice(0, 12).map((c) => ({ who: c.person.name, as: c.character.name, image: c.person.image?.medium ?? null, url: c.person.url })),
  };
}
export async function fetchShow(title: string, signal: AbortSignal): Promise<Show> {
  const res = await fetch(`${MAZE}/singlesearch/shows?q=${encodeURIComponent(title)}&embed[]=nextepisode&embed[]=previousepisode&embed[]=cast&embed[]=episodes`, { signal });
  if (res.status === 404) throw new RemoteError(`I can't find a show called “${title}”.`);
  if (!res.ok) throw new RemoteError('The TV listings had a problem. Try again in a minute.');
  return readShow((await res.json()) as Raw);
}
/** Whether a show's name is what was typed, rather than just close to it. */
export const sameName = (a: string, b: string) => bare(a) === bare(b);

export interface Airing {
  id: number;
  time: string;
  at: number;
  show: string;
  channel: string;
  episode: string;
  popular: number;
}
type RawAiring = { id: number; name: string; season: number; number: number | null; airtime: string; airstamp: string; show: { name: string; weight: number; type: string; network: { name: string } | null; webChannel: { name: string } | null } };
/** What's on this evening, the best known first. */
export async function fetchTonight(signal: AbortSignal, now = new Date()): Promise<Airing[]> {
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const list = await getJson<RawAiring[]>(`${MAZE}/schedule?country=${uk ? 'GB' : 'US'}&date=${date}`, signal);
  return list
    .filter((e) => e.airtime >= '17:00')
    .map((e) => ({ id: e.id, time: e.airtime, at: Date.parse(e.airstamp), show: e.show.name, channel: e.show.network?.name ?? e.show.webChannel?.name ?? '', episode: e.name, popular: e.show.weight }))
    .sort((a, b) => b.popular - a.popular)
    .slice(0, 24)
    .sort((a, b) => a.time.localeCompare(b.time) || b.popular - a.popular);
}
