import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { LOCALE } from '@/core/region';
import { Ring } from '@/core/ui/Ring';
import { AnswerLayout } from '@/core/ui/Answer';
import { Rolling } from '@/core/ui/Rolling';
import { useStoredState } from '@/core/ui/hooks';
import { CheckIcon, XIcon } from '@/core/ui/icons';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { play as effect } from '@/topics/eggs/logic/effects';
import { decks } from '@/topics/flashcards/logic/flashcards';
import { SECONDS, findSource, makeQuiz, pointsFor, sources } from '../logic/quiz';
import type { Question } from '../logic/quiz';
import { newCode, playOf, roomQuestion } from '../logic/room';
import type { QuizStage, Stage } from '../logic/room';
import { Face, inkOf } from './RoomsScene';
import type { Room } from './useRoom';

const WAITING = 'quiz-waiting';
/** The questions still to come stay in the host's own tab: nobody else can peek, and a reload doesn't lose them. */
const setKept = (code: string, q: Question[]) => { try { sessionStorage.setItem(`quiz:${code}`, JSON.stringify(q)); } catch { /* lost if the page reloads */ } held = { code, q }; };
let held: { code: string; q: Question[] } | null = null;
const getKept = (code: string): Question[] => {
  if (held?.code === code) return held.q;
  try { return JSON.parse(sessionStorage.getItem(`quiz:${code}`) ?? '[]') as Question[]; } catch { return []; }
};

/** Coming in by asking for a quiz, rather than a room. */
export function QuizDoor({ about }: { about: string }) {
  const ask = useAsk();
  const found = about ? findSource(about, decks.use()) : null;
  const name = found && sources(decks.get()).find((s) => s.id === found)?.name;
  return (
    <AnswerLayout>
      <Panel className="py-9! text-center">
        <div aria-hidden className="mx-auto grid w-28 grid-cols-2 gap-1.5">{COLORS.map((c, i) => <motion.span key={c} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...SPRING, delay: i * 0.08 }} className="grid h-11 place-items-center rounded-xl font-bold text-white" style={{ background: c }}>{'ABCD'[i]}</motion.span>)}</div>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{name ? `Live quiz: ${name}` : 'Live quiz'}</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">Friends join from their phones with a link. Everyone gets the same question at once, and being quick earns more points. Up to 8 people, no account needed.</p>
        {about && !found && <p className="mt-3 text-sm text-warn">There's no quiz on “{about}”. Make a set of flashcards about it, or pick a subject on the next page.</p>}
        <Button variant="primary" className="mt-6 h-12! px-6! text-base!" onClick={() => { const code = newCode(); try { if (found) localStorage.setItem('quiz-source', JSON.stringify(found)); sessionStorage.setItem(WAITING, code); } catch { /* fine without */ } ask(roomQuestion(code)); }}>Make a quiz room</Button>
      </Panel>
    </AnswerLayout>
  );
}

