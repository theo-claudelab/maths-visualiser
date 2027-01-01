import { FULL, exactPlace } from '@/core/live/places';
import { RemoteError, getJson } from '@/core/live/useRemote';

export type By = 'car' | 'foot' | 'bike';
export type MapQuery =
  | { kind: 'place'; text: string }
  /** from is null for "where I am". */
  | { kind: 'route'; from: string | null; to: string; by: By }
  | { kind: 'sights'; text: string | null }
  /** Shops and the like, which there's no free list of. */
  | { kind: 'nearby'; what: string; where: string | null };

const WAY: [RegExp, By][] = [
  [/\b(?:walk(?:ing)?|on foot|by foot)\b/, 'foot'],
  [/\b(?:bik(?:e|ing)|cycl(?:e|ing)|by bicycle)\b/, 'bike'],
  [/\b(?:driv(?:e|ing)|car|road trip)\b/, 'car'],
];
const SKY = /^(?:the )?(?:sun|moon|mars|venus|jupiter|saturn|mercury|neptune|uranus|pluto|stars?|space|sky|milky way|andromeda|earth|horizon|nearest star|proxima centauri|alpha centauri|iss|international space station|equator|north pole|south pole)$/;
const ME = /^(?:me|here|my (?:location|place|house|home)|where i am|home)$/;
const place = (t: string) => t.replace(/^(?:the )?(?:city|town) of /, '').replace(/^(?:directions|distance) /, '').trim();
/** Names, not sums or sentences. */
const named = (t: string) => t.length > 1 && t.length < 60 && /\p{L}{2}/u.test(t) && !/[=+*^<>()]|^\d+(?:\.\d+)? ?[a-z]{0,3}$/.test(t) && !/^(?:a|an|point|x|y|it|this|that|one|what|how|line|origin|mean|zero)\b/.test(t) && !SKY.test(t);

