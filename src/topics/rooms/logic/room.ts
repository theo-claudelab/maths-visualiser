/** Letters and numbers that can't be mistaken for each other. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => ALPHABET[n % 32]).join('');
export const roomQuestion = (code: string) => `room ${code}`;

export interface RoomQuery { code: string | null; /** Going in to run a quiz, and what it's about if that was said. */ quiz?: string }
export function readRoom(input: string): RoomQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:(?:join|enter) )?(?:the )?room(?: code)?:? ([a-z\d]{3}[ -]?[a-z\d]{3})$/i.exec(s);
  if (m) {
    const code = m[1].toUpperCase().replace(/[ -]/, '');
    if (/^[A-HJ-NP-Z2-9]{6}$/.test(code) && (/\d/.test(code) || m[1] === m[1].toUpperCase())) return { code };
  }
  const q = /^(?:(?:start|host|run|make|play|new|create) )?(?:an? )?(?:(?:live|group|class|party|multiplayer|friends) quiz|quiz (?:game|party|night|my friends|with friends)|trivia(?: game| night| with friends)?)(?: (?:on|about|for|with) (.{1,60}))?$|^(?:start|host|run) an? quiz(?: (?:on|about|for|with) (.{1,60}))?$/i.exec(s);
  if (q) return { code: null, quiz: (q[1] ?? q[2] ?? '').replace(/^(?:my )?friends$/i, '') };
  return /^(?:(?:start|make|create|open|join|new|live|study|game|group|quiz) )*(?:an? )?(?:(?:new|live|study|game|group|quiz) )*rooms?$|^(?:play|solve|study|practi[cs]e|quiz|work)(?: (?:a )?(?:games?|problems|math))? (?:together|with (?:my |a )?friends?)$|^(?:multiplayer|two player)(?: games?)?$|^(?:quiz|math) (?:race|battle)$/i.test(s) && !/^(?:game|group|open|an?) room$|^room$/i.test(s) ? { code: null } : null;
}

export interface Ask { q: string; topic: string }
/** What the room is doing. The newest one wins, and everyone carries a copy, so it survives anyone leaving. */
export type Stage = { v: number; by: string } & (
  | { kind: 'lobby' }
  | { kind: 'solve'; ask: Ask }
  | { kind: 'race'; asks: Ask[]; topic: string }
  | { kind: 'noughts' | 'four'; players: [string, string] }
  | QuizStage
);
/** A quiz goes one question at a time, run by whoever started it, so it stays small enough to send every second. */
export interface QuizStage {
  kind: 'quiz';
  host: string;
  title: string;
  n: number;
  of: number;
  phase: 'ask' | 'show' | 'end';
  q: string;
  options: string[];
  right: number;
  /** Everyone's points before this question, or after it once it's been shown. */
  scores: Record<string, number>;
  names: Record<string, string>;
  /** What each person chose, and what it got them, once it's shown. */
  picks: Record<string, [number, number]>;
}
/** What one person has done on this stage. */
export interface Play {
  v: number;
  /** Solve: what they answered, and whether it was right. Race: how many they've done and got right, and how long it took. */
  answer?: string;
  right?: boolean;
  tries?: number;
  at?: number;
  score?: number;
  ms?: number;
  /** Games: where they've gone, in order. */
  moves?: number[];
}
export interface State { stage: Stage; play: Play; wave?: { e: string; n: number } }
export interface Member { pub: string; name: string; since: number; state: State | null }

export const LOBBY: Stage = { v: 0, by: '', kind: 'lobby' };
const later = (a: Stage, b: Stage) => a.v > b.v || (a.v === b.v && a.by > b.by);

const str = (x: unknown, most: number): x is string => typeof x === 'string' && x.length <= most;
const short = (x: unknown, ok: (v: unknown) => boolean) => !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length <= 16 && Object.entries(x).every(([k, v]) => k.length <= 20 && k !== '__proto__' && ok(v));
const count = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 1e6;
const isQuiz = (g: QuizStage) =>
  str(g.host, 20) && str(g.title, 60) && count(g.n) && count(g.of) && ['ask', 'show', 'end'].includes(g.phase) && str(g.q, 200) && Array.isArray(g.options) && g.options.length === 4 && g.options.every((o) => str(o, 80)) && count(g.right) && g.right < 4 &&
  short(g.scores, count) && short(g.names, (v) => str(v, 20)) && short(g.picks, (v) => Array.isArray(v) && v.length === 2 && count(v[1]) && Number.isInteger(v[0]) && v[0] >= -1 && v[0] < 4);