/** What it's about and how long. In an empty room it's only shown to whoever came to run a quiz. */
export function QuizSetup({ room, code, eager }: { room: Room; code: string; eager?: boolean }) {
  const all = sources(decks.use());
  const [kept, setSource] = useStoredState('quiz-source', 'mixed');
  const source = all.some((s) => s.id === kept) ? kept : 'mixed';
  const [count, setCount] = useStoredState<'5' | '10' | '15'>('quiz-count', '10');
  const [mine] = useState(() => { try { return sessionStorage.getItem(WAITING) === code; } catch { return false; } });
  if (eager && !mine) return null;
  const start = () => {
    const title = all.find((s) => s.id === source)!.name.slice(0, 60);
    const [q, ...rest] = makeQuiz(source, Number(count), decks.get());
    if (!q) return;
    setKept(code, rest);
    room.begin({ kind: 'quiz', host: room.me!, title, n: 1, of: rest.length + 1, phase: 'ask', ...q, scores: {}, names: {}, picks: {} });
  };
  const body = (
    <div className="space-y-4">
      <label className="block"><span className="mb-1.5 block text-sm text-muted">What about?</span>
        <select value={source} onChange={(e) => setSource(e.target.value)} className="select h-12 w-full appearance-none rounded-2xl border border-line bg-surface-2/60 px-4 text-[16px]">{all.map((s) => <option key={s.id} value={s.id}>{s.id.startsWith('deck:') ? `My cards: ${s.name}` : s.name}</option>)}</select>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented size="sm" label="How many questions" value={count} onChange={setCount} options={[{ value: '5', label: '5 questions' }, { value: '10', label: '10' }, { value: '15', label: '15' }]} />
        <Button variant="primary" className="h-11! px-6!" onClick={start}>{room.members.length > 1 ? `Start for all ${room.members.length}` : 'Start'}</Button>
      </div>
      {room.members.length < 2 && <p className="text-sm text-muted">Send the invite first, and start once everyone's in. Or try it by yourself.</p>}
    </div>
  );
  return eager ? <Panel title="Your quiz">{body}</Panel> : body;
}

const COLORS = ['#dc2626', '#2563eb', '#a16207', '#15803d'];
/** How long the answer stays up before the next question. */
const PAUSE = 6000;
export function Quiz({ room, stage: s, code }: { room: Room; stage: Stage & QuizStage; code: string }) {
  const host = s.host === room.me;
  const hostHere = room.members.some((m) => m.pub === s.host);
  const names = { ...s.names, ...Object.fromEntries(room.members.map((m) => [m.pub, m.name])) };
  const plays = room.members.map((m) => ({ m, p: playOf(m, s) }));
  const answered = plays.filter((x) => x.p?.at !== undefined).length;
  const everyone = answered === room.members.length;

  // Everyone's clock starts when the question reaches them, so a slow connection doesn't cost points
  const [began, setBegan] = useState(() => Date.now());
  const shownFor = useRef(s.v);
  if (shownFor.current !== s.v) {
    shownFor.current = s.v;
    setBegan(Date.now());
  }
  const now = useNow(100, s.phase !== 'end').getTime();
  const left = s.phase === 'ask' ? Math.max(0, SECONDS - (now - began) / 1000) : 0;
  const mine = room.play.v === s.v ? room.play : null;
  const choice = mine?.at;
  const choose = (i: number) => s.phase === 'ask' && choice === undefined && left > 0 && room.act({ at: i, ms: Date.now() - began });

  const show = () => {
    const picks: QuizStage['picks'] = {};
    const scores = { ...s.scores };
    for (const { m, p } of plays) {
      const at = p?.at !== undefined && p.at >= 0 && p.at < 4 ? p.at : -1;
      const got = pointsFor(at === s.right, p?.ms ?? SECONDS * 1000);
      picks[m.pub] = [at, got];
      scores[m.pub] = (scores[m.pub] ?? 0) + got;
    }
    room.begin({ ...strip(s), phase: 'show', picks, scores, names });
  };
  const next = () => {
    const [q, ...rest] = getKept(code);
    if (!q || s.n >= s.of) return room.begin({ ...strip(s), phase: 'end', names });
    setKept(code, rest);
    room.begin({ ...strip(s), ...q, n: s.n + 1, phase: 'ask', picks: {}, names });
  };
  // The host's page moves things along: once everyone's in, or a few seconds after time so late answers still arrive
  const time = now - began;
  const due = host && (s.phase === 'ask' ? (everyone && time > 800) || time > SECONDS * 1000 + 3000 : s.phase === 'show' && time > PAUSE);
  const acts = useRef({ show, next });
  acts.current = { show, next };
  useEffect(() => {
    if (!due) return;
    if (s.phase === 'ask') acts.current.show();
    else acts.current.next();
  }, [due, s.v, s.phase]);

  const table = Object.entries(s.scores).map(([pub, score]) => ({ pub, score, name: names[pub] ?? 'Someone' })).sort((a, b) => b.score - a.score);
  const won = s.phase === 'end' && table.length > 1 && table[0]?.pub === room.me;
  const [pick, got] = s.picks[room.me ?? ''] ?? [-1, 0];
  useEffect(() => { if (won) effect('party'); }, [won]);

  if (s.phase === 'end') return <Podium title={s.title} table={table} me={room.me} />;
  return (
    <Panel title={s.title} actions={<span className="text-sm text-muted tabular-nums">{s.n} of {s.of}</span>}>
      <div className="flex min-h-28 items-center gap-4">
        <h2 className={cx('min-w-0 flex-1 font-semibold tracking-tight text-balance break-words', s.q.length > 90 ? 'text-lg' : s.q.length > 40 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl')}>{s.q}</h2>
        {s.phase === 'ask' ? (
          <Ring at={left / SECONDS} size={68} width={6} color={left < 5 ? 'var(--bad)' : undefined}><span role="timer" aria-label={`${Math.ceil(left)} seconds left`} className="text-xl font-semibold tabular-nums">{Math.ceil(left)}</span></Ring>
        ) : <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING_SNAPPY} className={cx('shrink-0 text-2xl font-semibold tabular-nums', got ? 'text-good' : 'text-muted')}>{got ? `+${got}` : '0'}</motion.span>}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
        {s.options.map((o, i) => {
          const good = s.phase === 'show' && i === s.right;
          const dim = s.phase === 'show' ? !good : choice !== undefined ? choice !== i : left <= 0;
          const count = Object.values(s.picks).filter(([c]) => c === i).length;
          return (
            <motion.button key={`${s.n}${i}`} type="button" initial={{ opacity: 0, y: 20 }} animate={{ opacity: dim ? 0.4 : 1, y: 0, scale: good || choice === i ? 1.02 : 1 }} transition={{ ...SPRING, delay: s.phase === 'ask' && choice === undefined && time < 400 ? i * 0.06 : 0 }} disabled={s.phase !== 'ask' || choice !== undefined || left <= 0} aria-pressed={choice === i} onClick={() => choose(i)} className={cx('flex min-h-20 items-center gap-3 rounded-2xl px-4 py-3 text-left font-semibold text-white', (good || (choice === i && s.phase === 'ask')) && 'ring-4 ring-fg/25')} style={{ background: COLORS[i] }}>
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-black/25 text-sm">{good ? <CheckIcon size={18} strokeWidth={3} /> : s.phase === 'show' && pick === i ? <XIcon size={18} strokeWidth={3} /> : 'ABCD'[i]}</span>
              <span className={cx('min-w-0 flex-1 break-words', o.length > 40 ? 'text-sm' : 'text-base')}>{o}</span>
              {s.phase === 'show' && count > 0 && <span className="text-sm tabular-nums opacity-90">{count}</span>}
            </motion.button>
          );
        })}
      </div>
      <p role="status" className="mt-4 min-h-6 text-center text-sm text-muted">
        {s.phase === 'ask' ? (choice !== undefined ? (everyone ? 'Everyone’s in' : `Locked in. ${answered} of ${room.members.length} have answered`) : left <= 0 ? "Time's up" : room.members.length > 1 ? `${answered} of ${room.members.length} have answered` : '') : pick === s.right ? 'Correct!' : pick < 0 ? "You didn't answer that one" : 'Not this time'}
      </p>
      {s.phase === 'show' && <Scores table={table} picks={s.picks} me={room.me} />}
      <div className="mt-4 flex justify-center gap-2">
        {host && s.phase === 'show' && <Button variant="primary" onClick={next}>{s.n >= s.of ? 'See who won' : 'Next question'}</Button>}
        {(host || !hostHere) && <Button variant="ghost" onClick={() => room.begin({ ...strip(s), phase: 'end', names })}>{host ? 'Stop here' : 'The host has left. See the scores'}</Button>}
      </div>
    </Panel>
  );
}
const strip = ({ v: _v, by: _by, ...s }: Stage & QuizStage): QuizStage => s;

interface Row { pub: string; name: string; score: number }
function Scores({ table, picks, me }: { table: Row[]; picks: QuizStage['picks']; me: string | null }) {
  return (
    <ol className="mt-4 space-y-1.5 border-t border-line pt-4">
      <AnimatePresence initial={false}>
        {table.map((r, i) => (
          <motion.li layout key={r.pub} transition={SPRING} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5', r.pub === me && 'bg-accent-soft')}>
            <span className="w-5 text-right text-sm text-muted tabular-nums">{i + 1}</span>
            <Face m={r} size="size-7 text-xs" />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            {picks[r.pub]?.[1] > 0 && <span className="text-xs text-good tabular-nums">+{picks[r.pub][1]}</span>}
            <span className="font-semibold tabular-nums"><Rolling>{r.score.toLocaleString(LOCALE)}</Rolling></span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

function Podium({ title, table, me }: { title: string; table: Row[]; me: string | null }) {
  const place = table.findIndex((r) => r.pub === me);
  // Second, first, third, the way they stand
  const steps = [1, 0, 2].filter((i) => table[i]);
  return (
    <Panel title={title} className="text-center">
      <h2 role="status" className="text-2xl font-semibold tracking-tight">{!table.length ? 'No scores this time' : table.length === 1 ? `${table[0].score.toLocaleString(LOCALE)} points` : place === 0 ? 'You won!' : `${table[0].name} won`}</h2>
      {table.length > 1 && (
        <div className="mx-auto mt-6 flex max-w-sm items-end justify-center gap-2">
          {steps.map((i) => {
            const r = table[i];
            return (
              <div key={r.pub} className="min-w-0 flex-1">
                <motion.div initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 1.1 - i * 0.3 + 0.35 }} className="flex flex-col items-center"><Face m={r} size={i ? 'size-11' : 'size-14 text-xl'} /><span className="mt-1.5 w-full truncate text-sm font-medium">{r.name}</span></motion.div>
                <motion.div initial={{ height: 0 }} animate={{ height: [128, 92, 64][i] }} transition={{ ...SPRING, delay: 1.1 - i * 0.3 }} className="mt-2 overflow-hidden rounded-t-2xl text-white" style={{ background: inkOf(r.pub) }}><p className="pt-2.5 text-2xl font-bold">{i + 1}</p><p className="text-xs tabular-nums opacity-90">{r.score.toLocaleString(LOCALE)}</p></motion.div>
              </div>
            );
          })}
        </div>
      )}
      {table.length > 3 && <ol start={4} className="mx-auto mt-4 max-w-sm space-y-1.5 text-left">{table.slice(3).map((r, i) => <li key={r.pub} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5', r.pub === me && 'bg-accent-soft')}><span className="w-5 text-right text-sm text-muted">{i + 4}</span><span className="min-w-0 flex-1 truncate">{r.name}</span><span className="tabular-nums">{r.score.toLocaleString(LOCALE)}</span></li>)}</ol>}
    </Panel>
  );
}
