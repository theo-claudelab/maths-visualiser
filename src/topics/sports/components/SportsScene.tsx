import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { Chip, Panel, cx } from '@/core/ui/primitives';
import { LEAGUES, fetchLeague, fetchTable, fetchTeam, fetchVersus, isSoccer } from '../logic/sports';
import type { Game, LeagueId, Side, SportsQuery, Team } from '../logic/sports';

/** Ask again every couple of minutes, so a game that's on keeps up. */
const usePulse = () => Math.floor(useNow(30_000).getTime() / 120_000);

export function SportsScene({ problem: p }: { problem: SportsQuery }) {
  if (p.kind === 'team') return <TeamView key={p.teams[0].id} teams={p.teams} />;
  if (p.kind === 'versus') return <Versus a={p.a} b={p.b} />;
  if (p.kind === 'league') return <LeagueView league={p.league} table={p.view === 'table'} />;
  return <Board />;
}

const Source = () => <p className="text-center text-xs text-muted">Scores from TheSportsDB. They can run a few minutes behind.</p>;

function TeamView({ teams }: { teams: Team[] }) {
  const ask = useAsk();
  const [which, setWhich] = useState(0);
  const t = teams[which];
  const got = useRemote(`team:${t.id}:${usePulse()}`, (s) => fetchTeam(t, s), 300);
  const d = got.data && [got.data.now, got.data.last, got.data.next].some((g) => !g || g.home.id === t.id || g.away.id === t.id) ? got.data : undefined;
  return (
    <AnswerLayout>
      {teams.length > 1 && <div className="flex justify-center gap-2">{teams.map((x, i) => <Chip key={x.id} active={i === which} onClick={() => setWhich(i)}>{x.name} ({LEAGUES[x.league].name})</Chip>)}</div>}
      {!d ? (
        <Waiting remote={got} what={`the ${t.name} games`} />
      ) : (
        <>
          {d.now && <Big g={d.now} me={t.id} label="On now" />}
          {d.last && <Big g={d.last} me={t.id} label={d.homeOnly ? 'Last home game' : 'Last game'} />}
          {d.next && <Big g={d.next} me={t.id} label="Next game" />}
          {!d.now && !d.last && !d.next && <Panel className="text-center">No {t.name} games to show right now.</Panel>}
          {d.homeOnly && d.last && <p className="text-center text-sm text-balance text-muted">Only home results are free to show for the {LEAGUES[t.league].name}, so there may have been an away game since.</p>}
        </>
      )}
      <div className="text-center"><Chip onClick={() => ask(`${LEAGUES[t.league].name} scores`)}>All {LEAGUES[t.league].name} games</Chip></div>
      <Elsewhere q={`${t.name} score`} small />
      <Source />
    </AnswerLayout>
  );
}

const day = (at: number, now: Date) => {
  const d = new Date(at);
  const gap = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  if (gap === 0) return d.getHours() >= 17 ? 'Tonight' : 'Today';
  if (gap === 1) return 'Tomorrow';
  if (gap === -1) return 'Yesterday';
  return d.toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric', ...(Math.abs(gap) > 300 && { year: 'numeric' }) });
};
const clock = (at: number) => new Date(at).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
/** "Q3", "HT" and the like, in words where there are some. */
const STATUS: Record<string, string> = { HT: 'Half-time', '1H': '1st half', '2H': '2nd half', OT: 'Overtime', ET: 'Extra time', P: 'Penalties', BT: 'Break' };
const saying = (g: Game, now: Date) => (g.state === 'live' ? `Live · ${STATUS[g.status] ?? g.status}` : g.state === 'off' ? 'Postponed' : g.state === 'done' ? `Final${g.at ? ` · ${day(g.at, now)}` : ''}` : g.at ? `${day(g.at, now)}, ${clock(g.at)}` : 'Time to be announced');

function Badge({ side, size }: { side: Side; size: string }) {
  const [bad, setBad] = useState(false);
  return side.badge && !bad ? <img src={side.badge} alt="" loading="lazy" onError={() => setBad(true)} className={cx('object-contain', size)} /> : <span aria-hidden className={cx('flex items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-muted', size)}>{side.name.split(' ').at(-1)!.slice(0, 3).toUpperCase()}</span>;
}

