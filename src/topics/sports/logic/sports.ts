import { RemoteError, getJson } from '@/core/live/useRemote';
import { TEAM_LIST } from './teams';

/** rounds: every game of a week can be had at once. months: when it's played, to tell two teams with one name apart. */
export const LEAGUES = {
  nfl: { id: 4391, name: 'NFL', rounds: true, months: [8, 9, 10, 11, 0, 1], also: 'football,nfl football' },
  nba: { id: 4387, name: 'NBA', rounds: false, months: [9, 10, 11, 0, 1, 2, 3, 4, 5], also: 'basketball' },
  mlb: { id: 4424, name: 'MLB', rounds: false, months: [2, 3, 4, 5, 6, 7, 8, 9], also: 'baseball,major league baseball' },
  nhl: { id: 4380, name: 'NHL', rounds: false, months: [9, 10, 11, 0, 1, 2, 3, 4, 5], also: 'hockey' },
  wnba: { id: 4516, name: 'WNBA', rounds: false, months: [4, 5, 6, 7, 8, 9], also: '' },
  cfb: { id: 4479, name: 'College football', rounds: false, months: [8, 9, 10, 11, 0], also: 'ncaa football,ncaaf,cfb' },
  cbb: { id: 4607, name: 'College basketball', rounds: false, months: [10, 11, 0, 1, 2, 3], also: 'ncaa basketball,ncaab,march madness' },
  epl: { id: 4328, name: 'Premier League', rounds: true, months: [], also: 'epl,english premier league,prem' },
  liga: { id: 4335, name: 'La Liga', rounds: true, months: [], also: 'laliga' },
  seriea: { id: 4332, name: 'Serie A', rounds: true, months: [], also: '' },
  bundesliga: { id: 4331, name: 'Bundesliga', rounds: true, months: [], also: '' },
  ligue1: { id: 4334, name: 'Ligue 1', rounds: true, months: [], also: '' },
  mls: { id: 4346, name: 'MLS', rounds: true, months: [], also: 'major league soccer' },
  ucl: { id: 4480, name: 'Champions League', rounds: false, months: [], also: 'ucl,uefa champions league' },
} as const;
export type LeagueId = keyof typeof LEAGUES;
const SOCCER: LeagueId[] = ['epl', 'liga', 'seriea', 'bundesliga', 'ligue1', 'mls', 'ucl'];
export const isSoccer = (l: LeagueId) => SOCCER.includes(l);

export interface Team { id: string; name: string; league: LeagueId; nicks: string[] }
export const teams: Team[] = TEAM_LIST.split('\n').map((line) => {
  const [league, id, name, also] = line.split('|');
  return { id, name, league: league as LeagueId, nicks: also ? also.split(',') : [] };
});

export type SportsQuery =
  /** More than one when two teams share a name: the likelier first. */
  | { kind: 'team'; teams: Team[] }
  | { kind: 'versus'; a: Team; b: Team }
  | { kind: 'league'; league: LeagueId; view: 'games' | 'table' }
  | { kind: 'board' };

const clean = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/^the /, '').replace(/^(?:ny|new york) (?=knicks|yankees|mets|giants|jets|rangers|islanders)/, 'new york ').replace(/^la (?=lakers|clippers|rams|chargers|dodgers|angels|kings|galaxy)/, 'los angeles ').trim();
const NAMES = new Map<string, Team[]>();
for (const t of teams) for (const n of new Set([clean(t.name), ...t.nicks])) NAMES.set(n, [...(NAMES.get(n) ?? []), t]);
export const teamNames = () => [...NAMES.keys()];
export function findTeams(text: string, month: number): Team[] {
  const found = NAMES.get(clean(text)) ?? [];
  return [...found].sort((a, b) => Number((LEAGUES[b.league].months as readonly number[]).includes(month)) - Number((LEAGUES[a.league].months as readonly number[]).includes(month)));
}
const leagueOf = (text: string): LeagueId | undefined => (Object.keys(LEAGUES) as LeagueId[]).find((l) => LEAGUES[l].name.toLowerCase() === text || (LEAGUES[l].also as string).split(',').includes(text));

/** Names that only mean the team, so they don't need "game" or "score" with them. */
const ONLY = new Set('lakers,celtics,knicks,mavericks,pelicans,76ers,sixers,timberwolves,clippers,yankees,dodgers,mets,red sox,white sox,phillies,astros,49ers,niners,steelers,seahawks,packers,buccaneers,canucks,oilers,maple leafs,blackhawks,canadiens,golden knights,red wings,blue jackets,man united,man utd,man city,lafc'.split(','));
const WHEN = '(?: (?:today|tonight|yesterday|last night|tomorrow|this week|now|live|this season|right now))*';
const THING = '(?:next |last |latest |live |final )?(?:scores?|games?|match(?:es)?|results?|schedule|fixtures?|record|standings?)';

