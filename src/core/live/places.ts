import { by } from '@/core/region';
import { useRemote, RemoteError, getJson } from './useRemote';

/** Somewhere with a clock. */
export interface Place {
  name: string;
  zone: string;
}
/** A place as typed: `known` is what we think it is without asking the internet, `exact` if that's certain. */
export interface PlaceQuery {
  text: string;
  known: Place | null;
  exact: boolean;
}

/** Places people type that aren't the name of a time zone. */
const EXTRA: Record<string, string> = {
  'Europe/London': 'uk,united kingdom,england,scotland,wales,britain,great britain,manchester,birmingham,liverpool,leeds,edinburgh,glasgow,cardiff',
  'Europe/Dublin': 'ireland',
  'Europe/Paris': 'france',
  'Europe/Berlin': 'germany,munich,hamburg,frankfurt',
  'Europe/Madrid': 'spain,barcelona',
  'Europe/Rome': 'italy,milan,venice',
  'Europe/Amsterdam': 'netherlands,holland',
  'Europe/Brussels': 'belgium',
  'Europe/Zurich': 'switzerland,geneva',
  'Europe/Vienna': 'austria',
  'Europe/Athens': 'greece',
  'Europe/Lisbon': 'portugal,porto',
  'Europe/Stockholm': 'sweden',
  'Europe/Oslo': 'norway',
  'Europe/Copenhagen': 'denmark',
  'Europe/Helsinki': 'finland',
  'Europe/Warsaw': 'poland,krakow',
  'Europe/Prague': 'czechia,czech republic',
  'Europe/Kyiv': 'ukraine,kyiv,kiev',
  'Europe/Istanbul': 'turkey',
  'Asia/Nicosia': 'cyprus',
  'America/New_York': 'nyc,new york city,washington,washington dc,boston,miami,philadelphia,atlanta',
  'America/Chicago': 'houston,dallas,austin,texas',
  'America/Los_Angeles': 'la,california,san francisco,san diego,seattle,las vegas,silicon valley',
  'America/Toronto': 'ottawa,montreal',
  'America/Sao_Paulo': 'rio de janeiro,rio,são paulo',
  'America/Argentina/Buenos_Aires': 'argentina',
  'Africa/Cairo': 'egypt',
  'Africa/Nairobi': 'kenya',
  'Africa/Lagos': 'nigeria',
  'Africa/Johannesburg': 'south africa,cape town',
  'Asia/Dubai': 'uae,abu dhabi',
  'Asia/Kolkata': 'india,delhi,new delhi,mumbai,bangalore,chennai,kolkata',
  'Asia/Karachi': 'pakistan,lahore,islamabad',
  'Asia/Dhaka': 'bangladesh',
  'Asia/Shanghai': 'china,beijing,shenzhen',
  'Asia/Tokyo': 'japan,osaka,kyoto',
  'Asia/Seoul': 'korea,south korea',
  'Asia/Bangkok': 'thailand',
  'Asia/Manila': 'philippines',
  'Asia/Ho_Chi_Minh': 'vietnam,hanoi,saigon,ho chi minh city',
  'Australia/Sydney': 'canberra',
  'Pacific/Auckland': 'new zealand,wellington',
  'Pacific/Honolulu': 'hawaii',
};
/** Shown in capitals. */
const SHORT: Record<string, string> = { utc: 'UTC', gmt: 'UTC', est: 'America/New_York', edt: 'America/New_York', pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', cet: 'Europe/Paris', ist: 'Asia/Kolkata', jst: 'Asia/Tokyo' };
const CAPITALS = new Set(['uk', 'uae', 'nyc', 'la']);

const titled = (s: string) => (CAPITALS.has(s) ? s.toUpperCase() : s.replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(De|Of)\b/g, (w) => w.toLowerCase()).replace(/\bDc\b/, 'DC'));