/** American leagues put the visitors first, soccer the home team. */
const inOrder = (g: Game): [Side, Side] => (/NFL|NBA|MLB|NHL|NCAA/.test(g.league) ? [g.away, g.home] : [g.home, g.away]);
const won = (g: Game, s: Side) => g.state === 'done' && (s.score ?? 0) > ((s === g.home ? g.away : g.home).score ?? 0);

function Big({ g, me, label }: { g: Game; me?: string; label: string }) {
  const ask = useAsk();
  const now = useNow(60_000);
  const mine = me === g.home.id ? g.home : me === g.away.id ? g.away : null;
  const other = mine === g.home ? g.away : g.home;
  const result = g.state === 'done' && mine && mine.score !== null && other.score !== null ? (mine.score > other.score ? 'Won' : mine.score < other.score ? 'Lost' : 'Drew') : null;
  return (
    <Panel title={label} actions={result ? <span className={cx('rounded-full px-2.5 py-0.5 text-sm font-semibold', result === 'Won' ? 'bg-good-soft text-good' : result === 'Lost' ? 'bg-bad-soft text-bad' : 'bg-surface-2')}>{result}</span> : g.state === 'live' ? <span className="flex items-center gap-1.5 text-sm font-semibold text-bad"><i className="size-2 animate-pulse rounded-full bg-bad" />Live</span> : undefined}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
        {inOrder(g).map((s, i) => (
          <button key={s.id} type="button" onClick={() => ask(`${s.name} score`)} className={cx('flex min-w-0 flex-col items-center gap-2 hover:text-accent', i ? 'order-3' : 'order-1')}>
            <Badge side={s} size="size-14 sm:size-16" />
            <span className={cx('text-sm text-balance', won(g, s) && 'font-semibold')}>{s.name}</span>
          </button>
        ))}
        <div className="order-2 min-w-0 px-1">
          {g.state === 'soon' || g.state === 'off' || g.home.score === null ? (
            <p className="text-xl font-semibold">{g.at && g.state === 'soon' ? clock(g.at) : '–'}</p>
          ) : (
            <p className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{inOrder(g).map((s) => s.score).join(' – ')}</p>
          )}
          <p className="mt-1 text-sm text-balance text-muted">{g.state === 'soon' && g.at ? day(g.at, now) : saying(g, now)}</p>
        </div>
      </div>
      {g.venue && <p className="mt-4 text-center text-xs text-muted">{g.venue}</p>}
    </Panel>
  );
}

