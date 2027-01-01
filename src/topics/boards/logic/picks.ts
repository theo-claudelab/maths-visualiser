import type { Game } from '@/topics/sports/logic/sports';
import { inside } from './board';
import type { Board, Item } from './board';

export type Side = 'h' | 'a' | 'd';
/** A game as it's kept on the board, as the scores can't be looked up for long. `won` once it's over, `x` if it never was. */
export interface Match { h: string; a: string; at: number; won?: Side | 'x'; s?: string }
export type Round = Extract<Item, { kind: 'round' }>;
export type Picks = Extract<Item, { kind: 'picks' }>;

const WEEK = 7 * 86_400_000;
// From noon on Tuesday (UTC), so Monday night's game is in with the weekend's
const FIRST = 5.5 * 86_400_000;
export const weekOf = (at: number) => Math.floor((at - FIRST) / WEEK);
export const roundId = (card: string, week: number) => `round:${card}:${week}`;
export const picksId = (card: string, week: number, me: string) => `picks:${card}:${week}:${me}`;
const GRACE = 60_000;

export function toMatch(g: Game): Match {
  const { home: h, away: a } = g;
  const over = g.state === 'done' && h.score !== null && a.score !== null;
  return { h: h.name.slice(0, 60), a: a.name.slice(0, 60), at: g.at!, ...(over && { won: h.score! > a.score! ? 'h' : h.score! < a.score! ? 'a' : 'd', s: `${h.score}–${a.score}` }), ...(g.state === 'off' && { won: 'x' as const }) };
}
/** What needs changing on the board, now that these games have been looked up. */
export function freshRounds(b: Board, card: string, games: Game[]): Omit<Round, 'at'>[] {
  const out = new Map<string, Omit<Round, 'at'>>();
  for (const g of games) {
    if (!g.id || g.at === null) continue;
    const m = toMatch(g);
    // A game that's been moved stays in the week it was picked in
    const old = (inside(b, card, 'round') as Round[]).find((r) => r.games[g.id]);
    const week = old?.week ?? weekOf(g.at);
    const id = roundId(card, week);
    const was = out.get(id) ?? (b[id]?.kind === 'round' && !b[id].gone ? (b[id] as Round) : { id, kind: 'round' as const, in: card, week, games: {} });
    const now = was.games[g.id];
    if (now && now.at === m.at && now.won === m.won && now.s === m.s) continue;
    // Once there's a result it stays, unless there's a better one
    if (now?.won && now.won !== 'x' && !m.won) continue;
    out.set(id, { id, kind: 'round', in: card, week, games: { ...was.games, [g.id]: m } });
  }
  return [...out.values()];
}
/** A pick counts if it was made before the game started. */
export const counts = (p: Picks, id: string, m: Match): Side | null => (p.picks[id] && p.picks[id][1] <= m.at + GRACE ? p.picks[id][0] : null);

export interface Standing { by: string; name: string; right: number; of: number }
export function leaderboard(b: Board, card: string, week?: number): Standing[] {
  const rounds = new Map((inside(b, card, 'round') as Round[]).map((r) => [r.week, r]));
  const all = new Map<string, Standing & { at: number }>();
  for (const p of inside(b, card, 'picks') as Picks[]) {
    if (week !== undefined && p.week !== week) continue;
    const s = all.get(p.by) ?? { by: p.by, name: p.name, right: 0, of: 0, at: 0 };
    if (p.at >= s.at) (s.name = p.name), (s.at = p.at);
    for (const [id, m] of Object.entries(rounds.get(p.week)?.games ?? {})) {
      const mine = counts(p, id, m);
      if (!mine || !m.won || m.won === 'x') continue;
      s.of++;
      if (mine === m.won) s.right++;
    }
    all.set(p.by, s);
  }
  return [...all.values()].sort((x, y) => y.right - x.right || x.of - y.of || x.name.localeCompare(y.name)).map(({ by, name, right, of }) => ({ by, name, right, of }));
}
/** Games long enough ago to be over that still have no result. */
export const unsettled = (b: Board, card: string, now: number): string[] =>
  (inside(b, card, 'round') as Round[]).flatMap((r) => Object.entries(r.games).filter(([, m]) => !m.won && now - m.at > 2.5 * 3_600_000 && now - m.at < 30 * 86_400_000).sort((x, y) => x[1].at - y[1].at).map(([id]) => id));
