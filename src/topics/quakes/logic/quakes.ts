import { getJson } from '@/core/live/useRemote';
import { uk } from '@/core/region';
import { apart } from '@/topics/maps/logic/maps';

export interface DangerQuery { about: 'quakes' | 'warnings'; place: string | null }
export function readDanger(input: string): DangerQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  const WHEN = '(?: (?:today|now|right now|tonight|this week|lately|recently|near me|around here|here|just now|live|map))*';
  const IN = '(?: (?:in|near|around|for|at) (?!me\\b)(.{2,40}?))?';
  let m = new RegExp(`^(?:any |show |latest |recent |live |last |biggest |was (?:there|that) (?:an? )?|did (?:we|you|anyone) (?:just )?(?:feel|have) (?:an? )?|has there been (?:an? )?|were there any )*(earthquakes?)${WHEN}${IN}${WHEN}$`).exec(s);
  // On its own it's as likely to be homework
  if (m && s !== 'earthquake') return { about: 'quakes', place: m[2] ?? null };
  const KIND = '(?:severe |extreme )?(?:weather|storm|tornado|hurricane|flood|flash flood|winter storm|snow ?storm|thunderstorm|wind|heat|blizzard|severe weather)';
  m = new RegExp(`^(?:any |show |are there (?:any )?|is there (?:an? |any )?|current |active |my |the )*(?:${KIND} (?:warnings?|watch(?:es)?|advisor(?:y|ies)|alerts?)|severe weather|(?:storms|tornado(?:es)?|hurricanes?) (?:near me|today|right now|now|tonight))${WHEN}${IN}${WHEN}$`).exec(s);
  return m ? { about: 'warnings', place: m[1] ?? null } : null;
}