export function readSports(input: string, now = new Date()): SportsQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/[’]/g, "'").replace(/\s+/g, ' ');
  if (!s || s.length > 70) return null;
  if (/^(?:sports?|sports? scores?|scores today|(?:games|sports) (?:on )?(?:today|tonight))$/.test(s)) return { kind: 'board' };
  const team = (t: string) => findTeams(t, now.getMonth());
  const asTeam = (t: string): SportsQuery | null => { const found = team(t); return found.length ? { kind: 'team', teams: found } : null; };
  const vs = new RegExp(`^(.+?) (?:vs?\\.?|versus|against|@) (.+?)(?: ${THING})?${WHEN}$`).exec(s.replace(new RegExp(`^${THING} (?:of |for )?(?:the )?`), ''));
  if (vs) {
    const [a, b] = [team(vs[1]), team(vs[2])];
    for (const x of a) for (const y of b) if (x.league === y.league && x !== y) return { kind: 'versus', a: x, b: y };
    return null;
  }
  const table = new RegExp(`^(.+?) (?:table|standings)${WHEN}$`).exec(s);
  const inTable = table && leagueOf(table[1].replace(/^the /, ''));
  if (inTable) return { kind: 'league', league: inTable, view: 'table' };
  for (const re of [
    // "when do the lakers play next", "did the yankees win last night", "are the jets playing today"
    new RegExp(`^(?:when|what time|who|where|how) (?:do|does|did|are|is|will) (?:the )?(.+?) (?:play(?:ing)?|do|doing|win|beat|lose)(?: next| again)?${WHEN}$`),
    new RegExp(`^(?:did|do|does|are|is|will) (?:the )?(.+?) (?:win|lose|play|playing|winning|losing|won)(?: next| again)?${WHEN}$`),
    new RegExp(`^(?:what(?:'s| is| was)|when(?:'s| is| was)|show me|who won) (?:the )?(.+?) ${THING}${WHEN}$`),
    new RegExp(`^(?:what(?:'s| is| was) the )?(?:score|result) (?:of|for|in) (?:the )?(.+?)(?: game| match)?${WHEN}$`),
    new RegExp(`^(?:next|last|latest) (.+?) (?:game|match|score|result)$`),
    new RegExp(`^(?:the )?(.+?) ${THING}${WHEN}$`),
  ]) {
    const m = re.exec(s);
    if (!m) continue;
    const t = m[1].replace(/ (?:next|last)$/, '').replace(/^the /, '');
    const league = leagueOf(t);
    // "Football game" and "hockey record" are about the sport
    if (league && (LEAGUES[league].name.toLowerCase() === t || /scores?|schedule|today|tonight|fixtures|results/.test(s))) return { kind: 'league', league, view: 'games' };
    const found = asTeam(t);
    if (found) return found;
  }
  const league = leagueOf(s);
  if (league && !/^(?:football|basketball|baseball|hockey|prem|serie a|march madness)$/.test(s)) return { kind: 'league', league, view: 'games' };
  const today = new RegExp(`^(.+?)${WHEN.replace('*', '+')}$`).exec(s)?.[1];
  const all = NAMES.get(clean(s));
  if (ONLY.has(clean(s)) || (all?.length === 1 && !isSoccer(all[0].league) && clean(s) === clean(all[0].name) && s.includes(' '))) return asTeam(s);
  return today ? (leagueOf(today) && today.length < 6 ? { kind: 'league', league: leagueOf(today)!, view: 'games' } : asTeam(today)) : null;
}

export interface Side { id: string; name: string; badge: string | null; score: number | null }
export interface Game { id: string; home: Side; away: Side; at: number | null; state: 'done' | 'soon' | 'live' | 'off'; status: string; venue: string | null; league: string; round: number; season: string }
type Event = Record<'idEvent' | 'strTimestamp' | 'dateEvent' | 'strHomeTeam' | 'strAwayTeam' | 'intHomeScore' | 'intAwayScore' | 'strStatus' | 'strHomeTeamBadge' | 'strAwayTeamBadge' | 'strVenue' | 'strLeague' | 'idHomeTeam' | 'idAwayTeam' | 'intRound' | 'strSeason' | 'strPostponed', string | null>;

const DONE = /^(?:FT|AOT|AET|PEN|AP|Match Finished|After Over Time|AOT\/SO)$/i;
export function readGame(e: Event, now: number): Game {
  const at = e.strTimestamp ? Date.parse(`${e.strTimestamp.replace(/(?:Z|\+00:00)?$/, '')}Z`) : null;
  const n = (v: string | null) => (v === null || v === '' ? null : Number(v));
  const side = (id: string | null, name: string | null, badge: string | null, score: string | null): Side => ({ id: id ?? '', name: name ?? '', badge: badge ? `${badge}/tiny` : null, score: n(score) });
  const status = e.strStatus ?? '';
  const home = side(e.idHomeTeam, e.strHomeTeam, e.strHomeTeamBadge, e.intHomeScore);
  const away = side(e.idAwayTeam, e.strAwayTeam, e.strAwayTeamBadge, e.intAwayScore);
  const scored = home.score !== null && away.score !== null;
  const state = e.strPostponed === 'yes' || /^(?:PST|POST|CANC|ABD|SUSP)/i.test(status) ? 'off' : DONE.test(status) ? 'done' : !scored || /^(?:NS|TBD)?$/i.test(status) ? (scored && at !== null && now - at > 5 * 3_600_000 ? 'done' : 'soon') : at !== null && now - at > 8 * 3_600_000 ? 'done' : 'live';
  return { id: e.idEvent ?? '', home, away, at: at !== null && Number.isFinite(at) ? at : null, state, status, venue: e.strVenue || null, league: e.strLeague ?? '', round: Number(e.intRound ?? 0), season: e.strSeason ?? '' };
}

