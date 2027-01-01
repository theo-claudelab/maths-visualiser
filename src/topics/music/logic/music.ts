import { RemoteError, getJson } from '@/core/live/useRemote';

export type MusicQuery = { kind: 'artist'; name: string } | { kind: 'song' | 'album'; title: string };

const EMPTY = /^(?:a|an|the|my|this|that|best|good|new|love|sad|happy|birthday|theme|pop|rock|rap|country|what|which|name|photo|picture|stamp|first|kids|christmas|a good|your|their|top|funny|national|bird|swan|folk|debut|latest|last)$/;
export function readMusic(input: string): MusicQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (s.length > 80) return null;
  const ok = (t: string) => t.length > 1 && !EMPTY.test(t);
  let m = /^(?:who (?:sings|sang|sung|performed|recorded)|(?:the )?song|who (?:wrote|made|is) the song|when did the song|what year did the song) (.+?)(?: come out| released| by)?$/.exec(s) ?? /^(.+?) song$/.exec(s);
  if (m && ok(m[1])) return { kind: 'song', title: m[1].replace(/^the song /, '') };
  m = /^(?:what (?:are|is) |list (?:of )?|all )?(?:the )?(?:new(?:est)? |latest |last |all |every )?(?:albums?|discography|music|songs|singles) (?:by|of|from) (.+)$/.exec(s) ?? /^(.+?)(?:'s?)? (?:(?:new(?:est)?|latest|last) album|albums|discography|singles)$/.exec(s);
  if (m && ok(m[1].replace(/'s$/, ''))) return { kind: 'artist', name: m[1].replace(/'s$/, '') };
  m = /^(.+?) album$/.exec(s) ?? /^(?:the )?album (.+)$/.exec(s);
  return m && ok(m[1]) ? { kind: 'album', title: m[1] } : null;
}

export interface Release { id: string; title: string; date: string; type: string }
export interface Artist { id: string; name: string; about: string; from: string | null; since: string | null; genres: string[]; releases: Release[] }
type Group = { id: string; title: string; 'first-release-date': string; 'primary-type': string | null; 'secondary-types': string[] };
const MB = 'https://musicbrainz.org/ws/2';

/** MusicBrainz is busy a lot of the time: give it a second and ask once more. */
async function ask<T>(path: string, signal: AbortSignal): Promise<T> {
  try {
    return await getJson<T>(`${MB}/${path}`, signal);
  } catch (e) {
    if (signal.aborted) throw e;
    await new Promise((r) => setTimeout(r, 1500));
    try {
      return await getJson<T>(`${MB}/${path}`, signal);
    } catch {
      throw new RemoteError('The music database is busy just now. Try again in a minute.');
    }
  }
}
export async function fetchArtist(name: string, signal: AbortSignal): Promise<Artist> {
  type Hit = { id: string; name: string; score: number; type?: string; disambiguation?: string; area?: { name: string }; 'life-span'?: { begin?: string }; tags?: { name: string; count: number }[] };
  const found = await ask<{ artists: Hit[] }>(`artist?fmt=json&limit=3&query=${encodeURIComponent(name.replace(/[+\-!(){}[\]^"~*?:\\/&|]/g, ' '))}`, signal);
  const a = found.artists[0];
  if (!a || a.score < 70) throw new RemoteError(`I can't find an artist called “${name}”.`);
  await new Promise((r) => setTimeout(r, 1000)); // one request a second is the most they allow
  const { 'release-groups': groups } = await ask<{ 'release-groups': Group[] }>(`release-group?fmt=json&limit=100&type=album|ep|single&artist=${a.id}`, signal);
  return { id: a.id, name: a.name, about: a.disambiguation ?? a.type ?? '', from: a.area?.name ?? null, since: a['life-span']?.begin?.slice(0, 4) ?? null, genres: (a.tags ?? []).sort((x, y) => y.count - x.count).slice(0, 3).map((t) => t.name), releases: readReleases(groups) };
}
/** The artist's own releases, newest first: no live recordings, compilations or remixes. */
export const readReleases = (groups: Group[]): Release[] =>
  groups
    .filter((g) => g['first-release-date'] && !g['secondary-types'].length)
    .map((g) => ({ id: g.id, title: g.title, date: g['first-release-date'], type: g['primary-type'] ?? '' }))
    .sort((a, b) => b.date.localeCompare(a.date));