export function readMaps(input: string): MapQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (s.length > 120) return null;
  const by = WAY.find(([re]) => re.test(s))?.[1] ?? 'car';
  const route = (from: string | null, to: string): MapQuery | null => {
    const [a, b] = [from === null || ME.test(from) ? null : place(from), place(to)];
    return (a === null || named(a)) && named(b) && !ME.test(b) ? { kind: 'route', from: a, to: b, by } : null;
  };
  const how = '(?: by (?:car|bike|foot|bicycle)| on foot| driving| walking| biking| cycling)?';
  let m =
    new RegExp(`^(?:get |show me |give me )?(?:(?:driving|walking|biking|cycling) )?(?:directions|route|distance|road trip|drive|walk|bike|cycle|driving distance|driving time|walking distance)(?: to get)? (?:from|between) (.+?) (?:to|and) (.+?)${how}$`).exec(s) ??
    new RegExp(`^how (?:far|long)(?: (?:a |is the |does it take to )?(?:drive|walk|bike|cycle|walking|driving|get|trip))? ?(?:is it |is |away is )?from (.+?) (?:to|and) (.+?)${how}$`).exec(s) ??
    new RegExp(`^how (?:far|long)(?: (?:is the |does it take to |to ))?(?:drive|walk|bike|cycle|get)? ?from (.+?) to (.+?)${how}$`).exec(s) ??
    /^(.+?) to (.+?) (?:by (?:car|bike|foot)|on foot|driving|walking|biking|cycling|directions|drive|distance|road trip)$/.exec(s);
  if (m) return route(m[1], m[2]);
  m = new RegExp(`^how far (?:away )?(?:is|are) (.+?) (?:from|to) (.+?)${how}$`).exec(s);
  if (m) return m[1] === 'it' ? null : ME.test(m[1]) ? route(null, m[2]) : ME.test(m[2]) ? route(null, m[1]) : route(m[2], m[1]);
  m = new RegExp(`^(?:get |show me |give me |how do i get |how to get |navigate )?(?:(?:driving|walking|biking|cycling) )?(?:directions )?to (.+?)${how}$`).exec(s);
  if (m && /direction|navigate|how (?:do i|to) get/.test(s)) return route(null, m[1]);
  m = /^how far (?:away )?is (.+?)(?: away)?$/.exec(s);
  if (m && exactPlace(m[1])) return route(null, m[1]);
  m = /^(?:(?:what|things|stuff|places|fun things|best things|the best things) (?:to|can i|should i) (?:do|see|visit|go)|(?:top |tourist |best )?(?:attractions|sights|landmarks|sightseeing)|places of interest|what(?:'s| is) there to (?:do|see)) (?:in|around|near|at|nearby) ?(.+)$/.exec(s);
  if (m) return ME.test(m[1]) ? { kind: 'sights', text: null } : named(m[1]) ? { kind: 'sights', text: place(m[1]) } : null;
  m = /^(?:find |where(?:'s| is) (?:the |a )?(?:nearest |closest )?|nearest |closest |good |best |show me )*(.+?) (?:near(?: to)?|close to|around) (me|here|my location)$/.exec(s) ?? /^(.+?) (nearby)$/.exec(s) ?? /^(?:where(?:'s| is) the |find the |the )?(?:nearest|closest) (.+)()$/.exec(s);
  if (m && m[1].length < 40 && !/\b(?:weather|time|rain|star|hundred|ten|thousand|integer|whole|tenth|hundredth|decimal|cent|dollar|inch|minute|number)\b/.test(m[1])) return /^(?:things to do|attractions|sights|landmarks|places)$/.test(m[1]) ? { kind: 'sights', text: null } : { kind: 'nearby', what: m[1], where: null };
  m = /^(restaurants?|coffee(?: shops?)?|cafes?|bars|hotels?|pizza|gas stations?|supermarkets?|grocery stores?|pharmac(?:y|ies)|gyms?|parking|banks?|atms?|shops|bakery|bakeries|museums?) (?:in|near|around) (.+)$/.exec(s);
  if (m && named(m[2])) return { kind: 'nearby', what: m[1], where: place(m[2]) };
  m = /^(?:show me |open )?(?:an? |the )?(?:street )?map of (?:the )?(.+)$/.exec(s) ?? /^(.+?) (?:on (?:a|the) map|street map)$/.exec(s) ?? /^where(?:'s| is| are) (.+?)(?: located)?$/.exec(s);
  if (m && named(m[1]) && !ME.test(m[1]) && (!s.startsWith('where') || exactPlace(m[1])) && !/^(?:world|human|brain|body|mind|sky|us history)\b/.test(m[1])) return { kind: 'place', text: place(m[1]) };
  return null;
}

export interface Spot { name: string; region: string; lat: number; lon: number; /** A town or country, rather than a building. */ town: boolean }
const STATES = 'AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming,UK:United Kingdom,USA:United States'.split(',').map((x) => x.split(':') as [string, string]);

/** "portland, or" and "portland maine" → the town, and the state or country to look for it in. */
export function splitRegion(text: string): { name: string; region: string | null } {
  const comma = /^(.+?),\s*(.+)$/.exec(text);
  if (comma) return { name: comma[1], region: STATES.find(([k]) => k.toLowerCase() === comma[2].toLowerCase())?.[1] ?? comma[2] };
  const words = text.split(' ');
  for (const n of [2, 1]) {
    if (words.length <= n) continue;
    const end = words.slice(-n).join(' ').toLowerCase();
    const full = STATES.find(([k, v]) => v.toLowerCase() === end || (n === 1 && k.toLowerCase() === end && !/^(?:in|or|me|hi|ok|la|de|al|id|oh|pa|ma)$/.test(end)));
    if (full) return { name: words.slice(0, -n).join(' '), region: full[1] };
  }
  return { name: text, region: null };
}

type Town = { name: string; country?: string; admin1?: string; latitude: number; longitude: number; population?: number; feature_code?: string };
const same = (a: string, b: string) => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === b.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function pickTown(hits: Town[], name: string, region: string | null): Town | undefined {
  if (region) return hits.find((h) => [h.admin1, h.country].some((x) => x && same(x, region))) ?? hits.find((h) => [h.admin1, h.country].some((x) => x?.toLowerCase().startsWith(region.toLowerCase())));
  const exact = hits.filter((h) => same(h.name, name) && (/^(?:PPL|ADM|PCL)/.test(h.feature_code ?? 'PPL')));
  return exact[0] ?? (hits[0]?.population && hits[0].population > 50_000 ? hits[0] : undefined);
}
/** Towns from the geocoder, then buildings and parks from Wikipedia, which knows where they are. */
export async function findSpot(text: string, signal: AbortSignal): Promise<Spot> {
  const known = (FULL as Record<string, string>)[text.toLowerCase()] ?? text;
  const { name, region } = splitRegion(known);
  const towns = await getJson<{ results?: Town[] }>(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=${encodeURIComponent(name)}`, signal);
  const t = pickTown(towns.results ?? [], name, region);
  if (t) return { name: t.name, region: [t.admin1, t.country].filter((x) => x && x !== t.name).join(', '), lat: t.latitude, lon: t.longitude, town: true };
  type Page = { index: number; title: string; description?: string; coordinates?: { lat: number; lon: number }[] };
  const w = await getJson<{ query?: { pages?: Page[] } }>(`https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&generator=search&gsrlimit=5&gsrsearch=${encodeURIComponent(text)}&prop=coordinates|description&colimit=5`, signal).catch(() => null);
  const p = w?.query?.pages?.filter((x) => x.coordinates?.length).sort((a, b) => a.index - b.index)[0];
  if (!p) throw new RemoteError(`I can't find “${text}” on the map.`);
  return { name: p.title, region: p.description ?? '', lat: p.coordinates![0].lat, lon: p.coordinates![0].lon, town: false };
}

/** Miles in a straight line, over the curve of the Earth. */
export function apart(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface Step { say: string; miles: number }
export interface Route { miles: number; minutes: number; line: [number, number][]; steps: Step[] }
type Osrm = { code: string; routes?: { distance: number; duration: number; geometry: string; legs: { steps: { distance: number; name: string; ref?: string; destinations?: string; maneuver: { type: string; modifier?: string; exit?: number } }[] }[] }[] };
const MILE = 1609.344;

/** The line's points, packed the way routing services pack them. */
export function unpack(s: string): [number, number][] {
  const out: [number, number][] = [];
  let [i, lat, lon] = [0, 0, 0];
  const next = () => {
    let [b, shift, v] = [0, 0, 0];
    do {
      b = s.charCodeAt(i++) - 63;
      v |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < s.length) {
    lat += next();
    lon += next();
    out.push([lat / 1e5, lon / 1e5]);
  }
  return out;
}
export function wording(s: { name: string; ref?: string; destinations?: string; maneuver: { type: string; modifier?: string; exit?: number } }): string {
  const road = s.name || s.ref || '';
  const { type, modifier = '', exit } = s.maneuver;
  const on = road ? ` onto ${road}` : '';
  const turn = modifier === 'uturn' ? 'Make a U-turn' : modifier === 'straight' ? 'Go straight' : `Turn ${modifier}`;
  if (type === 'depart') return road ? `Start on ${road}` : 'Start';
  if (type === 'arrive') return 'Arrive';
  if (/roundabout|rotary/.test(type)) return `At the roundabout, take exit ${exit ?? 1}${on}`;
  if (type === 'on ramp') return `Take the ramp${s.destinations ? ` toward ${s.destinations.split(',')[0].replace(/^.*: /, '')}` : on}`;
  if (type === 'off ramp') return `Take the exit${s.destinations ? ` toward ${s.destinations.split(',')[0].replace(/^.*: /, '')}` : on}`;
  if (type === 'merge') return `Merge${on}`;
  if (type === 'fork') return `Keep ${modifier.replace('slight ', '') || 'going'}${on}`;
  if (type === 'new name' || type === 'notification') return `Continue${on}`;
  if (type === 'continue' && !/left|right|uturn/.test(modifier)) return `Continue${on}`;
  return turn + on;
}
/** null when there's no road between them. */
export async function fetchRoute(a: Spot, b: Spot, by: By, signal: AbortSignal): Promise<Route | null> {
  const res = await fetch(`https://routing.openstreetmap.de/routed-${by}/route/v1/driving/${a.lon.toFixed(5)},${a.lat.toFixed(5)};${b.lon.toFixed(5)},${b.lat.toFixed(5)}?overview=simplified&geometries=polyline&steps=true`, { signal });
  const r = (await res.json().catch(() => null)) as Osrm | null;
  if (r?.code === 'NoRoute' || r?.code === 'NoSegment' || res.status === 400) return null;
  const best = r?.routes?.[0];
  if (!res.ok || !best) throw new RemoteError("The route planner isn't answering. Try again in a minute.");
  const steps = best.legs.flatMap((l) => l.steps).map((s) => ({ say: wording(s), miles: s.distance / MILE }));
  // "Continue onto the same road" several times running is one step
  const short = steps.filter((s, i) => i === 0 || s.say !== steps[i - 1].say);
  return { miles: best.distance / MILE, minutes: best.duration / 60, line: unpack(best.geometry), steps: short };
}

export interface Sight { title: string; about: string; image: string | null; url: string; lat: number; lon: number }
/** Places around a spot that have a Wikipedia article and a picture, which is what makes them worth seeing. */
export async function fetchSights(at: { lat: number; lon: number }, signal: AbortSignal): Promise<Sight[]> {
  type Page = { index: number; title: string; description?: string; fullurl: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[]; length?: number };
  const r = await getJson<{ query?: { pages?: Page[] } }>(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=geosearch&ggscoord=${at.lat.toFixed(4)}|${at.lon.toFixed(4)}&ggsradius=10000&ggslimit=50&prop=pageimages|coordinates|description|info&inprop=url&piprop=thumbnail&pithumbsize=320&pilimit=50&colimit=50`,
    signal,
  );
  return pickSights(r.query?.pages ?? []);
}
const DULL = /\b(?:district|neighbou?rhood|station|county|city|town|village|municipality|census|university|college|school|company|newspaper|murder|attack|bombing|shooting|riot|disaster|crash|fire|street|road|avenue|arrondissement|quarter|hospital|embassy|ministry|government|organi[sz]ation|agency|court|prison|battle|event)\b/i;
/** The longest articles are the best-known places. */
export const pickSights = (pages: { title: string; description?: string; fullurl: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[]; length?: number }[]): Sight[] =>
  pages
    .filter((p) => p.thumbnail && p.coordinates?.length && !DULL.test(p.description ?? '') && !/^(?:List of|\d{4})/.test(p.title))
    .sort((a, b) => (b.length ?? 0) - (a.length ?? 0))
    .slice(0, 12)
    .map((p) => ({ title: p.title, about: p.description ?? '', image: p.thumbnail!.source, url: p.fullurl, lat: p.coordinates![0].lat, lon: p.coordinates![0].lon }));

/** "3 hr 42 min", "12 min". */
export function lasts(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  const [d, h] = [Math.floor(m / 1440), Math.floor((m % 1440) / 60)];
  return [d && `${d} day${d > 1 ? 's' : ''}`, h && `${h} hr`, !d && m % 60 && `${m % 60} min`].filter(Boolean).join(' ');
}

/** Where a place is on the whole world's map, 0 to 1 across and down. */
export const project = (lat: number, lon: number): [number, number] => {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};
/** The closest view that fits all the points. */
export function fit(points: [number, number][], w: number, h: number, most = 14): { x: number; y: number; z: number } {
  const p = points.map(([a, b]) => project(a, b));
  const [x0, x1, y0, y1] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
  const z = Math.min(Math.log2((w - 130) / 256 / Math.max(1e-9, x1 - x0)), Math.log2((h - 110) / 256 / Math.max(1e-9, y1 - y0)), most);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.max(1, Math.floor(z)) };
}