const isAsk = (x: unknown): x is Ask => !!x && typeof x === 'object' && str((x as Ask).q, 200) && str((x as Ask).topic, 40);
/** Anyone can send anything to a room, so what comes back is checked before it's used. */
export function readState(x: unknown): State | null {
  const s = x as State | null;
  const g = s?.stage;
  if (!g || typeof g.v !== 'number' || !Number.isSafeInteger(g.v) || !str(g.by, 20)) return null;
  const ok = g.kind === 'lobby' || (g.kind === 'solve' && isAsk(g.ask)) || (g.kind === 'race' && Array.isArray(g.asks) && g.asks.length <= 10 && g.asks.every(isAsk) && str(g.topic, 40)) || ((g.kind === 'noughts' || g.kind === 'four') && Array.isArray(g.players) && g.players.length === 2 && g.players.every((p) => str(p, 20))) || (g.kind === 'quiz' && isQuiz(g));
  if (!ok) return null;
  const p = s.play;
  const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);
  const play: Play = { v: num(p?.v) ?? -1, ...(str(p?.answer, 80) && { answer: p.answer }), right: p?.right === true, tries: num(p?.tries), at: num(p?.at), score: num(p?.score), ms: num(p?.ms), moves: Array.isArray(p?.moves) ? p.moves.filter((n) => Number.isInteger(n) && n >= 0 && n < 42).slice(0, 42) : undefined };
  const wave = s.wave && str(s.wave.e, 8) && WAVES.includes(s.wave.e) && num(s.wave.n) !== undefined ? { e: s.wave.e, n: s.wave.n } : undefined;
  return { stage: g, play, ...(wave && { wave }) };
}
export const WAVES = ['👋', '👍', '🎉', '😂', '🤔', '🔥'];

export const newest = (mine: Stage, members: Member[]): Stage => members.reduce((best, m) => (m.state && later(m.state.stage, best) ? m.state.stage : best), mine);
/** Someone's play, if it's for this stage and not one before it. */
export const playOf = (m: Member | undefined, stage: Stage): Play | null => (m?.state && m.state.stage.v === stage.v && m.state.stage.by === stage.by && m.state.play.v === stage.v ? m.state.play : null);

/** The two players' moves put back in turn: first one's, second one's, first one's… */
export function interleave(a: number[], b: number[]): { at: number; who: 0 | 1 }[] {
  const out: { at: number; who: 0 | 1 }[] = [];
  const taken = new Set<number>();
  for (let i = 0; ; i++) {
    const who = (i % 2) as 0 | 1;
    const at = (who ? b : a)[i >> 1];
    if (at === undefined || taken.has(at)) return out;
    taken.add(at);
    out.push({ at, who });
  }
}
export type Cells = (0 | 1 | null)[];
const LINES3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LINES4 = Array.from({ length: 42 }, (_, i) => i).flatMap((i) => {
  const [r, c] = [Math.floor(i / 7), i % 7];
  return [[0, 1], [1, 0], [1, 1], [1, -1]].flatMap(([dr, dc]) => (r + 3 * dr < 6 && c + 3 * dc < 7 && c + 3 * dc >= 0 ? [[0, 1, 2, 3].map((k) => (r + k * dr) * 7 + c + k * dc)] : []));
});
export interface Table { cells: Cells; turn: 0 | 1; won: { who: 0 | 1; line: number[] } | null; over: boolean; last: number | null }
/** The board from everyone's moves. Connect four's rows count from the top, and a counter falls as far as it can. */
export function table(kind: 'noughts' | 'four', a: number[], b: number[]): Table {
  const cells: Cells = Array(kind === 'four' ? 42 : 9).fill(null);
  let won: Table['won'] = null;
  let [count, last] = [0, null as number | null];
  for (const { at, who } of interleave(a, b)) {
    if (won || at >= cells.length || (kind === 'four' && at < 35 && cells[at + 7] === null)) break;
    cells[at] = who;
    count++;
    last = at;
    const line = (kind === 'four' ? LINES4 : LINES3).find((l) => l.every((i) => cells[i] === who));
    if (line) won = { who, line };
  }
  return { cells, turn: (count % 2) as 0 | 1, won, over: !!won || count === cells.length, last };
}
/** Where a counter dropped in a column lands, or null if it's full. */
export function drop(cells: Cells, column: number): number | null {
  for (let r = 5; r >= 0; r--) if (cells[r * 7 + column] === null) return r * 7 + column;
  return null;
}