/** "17 km SW of Toms Place, CA", with the distance the way it's said here. */
export const placeName = (place: string, british = uk) => place.replace(/^(\d+) km /, (_, km: string) => (british ? `${km} km ` : `${Math.max(1, Math.round(Number(km) * 0.6214))} mi `));
export interface Quake { id: string; size: number; place: string; at: number; depth: number; lat: number; lon: number; url: string; wave: boolean; felt: number }
interface Feed { features: { id: string; properties: { mag: number | null; place: string | null; time: number; url: string; tsunami: number; felt: number | null; type: string }; geometry: { coordinates: [number, number, number] } }[] }
export const readQuakes = (f: Feed): Quake[] =>
  f.features.filter((q) => q.properties.type === 'earthquake' && q.properties.mag !== null).map(({ id, properties: p, geometry: { coordinates: [lon, lat, depth] } }) => ({ id, size: Math.round(p.mag! * 10) / 10, place: placeName(p.place ?? 'Somewhere at sea'), at: p.time, depth, lat, lon, url: /^https:\/\/earthquake\.usgs\.gov\//.test(p.url) ? p.url : 'https://earthquake.usgs.gov/', wave: p.tsunami === 1, felt: p.felt ?? 0 })).sort((a, b) => b.at - a.at);
/** Everything over 2.5 in the last day, or over 4.5 in the last week, from the US Geological Survey. */
export const fetchQuakes = async (span: 'day' | 'week', signal: AbortSignal) => readQuakes(await getJson<Feed>(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${span === 'day' ? '2.5_day' : '4.5_week'}.geojson`, signal));
/** Colors go by how much harm one that size usually does. */
export const sizeColor = (m: number) => (m < 4 ? '#d9a400' : m < 5.5 ? '#e8731a' : m < 7 ? '#d92d3a' : '#8e3fb5');
export const sizeWord = (m: number) => (m < 3 ? 'Hardly felt' : m < 4 ? 'Felt by some' : m < 5 ? 'Light shaking' : m < 6 ? 'Can do some damage' : m < 7 ? 'Strong' : m < 8 ? 'Major' : 'Great');
export const milesTo = (q: { lat: number; lon: number }, here: { latitude: number; longitude: number }) => apart(q, { lat: here.latitude, lon: here.longitude });

export type Ring = [number, number][];
export interface Warning { id: string; event: string; severity: string; where: string; until: number | null; what: string; todo: string; shapes: Ring[] }
interface Alerts { features: { id: string; properties: { event: string; severity: string; areaDesc: string; ends: string | null; expires: string; description: string | null; instruction: string | null; messageType?: string }; geometry: { type: string; coordinates: unknown } | null }[] }
const flip = (r: unknown) => (Array.isArray(r) ? r.filter((p): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([lon, lat]): [number, number] => [lat, lon]) : []);
const RANK = ['Extreme', 'Severe', 'Moderate', 'Minor'];
/** They come wrapped at 70 letters or so. Put the paragraphs back together. */
const unwrap = (s: string | null) => (s ?? '').split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');
export function readWarnings(a: Alerts, now = Date.now()): Warning[] {
  const list = a.features.map(({ id, properties: p, geometry: g }): Warning => ({
    id, event: p.event, severity: p.severity, where: p.areaDesc.replace(/;/g, ','), until: Date.parse(p.ends ?? p.expires) || null, what: unwrap(p.description), todo: unwrap(p.instruction),
    shapes: !g ? [] : g.type === 'Polygon' ? [flip((g.coordinates as unknown[])[0])] : g.type === 'MultiPolygon' ? (g.coordinates as unknown[][]).map((c) => flip(c[0])) : [],
  }));
  const rank = (w: Warning) => { const i = RANK.indexOf(w.severity); return (i < 0 ? 4 : i) * 2 + (/warning/i.test(w.event) ? 0 : 1); };
  return list.filter((w) => !/^test/i.test(w.event) && (!w.until || w.until > now)).sort((x, y) => rank(x) - rank(y) || (x.until ?? 0) - (y.until ?? 0));
}
/** Warnings for one spot. Only the US has them, as they come from its National Weather Service. */
export const fetchWarnings = async (at: { latitude: number; longitude: number }, signal: AbortSignal) => readWarnings(await getJson<Alerts>(`https://api.weather.gov/alerts/active?point=${at.latitude.toFixed(4)},${at.longitude.toFixed(4)}`, signal));
/** The worst of them across the country. */
export const fetchWorst = async (signal: AbortSignal) => readWarnings(await getJson<Alerts>('https://api.weather.gov/alerts/active?status=actual&message_type=alert,update&severity=Extreme,Severe', signal));
export const inAmerica = (at: { latitude: number; longitude: number }) => (at.latitude > 24 && at.latitude < 49.5 && at.longitude > -125 && at.longitude < -66.5) || (at.latitude > 51 && at.longitude < -129 && at.longitude > -180) || (at.latitude > 17.5 && at.latitude < 22.5 && ((at.longitude > -161 && at.longitude < -154) || (at.longitude > -68 && at.longitude < -64)));
const ICON: [RegExp, string][] = [[/tornado/i, '🌪️'], [/hurricane|tropical|typhoon/i, '🌀'], [/thunder/i, '⛈️'], [/flood/i, '🌊'], [/snow|blizzard|winter|ice|freez/i, '❄️'], [/heat/i, '🥵'], [/cold|chill|frost/i, '🥶'], [/wind|gale|storm/i, '💨'], [/fire|red flag|smoke/i, '🔥'], [/fog/i, '🌫️'], [/tsunami|surf|rip current|coastal/i, '🌊'], [/air quality/i, '😷']];
export const iconOf = (event: string) => ICON.find(([re]) => re.test(event))?.[1] ?? '⚠️';
export const warnColor = (w: Pick<Warning, 'severity' | 'event'>) => (w.severity === 'Extreme' ? '#8e3fb5' : w.severity === 'Severe' ? '#d92d3a' : w.severity === 'Moderate' ? '#e8731a' : '#d9a400');