function Games({ games }: { games: Game[] }) {
  const now = useNow(60_000);
  const ask = useAsk();
  const days = [...new Set(games.map((g) => (g.at ? day(g.at, now) : 'Date to be announced')))];
  return days.map((d) => (
    <Panel key={d} title={d}>
      <ul className="trickle divide-y divide-line">
        {games.filter((g) => (g.at ? day(g.at, now) : 'Date to be announced') === d).map((g) => (
          <li key={g.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              {inOrder(g).map((s) => (
                <button key={s.id} type="button" onClick={() => ask(`${s.name} score`)} className={cx('flex w-full items-center gap-2.5 text-left hover:text-accent', won(g, s) ? 'font-semibold' : g.state === 'done' && 'text-muted')}>
                  <Badge side={s} size="size-6 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {g.state !== 'soon' && <span className="tabular-nums">{s.score}</span>}
                </button>
              ))}
            </div>
            <span className={cx('w-20 shrink-0 text-right text-xs', g.state === 'live' ? 'font-semibold text-bad' : 'text-muted')}>{g.state === 'soon' ? (g.at ? clock(g.at) : '') : g.state === 'done' ? 'Final' : saying(g, now)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  ));
}

function LeagueView({ league, table }: { league: LeagueId; table: boolean }) {
  const ask = useAsk();
  const name = LEAGUES[league].name;
  const pulse = usePulse();
  const got = useRemote(table ? null : `league:${league}:${pulse}`, (s) => fetchLeague(league, s), 300);
  const rows = useRemote(table ? `table:${league}` : null, (s) => fetchTable(league, s), 300);
  return (
    <AnswerLayout>
      <div className="flex [scrollbar-width:none] gap-2 overflow-x-auto py-1">
        {isSoccer(league) && <><span className="shrink-0"><Chip active={!table} onClick={() => ask(`${name} scores`)}>Games</Chip></span><span className="shrink-0"><Chip active={table} onClick={() => ask(`${name} table`)}>Table</Chip></span></>}
        {(Object.keys(LEAGUES) as LeagueId[]).filter((l) => l !== league && isSoccer(l) === isSoccer(league)).map((l) => <span key={l} className="shrink-0"><Chip onClick={() => ask(`${LEAGUES[l].name} ${table ? 'table' : 'scores'}`)}>{LEAGUES[l].name}</Chip></span>)}
      </div>
      {table ? (
        !rows.data || rows.stale ? <Waiting remote={rows} what={`the ${name} table`} /> : (
          <Panel title={`${name}, top ${rows.data.length}`}>
            <table className="w-full text-sm tabular-nums">
              <thead className="text-xs text-muted"><tr><th className="pb-2 text-left font-normal" colSpan={2}>Team</th>{['P', 'W', 'D', 'L'].map((h) => <th key={h} className="w-8 pb-2 text-right font-normal">{h}</th>)}<th className="w-10 pb-2 text-right font-normal">Pts</th></tr></thead>
              <tbody>{rows.data.map((r) => <tr key={r.id} className="border-t border-line"><td className="w-6 py-3 text-muted">{r.rank}</td><td className="py-3 font-medium">{r.team}</td>{[r.played, r.won, r.drawn, r.lost].map((v, i) => <td key={i} className="text-right text-muted">{v}</td>)}<td className="text-right font-semibold">{r.points}</td></tr>)}</tbody>
            </table>
          </Panel>
        )
      ) : !got.data || got.stale ? (
        <Waiting remote={got} what={`the ${name} games`} />
      ) : got.data.games.length ? (
        <Games games={got.data.games} />
      ) : (
        <Panel className="text-center">No {name} games around now.</Panel>
      )}
      {got.data && !got.data.all && got.data.games.length > 0 && <p className="text-center text-sm text-balance text-muted">These are some of the games. Ask for a team, like “{league === 'nba' ? 'Lakers' : league === 'mlb' ? 'Yankees' : league === 'nhl' ? 'Bruins' : name}{league === 'nba' || league === 'mlb' || league === 'nhl' ? ' score' : ' news'}”, for more.</p>}
      <Elsewhere q={`${name} ${table ? 'table' : 'scores'}`} small />
      <Source />
    </AnswerLayout>
  );
}

function Versus({ a, b }: { a: Team; b: Team }) {
  const got = useRemote(`versus:${[a.id, b.id].sort().join()}:${usePulse()}`, (s) => fetchVersus(a, b, s), 300);
  const games = got.stale ? undefined : got.data;
  const next = games?.find((g) => g.state === 'soon' || g.state === 'live');
  const past = games?.filter((g) => g.state === 'done').reverse() ?? [];
  return (
    <AnswerLayout>
      {!games ? <Waiting remote={got} what={`${a.name} and ${b.name} games`} /> : (
        <>
          {next && <Big g={next} label={next.state === 'live' ? 'On now' : 'Next time they meet'} />}
          {past[0] && <Big g={past[0]} label="A recent game between them" />}
          {!next && !past.length && <Panel className="text-center">No games between them to show right now.</Panel>}
        </>
      )}
      <Elsewhere q={`${a.name} vs ${b.name}`} small />
      <Source />
    </AnswerLayout>
  );
}

function Board() {
  const ask = useAsk();
  const month = useNow(3_600_000).getMonth();
  const on = (Object.keys(LEAGUES) as LeagueId[]).filter((l) => !LEAGUES[l].months.length || (LEAGUES[l].months as readonly number[]).includes(month));
  return (
    <AnswerLayout>
      <div className="py-2 text-center"><h2 className="text-2xl font-semibold">Which sport?</h2><p className="mt-1 text-sm text-muted">Or type a team, like “Knicks score”.</p></div>
      <div className="trickle grid grid-cols-2 gap-2 sm:grid-cols-3">{on.map((l) => <button key={l} type="button" onClick={() => ask(`${LEAGUES[l].name} scores`)} className="rounded-2xl border border-line bg-surface/80 px-4 py-4 text-left font-medium transition hover:border-accent/50 active:scale-[0.98]">{LEAGUES[l].name}</button>)}</div>
    </AnswerLayout>
  );
}