const PLACES = new Map<string, Place>();
// First, so the start of a name finds the likeliest place ("par" is Paris, not Paramaribo)
const LIKELY = `${by('America/New_York,America/Los_Angeles,America/Chicago,America/Denver,Europe/London', 'Europe/London,Europe/Paris,Asia/Tokyo,America/New_York,America/Los_Angeles')},Europe/Paris,Asia/Tokyo,Australia/Sydney,Asia/Dubai,Asia/Singapore,Europe/Berlin,Europe/Madrid,Europe/Rome,Europe/Amsterdam,Europe/Dublin,Europe/Lisbon,America/Toronto,Asia/Hong_Kong,Europe/Istanbul,Europe/Moscow,Asia/Bangkok,Australia/Melbourne,America/Chicago`;
for (const zone of LIKELY.split(',')) {
  const name = zoneCity(zone);
  PLACES.set(name.toLowerCase(), { name, zone });
}
for (const [zone, names] of Object.entries(EXTRA)) for (const n of names.split(',')) PLACES.set(n, { name: titled(n), zone });
for (const [n, zone] of Object.entries(SHORT)) PLACES.set(n, { name: n.toUpperCase(), zone });
for (const zone of Intl.supportedValuesOf('timeZone')) {
  if (!zone.includes('/') || zone.startsWith('Etc/')) continue;
  const name = zone.split('/').at(-1)!.replace(/_/g, ' ');
  const key = name.toLowerCase();
  if (!PLACES.has(key)) PLACES.set(key, { name, zone });
}

const tidy = (s: string) => s.toLowerCase().replace(/[?.!,]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Every place name we know without asking the internet. */
export const knownPlaces = () => [...PLACES.keys()];
export const exactPlace = (text: string): Place | null => PLACES.get(tidy(text)) ?? null;

/** What was typed, and our best idea of where it is so far ("tok" is probably Tokyo). */
export function placeQuery(raw: string): PlaceQuery {
  const text = tidy(raw);
  const exact = PLACES.get(text);
  if (exact) return { text, known: exact, exact: true };
  const guess = text.length >= 3 ? [...PLACES].find(([k]) => k.startsWith(text))?.[1] : undefined;
  return { text, known: guess ?? null, exact: false };
}

export const hereZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export function zoneCity(zone: string) {
  return zone.split('/').at(-1)!.replace(/_/g, ' ');
}

export interface Location extends Place {
  region: string;
  latitude: number;
  longitude: number;
}

/** Short names the geocoder doesn't know. */
export const FULL: Record<string, string> = { uk: 'United Kingdom', uae: 'Dubai', nyc: 'New York', la: 'Los Angeles', holland: 'Netherlands', england: 'London', britain: 'United Kingdom', 'silicon valley': 'San Jose' };

/** Look a place up by name (Open-Meteo's geocoder: free, no key). */
export async function geocode(name: string, signal: AbortSignal): Promise<Location> {
  type Hit = { name: string; country?: string; admin1?: string; latitude: number; longitude: number; timezone?: string };
  const r = await getJson<{ results?: Hit[] }>(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=${encodeURIComponent(FULL[name.toLowerCase()] ?? name)}`, signal);
  const hit = r.results?.[0];
  if (!hit) throw new RemoteError(`I can't find anywhere called "${name}".`);
  return { name: hit.name, region: [hit.admin1, hit.country].filter((x) => x && x !== hit.name).join(', '), latitude: hit.latitude, longitude: hit.longitude, zone: hit.timezone ?? 'UTC' };
}

/** Settle where a typed place is: straight away if we know it, otherwise by looking it up. */
export function usePlace(q: PlaceQuery | null): { place: Place | null; error: string | null; retry: () => void } {
  const text = q && !q.exact && q.text.length >= 2 ? q.text : null;
  const found = useRemote(text && `place:${text}`, (signal) => geocode(text!, signal), 350);
  if (!q) return { place: null, error: null, retry: found.retry };
  if (q.exact) return { place: q.known, error: null, retry: found.retry };
  const match = found.stale ? undefined : found.data;
  // A half-typed name can match somewhere tiny, so our own guess wins unless the name is exactly right
  const place = match && (!q.known || match.name.toLowerCase() === q.text) ? match : q.known;
  return { place, error: place ? null : found.error, retry: found.retry };
}