const BASE = 'https://www.thesportsdb.com/api/v1/json/123';
async function events(path: string, signal: AbortSignal): Promise<Game[]> {
  const r = await getJson<Record<string, Event[] | null>>(`${BASE}/${path}`, signal);
  const list = Object.values(r)[0];
  return Array.isArray(list) ? list.map((e) => readGame(e, Date.now())) : [];
}
const byTime = (a: Game, b: Game) => (a.at ?? 0) - (b.at ?? 0);
const unique = (g: Game[]) => [...new Map(g.map((x) => [x.id, x])).values()].sort(byTime);
/** Weeks counted one after the other. Playoff rounds have codes like 160 instead. */
const plainRound = (n: number) => n > 0 && n < 60;

export interface TeamGames { last: Game | null; next: Game | null; now: Game | null; /** The last game might have been a more recent one away from home. */ homeOnly: boolean }
export async function fetchTeam(t: Team, signal: AbortSignal): Promise<TeamGames> {
  const [next, last] = await Promise.all([events(`eventsnext.php?id=${t.id}`, signal), events(`eventslast.php?id=${t.id}`, signal)]);
  let all = [...next, ...last];
  const league = LEAGUES[t.league];
  const from = next.find((g) => plainRound(g.round)) ?? last.find((g) => plainRound(g.round));
  if (league.rounds && from) {
    const weeks = [from.round, from.round - 1, from.round - 2].filter(plainRound);
    const got = await Promise.allSettled(weeks.map((r) => events(`eventsround.php?id=${league.id}&r=${r}&s=${from.season}`, signal)));
    all = [...got.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])), ...all];
  }
  const mine = unique(all.filter((g) => g.home.id === t.id || g.away.id === t.id));
  return { last: mine.filter((g) => g.state === 'done').at(-1) ?? null, now: mine.find((g) => g.state === 'live') ?? null, next: mine.find((g) => g.state === 'soon' && (g.at ?? Infinity) > Date.now() - 3 * 3_600_000) ?? null, homeOnly: !league.rounds };
}
/** This week's games where a whole week can be had, otherwise some of yesterday's, today's and tomorrow's. */
export async function fetchLeague(l: LeagueId, signal: AbortSignal): Promise<{ games: Game[]; all: boolean }> {
  const { id, rounds } = LEAGUES[l];
  if (rounds) {
    const [next] = await events(`eventsnextleague.php?id=${id}`, signal);
    const from = next ?? (await events(`eventspastleague.php?id=${id}`, signal))[0];
    if (from && from.round > 0) {
      const weeks = [from.round, ...(plainRound(from.round - 1) ? [from.round - 1] : [])];
      const got = await Promise.all(weeks.map((r) => events(`eventsround.php?id=${id}&r=${r}&s=${from.season}`, signal)));
      // Last week's only until this week's has started
      const games = unique(got[0].some((g) => g.state !== 'soon') || !got[1] ? got[0] : got.flat());
      if (games.length) return { games, all: true };
    }
  }
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const got = await Promise.all([-1, 0, 1].map((n) => events(`eventsday.php?d=${day(n)}&l=${id}`, signal)));
  return { games: unique(got.flat()), all: false };
}
/** One game by its number, for a result that's dropped off the lists. */
export const fetchGame = async (id: string, signal: AbortSignal): Promise<Game | null> => (await events(`lookupevent.php?id=${id}`, signal))[0] ?? null;
export async function fetchVersus(a: Team, b: Team, signal: AbortSignal): Promise<Game[]> {
  const e = (x: Team, y: Team) => events(`searchevents.php?e=${encodeURIComponent(`${x.name} vs ${y.name}`.replace(/ /g, '_'))}`, signal);
  return unique((await Promise.all([e(a, b), e(b, a)])).flat().filter((g) => [g.home.id, g.away.id].includes(a.id) && [g.home.id, g.away.id].includes(b.id)));
}
export interface Row { rank: number; id: string; team: string; badge: string | null; played: number; won: number; drawn: number; lost: number; points: number }
export async function fetchTable(l: LeagueId, signal: AbortSignal): Promise<Row[]> {
  const r = await getJson<{ table?: Record<string, string>[] | null }>(`${BASE}/lookuptable.php?l=${LEAGUES[l].id}`, signal);
  if (!r.table?.length) throw new RemoteError(`There's no ${LEAGUES[l].name} table to show right now.`);
  return r.table.map((t) => ({ rank: Number(t.intRank), id: t.idTeam, team: t.strTeam, badge: t.strBadge || null, played: Number(t.intPlayed), won: Number(t.intWin), drawn: Number(t.intDraw), lost: Number(t.intLoss), points: Number(t.intPoints) }));
}
