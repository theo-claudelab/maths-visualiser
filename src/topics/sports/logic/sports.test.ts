import { describe, expect, it } from 'vitest';
import { readGame, readSports, teams } from './sports';

const jan = new Date(2027, 0, 4);
describe('reading', () => {
  it.each([
    ['Lakers score', 'Los Angeles Lakers'], ['did the lakers win last night', 'Los Angeles Lakers'], ['when do the Chiefs play next', 'Kansas City Chiefs'], ["what's the score of the celtics game", 'Boston Celtics'], ['next Knicks game', 'New York Knicks'], ['LA Lakers', 'Los Angeles Lakers'], ['are the bills playing today', 'Buffalo Bills'], ['arsenal fixtures', 'Arsenal'], ['lakers', 'Los Angeles Lakers'], ['cowboys game tonight', 'Dallas Cowboys'], ['eagles schedule', 'Philadelphia Eagles'],
  ])('%s', (q, name) => expect(readSports(q, jan)).toMatchObject({ kind: 'team', teams: [{ name }] }));
  it('guesses by the season when a name is shared', () => {
    expect(readSports('giants score', jan)).toMatchObject({ teams: [{ league: 'nfl' }, { league: 'mlb' }] });
    expect(readSports('giants score', new Date(2027, 5, 4))).toMatchObject({ teams: [{ league: 'mlb' }, { league: 'nfl' }] });
  });
  it.each([['nba scores', 'nba', 'games'], ['nfl games today', 'nfl', 'games'], ['Premier League table', 'epl', 'table'], ['epl', 'epl', 'games'], ['mls schedule', 'mls', 'games'], ['hockey scores', 'nhl', 'games']])('%s', (q, league, view) => expect(readSports(q, jan)).toEqual({ kind: 'league', league, view }));
  it('pairs', () => expect(readSports('lakers vs celtics', jan)).toMatchObject({ kind: 'versus', a: { name: 'Los Angeles Lakers' }, b: { name: 'Boston Celtics' } }));
  it.each(['heat', 'magic', 'jazz', 'liverpool', 'barcelona', 'kings', 'games', 'sun', 'who invented basketball', 'football', 'snake game', 'jets', 'record', 'test score', 'z score', 'bears', 'mercury'])('leaves %s alone', (q) => expect(readSports(q, jan)).toBeNull());
});
it('has every team once', () => expect(new Set(teams.map((t) => t.id)).size).toBe(teams.length));
it('reads a game', () => {
  const e = { idEvent: '1', strTimestamp: '2027-01-01T01:00:00', dateEvent: '', strHomeTeam: 'A', strAwayTeam: 'B', intHomeScore: '3', intAwayScore: '0', strStatus: 'Q2', strHomeTeamBadge: null, strAwayTeamBadge: null, strVenue: '', strLeague: 'NFL', idHomeTeam: '1', idAwayTeam: '2', intRound: '17', strSeason: '2026', strPostponed: 'no' };
  const at = Date.UTC(2027, 0, 1, 1);
  expect(readGame(e, at + 3_600_000)).toMatchObject({ at, state: 'live', home: { score: 3 }, away: { score: 0 }, venue: null });
  expect(readGame({ ...e, strStatus: 'FT' }, at)).toMatchObject({ state: 'done' });
  expect(readGame({ ...e, intHomeScore: null, intAwayScore: null, strStatus: 'NS' }, at)).toMatchObject({ state: 'soon' });
});
