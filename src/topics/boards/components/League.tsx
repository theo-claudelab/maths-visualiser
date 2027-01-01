import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useNow } from '@/core/live/useNow';
import { useRefresh } from '@/core/live/useRefresh';
import { useRemote } from '@/core/live/useRemote';
import { dayOf, dateOf } from '@/core/log';
import { LOCALE } from '@/core/region';
import { SPRING } from '@/core/ui/motion';
import { Button, Segmented, cx } from '@/core/ui/primitives';
import { LEAGUES, fetchGame, fetchLeague, isSoccer } from '@/topics/sports/logic/sports';
import type { Game, LeagueId } from '@/topics/sports/logic/sports';
import { inside } from '../logic/board';
import { counts, freshRounds, leaderboard, picksId, unsettled, weekOf } from '../logic/picks';
import type { Match, Picks, Side } from '../logic/picks';
import { BOX } from './bits';
import type { Of } from './bits';

const isLeague = (x: string): x is LeagueId => x in LEAGUES;
/** Picking who'll win, with a table of who's best at it. */
export function League({ card, board, put, me }: Of<'league'>) {
  const league = isLeague(card.league) ? card.league : 'nfl';
  const now = useNow(30_000);
  const games = useRemote(`picks:${league}`, (s) => fetchLeague(league, s));
  useRefresh(games.retry, 5);
  // Results nobody was here to see, a few at a time
  const late = unsettled(board, card.id, now.getTime()).slice(0, 4).join();
  const old = useRemote(late && games.data ? `picks-late:${late}` : null, async (s) => (await Promise.allSettled(late.split(',').map((id) => fetchGame(id, s)))).flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : [])), 1500);
  const ready = !!board.board;
  useEffect(() => {
    const known = new Set(inside(board, card.id, 'round').flatMap((r) => Object.keys(r.games)));
    const found: Game[] = [...(games.data?.games ?? []), ...(old.data ?? [])].filter((g) => known.has(g.id) || g.state === 'soon' || g.state === 'live' || (g.at ?? 0) > Date.now() - 7 * 86_400_000);
    if (ready) freshRounds(board, card.id, found).forEach((r) => put(r));
    // Only when there's news, or two phones could go back and forth over it
  }, [games.data, old.data, ready, card.id]);

  const week = weekOf(now.getTime());
  const rounds = inside(board, card.id, 'round').sort((a, b) => a.week - b.week);
  const open = (r: (typeof rounds)[number]) => Object.values(r.games).some((m) => !m.won && m.at > now.getTime() - 6 * 3_600_000);
  // The week with games still to come, or else the last there was
  const first = rounds.find((r) => r.week >= week - 1 && open(r)) ?? rounds.at(-1);
  const [chosen, setChosen] = useState<number | null>(null);
  const at = Math.max(0, rounds.findIndex((r) => r.week === (chosen ?? first?.week)));
  const round = rounds[at];
  const [view, setView] = useState<'all' | 'week'>('all');
  const table = leaderboard(board, card.id, view === 'week' ? round?.week : undefined);
  const list = useMemo(() => Object.entries(round?.games ?? {}).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1)), [round]);
  const everyone = (inside(board, card.id, 'picks') as Picks[]).filter((p) => p.week === round?.week);
  const mine = everyone.find((p) => p.by === me.id);
  const pick = (id: string, side: Side) => {
    const picks = { ...mine?.picks };
    if (picks[id]?.[0] === side) delete picks[id];
    else picks[id] = [side, Date.now()];
    put({ id: picksId(card.id, round.week, me.id), kind: 'picks', in: card.id, week: round.week, by: me.id, name: me.name || 'Someone', picks });
  };
  // A new name on the next pick isn't enough for someone who's just put theirs in
  useEffect(() => {
    if (mine && me.name && mine.name !== me.name) put({ id: mine.id, kind: 'picks', in: card.id, week: mine.week, by: me.id, name: me.name, picks: mine.picks });
  }, [me.name]);
  const days = [...new Set(list.map(([, m]) => dayOf(new Date(m.at))))];
  const todo = list.filter(([id, m]) => m.at > now.getTime() && !m.won && !mine?.picks[id]).length;
  return (
    <>
      <label className="mb-3 flex items-center gap-2 text-sm text-muted">Games from
        <select value={league} onChange={(e) => put({ ...card, league: e.target.value })} disabled={everyone.length > 0} className={`${BOX} h-10 flex-1 disabled:opacity-60`}>{(Object.keys(LEAGUES) as LeagueId[]).map((l) => <option key={l} value={l}>{LEAGUES[l].name}</option>)}</select>
      </label>
      {table.length > 0 && (
        <div className="mb-4 rounded-2xl bg-surface-2/60 p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2"><p className="font-medium">Leaderboard</p><Segmented<'all' | 'week'> size="sm" label="Leaderboard for" value={view} onChange={setView} options={[{ value: 'all', label: 'Overall' }, { value: 'week', label: 'Week' }]} /></div>
          <ol>{table.map((s, i) => <motion.li key={s.by} layout transition={SPRING} className="flex items-center gap-2 py-1"><span aria-hidden className="w-6 text-center text-muted tabular-nums">{s.right && s.right === table[0].right ? '👑' : i + 1}</span><span className={cx('min-w-0 flex-1 truncate', s.by === me.id && 'font-semibold')}>{s.name}{s.by === me.id && ' (you)'}</span><span className="tabular-nums"><b className="text-lg font-semibold">{s.right}</b> <span className="text-xs text-muted">of {s.of}</span></span></motion.li>)}</ol>
        </div>
      )}
      {rounds.length > 1 && (
        <div className="mb-1 flex items-center justify-between"><Button size="sm" variant="ghost" aria-label="The week before" disabled={at === 0} onClick={() => setChosen(rounds[at - 1].week)}>‹</Button><span className="text-sm text-muted">{round?.week === week ? 'This week' : round?.week === week + 1 ? 'Next week' : round?.week === week - 1 ? 'Last week' : list[0] && dateOf(days[0]).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })}</span><Button size="sm" variant="ghost" aria-label="The week after" disabled={at >= rounds.length - 1} onClick={() => setChosen(rounds[at + 1].week)}>›</Button></div>
      )}
      {!list.length ? (
        <p role="status" className="py-4 text-center text-sm text-balance text-muted">{games.error && !games.data ? <>Can't get the games right now. <button type="button" className="underline" onClick={games.retry}>Try again</button></> : games.data ? `No ${LEAGUES[league].name} games coming up. Try another league.` : 'Getting the games…'}</p>
      ) : (
        days.map((d) => (
          <section key={d} className="mt-3">
            <h3 className="mb-1.5 text-sm text-muted">{dateOf(d).toLocaleDateString(LOCALE, { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
            <ul className="space-y-2">{list.filter(([, m]) => dayOf(new Date(m.at)) === d).map(([id, m]) => <Row key={id} id={id} m={m} now={now.getTime()} draws={isSoccer(league)} mine={mine?.picks[id]?.[0] ?? null} all={everyone} me={me.id} onPick={(s) => pick(id, s)} />)}</ul>
          </section>
        ))
      )}
      {todo > 0 && <p className="mt-3 text-center text-xs text-balance text-muted">{todo} left to pick. You can change your mind until each one starts, and nobody sees your picks before then.</p>}
    </>
  );
}
function Row({ id, m, now, draws, mine, all, me, onPick }: { id: string; m: Match; now: number; draws: boolean; mine: Side | null; all: Picks[]; me: string; onPick: (s: Side) => void }) {
  const shut = m.at <= now || !!m.won;
  const by = (s: Side) => (shut ? all.filter((p) => counts(p, id, m) === s).map((p) => (p.by === me ? 'You' : p.name)) : []);
  const others = all.filter((p) => p.by !== me && p.picks[id]).length;
  const side = (s: Side, name: string) => {
    const on = mine === s;
    const right = m.won === s;
    return (
      <button key={s} type="button" aria-pressed={on} disabled={shut} onClick={() => onPick(s)} className={cx('min-h-12 min-w-0 rounded-xl border px-2.5 py-2 text-center text-sm leading-tight font-medium transition active:scale-[0.97] disabled:active:scale-100', s === 'd' ? 'w-14 shrink-0' : 'flex-1', right ? 'border-good bg-good-soft' : on ? 'border-accent bg-accent-soft' : 'border-line', !shut && !on && 'hover:border-accent/50', shut && !right && m.won && 'opacity-60')}>
        <span className="break-words">{name}</span>
        {by(s).length > 0 && <span className="mt-0.5 block text-xs font-normal break-words text-muted">{by(s).join(', ')}</span>}
      </button>
    );
  };
  return (
    <li>
      <div role="group" aria-label={`${m.a} at ${m.h}`} className="flex items-stretch gap-1.5">{side('h', m.h)}{draws && side('d', 'Draw')}{side('a', m.a)}</div>
      <p className="mt-1 text-center text-xs text-muted">{m.won === 'x' ? 'Called off' : m.won ? `${m.s}${mine ? (mine === m.won ? ' · ✓ You got it' : ' · Not this time') : ''}` : shut ? 'Started, so picks are closed' : `${new Date(m.at).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })}${others ? ` · ${others} other${others === 1 ? ' has' : 's have'} picked` : ''}`}</p>
    </li>
  );
}
