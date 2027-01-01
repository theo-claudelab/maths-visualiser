import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import type { CheckResult } from '@/core/steps/types';
import { AnswerLayout } from '@/core/ui/Answer';
import { Verdict } from '@/core/ui/CheckBar';
import { useFlash } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { SPRING, SPRING_SNAPPY } from '@/core/ui/motion';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { play as effect } from '@/topics/eggs/logic/effects';
import { nextQuestion, open } from '@/topics/practice/logic/bank';
import { MIXES, SKILLS, nameOf } from '@/topics/practice/logic/practice';
import { WAVES, drop, newCode, playOf, roomQuestion, table } from '../logic/room';
import type { Ask, Member, RoomQuery, Stage } from '../logic/room';
import { Quiz, QuizDoor, QuizSetup } from './Quiz';
import { useRoom } from './useRoom';
import type { Room } from './useRoom';

export const INKS = ['#4f46e5', '#0f766e', '#be123c', '#a16207', '#7e22ce', '#0369a1', '#c2410c', '#4d7c0f'];
export const inkOf = (pub: string) => INKS[parseInt(pub.slice(0, 4), 16) % INKS.length] ?? INKS[0];
export function Face({ m, size = 'size-10' }: { m: Pick<Member, 'pub' | 'name'>; size?: string }) {
  return <span aria-hidden style={{ background: inkOf(m.pub) }} className={cx('flex shrink-0 items-center justify-center rounded-full font-semibold text-white', size)}>{[...m.name][0]?.toUpperCase()}</span>;
}

export function RoomsScene({ problem: { code, quiz } }: { problem: RoomQuery }) {
  const [name, setName] = useStoredState('room-name', '');
  const [ready, setReady] = useState(!!name);
  if (!code) return quiz === undefined ? <Door /> : <QuizDoor about={quiz} />;
  if (!ready) return <NameYou code={code} name={name} onName={(n) => (setName(n), setReady(true))} />;
  return <Inside key={code} code={code} name={name} rename={() => setReady(false)} />;
}

function Door() {
  const ask = useAsk();
  const [code, setCode] = useState('');
  const tidy = code.toUpperCase().replace(/[^A-Z\d]/g, '').slice(0, 6);
  return (
    <AnswerLayout>
      <Panel className="py-8! text-center">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Solve or play together</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Make a room and send the link. Everyone in it sees the same question or game, live. Up to 8 people, no account needed.</p>
        <Button variant="primary" className="mt-6 h-12! px-6! text-base!" onClick={() => ask(roomQuestion(newCode()))}>Make a room</Button>
        <form className="mx-auto mt-8 flex max-w-xs gap-2 border-t border-line pt-6" onSubmit={(e) => (e.preventDefault(), tidy.length === 6 && ask(roomQuestion(tidy)))}>
          <input value={tidy} onChange={(e) => setCode(e.target.value)} aria-label="Room code" placeholder="Room code" autoCapitalize="characters" autoComplete="off" spellCheck={false} className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-center font-mono text-[16px] tracking-widest outline-none placeholder:font-sans placeholder:tracking-normal focus:border-accent/60" />
          <Button type="submit" className="h-11!" disabled={tidy.length !== 6}>Join</Button>
        </form>
      </Panel>
    </AnswerLayout>
  );
}

function NameYou({ code, name, onName }: { code: string; name: string; onName: (n: string) => void }) {
  const [n, setN] = useState(name);
  return (
    <AnswerLayout>
      <Panel className="py-8! text-center">
        <h2 className="text-2xl font-semibold">What should people call you?</h2>
        <p className="mt-1 text-sm text-muted">Everyone in room {code} will see it. A first name or nickname is plenty.</p>
        <form className="mx-auto mt-5 flex max-w-xs gap-2" onSubmit={(e) => (e.preventDefault(), n.trim() && onName(n.trim()))}>
          <input autoFocus value={n} maxLength={20} onChange={(e) => setN(e.target.value)} aria-label="Your name" placeholder="Your name" autoComplete="nickname" className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[16px] outline-none focus:border-accent/60" />
          <Button type="submit" variant="primary" className="h-11!" disabled={!n.trim()}>Go in</Button>
        </form>
      </Panel>
    </AnswerLayout>
  );
}

function Inside({ code, name, rename }: { code: string; name: string; rename: () => void }) {
  const room = useRoom(code, name);
  const ask = useAsk();
  const [copied, flash] = useFlash();
  const link = `${window.location.origin}/?q=${encodeURIComponent(roomQuestion(code))}`;
  const share = () => ('share' in navigator && matchMedia('(pointer: coarse)').matches ? navigator.share({ title: 'Join my room on Asyou', url: link }).catch(() => {}) : navigator.clipboard?.writeText(link).then(() => flash(), () => {}));
  if (room.trouble === 'full')
    return <AnswerLayout><Panel className="text-center"><p className="text-lg font-semibold">Room {code} is full</p><p className="mt-1 text-sm text-muted">8 people is the most. You'll go in if someone leaves.</p><Button className="mt-4" onClick={() => ask('live room')}>Make another</Button></Panel></AnswerLayout>;
  if (room.asleep) return <AnswerLayout><Panel className="text-center"><p className="text-lg font-semibold">Still there?</p><p className="mt-1 text-sm text-muted">You've been quiet for a while, so the room is paused here.</p><Button variant="primary" className="mt-4" onClick={room.wake}>Go back in</Button></Panel></AnswerLayout>;
  const { stage } = room;
  return (
    <AnswerLayout>
      <Panel>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0"><span className="block text-xs text-muted">Room</span><span className="font-mono text-2xl font-semibold tracking-[0.15em]">{code}</span></p>
          <Button variant={room.members.length < 2 ? 'primary' : 'secondary'} onClick={share}>{copied ? 'Link copied' : 'Invite'}</Button>
        </div>
        <ul aria-label="Who's here" className="mt-4 flex flex-wrap gap-2">
          <AnimatePresence initial={false}>
            {room.members.map((m) => (
              <motion.li key={m.pub} layout initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={SPRING} className="relative flex items-center gap-2 rounded-full border border-line bg-surface-2/60 py-1 pr-3 pl-1">
                <Face m={m} size="size-7 text-sm" />
                <span className="max-w-32 truncate text-sm">{m.name}</span>
                {m.pub === room.me && <button type="button" onClick={rename} className="text-xs text-muted underline underline-offset-2 hover:text-fg">you</button>}
                <Wave m={m} />
              </motion.li>
            ))}
          </AnimatePresence>
          {!room.members.length && <li className="shimmer h-9 w-28 rounded-full!" role="status" aria-label="Going in" />}
        </ul>
        {room.trouble === 'offline' && <p role="alert" className="mt-3 text-sm text-warn">Can't reach the room. Still trying…</p>}
        {room.members.length === 1 && <p className="mt-3 text-sm text-muted">Just you so far. Send the link and people will pop up here.</p>}
      </Panel>
      {room.me && (
        <AnimatePresence mode="wait">
          <motion.div key={stage.kind === 'quiz' ? `quiz${stage.n}${stage.host}` : `${stage.v}${stage.by}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12, transition: { duration: 0.12 } }} transition={SPRING} className="space-y-5">
            {stage.kind === 'solve' ? <Solve room={room} stage={stage} /> : stage.kind === 'race' ? <Race room={room} stage={stage} /> : stage.kind === 'lobby' ? null : stage.kind === 'quiz' ? <Quiz room={room} stage={stage} code={code} /> : <Match room={room} stage={stage} />}
          </motion.div>
        </AnimatePresence>
      )}
      {room.me && stage.kind === 'lobby' && <QuizSetup room={room} code={code} eager />}
      {room.me && !(stage.kind === 'quiz' && stage.phase !== 'end') && <Choose room={room} code={code} />}
      {room.members.length > 1 && <div role="group" aria-label="Send a reaction" className="flex justify-center gap-1">{WAVES.map((e) => <motion.button key={e} type="button" whileTap={{ scale: 1.5 }} transition={SPRING_SNAPPY} onClick={() => room.wave(e)} className="flex size-11 items-center justify-center rounded-full text-2xl hover:bg-surface-2">{e}</motion.button>)}</div>}
      <p className="text-center text-xs text-muted">Anyone with the link can come in. Nothing is kept once everyone has gone.</p>
    </AnswerLayout>
  );
}

/** A reaction floating up from whoever sent it. */
function Wave({ m }: { m: Member }) {
  const n = m.state?.wave?.n ?? 0;
  const first = useRef(n);
  const [show, setShow] = useState<number | null>(null);
  useEffect(() => {
    if (n === first.current) return;
    first.current = n;
    setShow(n);
    const t = setTimeout(() => setShow(null), 1800);
    return () => clearTimeout(t);
  }, [n]);
  return <AnimatePresence>{show !== null && <motion.span key={show} aria-hidden initial={{ opacity: 0, y: 0, scale: 0.4 }} animate={{ opacity: 1, y: -34, scale: 1.3 }} exit={{ opacity: 0, y: -60 }} className="pointer-events-none absolute left-2 z-10 text-3xl">{m.state?.wave?.e}</motion.span>}</AnimatePresence>;
}

const TOPICS = ['mixed', 'linear', 'percentages', 'algebra', 'mixed-science', 'us-history', 'geography', 'spanish', 'mixed-advanced'];
function make(topic: string, count: number): Ask[] {
  const asked: Ask[] = [];
  while (asked.length < count) {
    const a = nextQuestion({ topic, length: count, asked: asked.map((x) => ({ ...x, seed: '', mark: null })) });
    asked.push({ q: a.q, topic: a.topic });
  }
  return asked;
}
function Choose({ room, code }: { room: Room; code: string }) {
  const ask = useAsk();
  const [topic, setTopic] = useStoredState('room-topic', 'mixed');
  const [sure, setSure] = useState<string | null>(null);
  const [quizzing, setQuizzing] = useState(false);
  const others = room.members.filter((m) => m.pub !== room.me);
  const going = room.stage.kind !== 'lobby';
  const card = (id: string, title: string, about: string, start: () => void, alone = true) => (
    <button
      key={id}
      type="button"
      disabled={!alone && !others.length}
      onClick={() => {
        // Starting something new ends it for everyone, so that takes a second tap
        if (going && !finished(room) && others.length && sure !== id) return setSure(id);
        setSure(null);
        start();
      }}
      className={cx('rounded-2xl border p-4 text-left transition active:scale-[0.98] disabled:opacity-50', sure === id ? 'border-warn bg-surface-2' : 'border-line bg-surface/80 hover:border-accent/50')}
    >
      <span className="block font-semibold">{sure === id ? 'Tap again to switch' : title}</span>
      <span className="mt-0.5 block text-sm text-muted">{sure === id ? 'This ends what everyone is doing now.' : about}</span>
    </button>
  );
  const game = (kind: 'noughts' | 'four') => () => {
    const last = room.stage.kind === kind ? room.stage.players : null;
    const pair: [string, string] = [room.me!, others[0].pub];
    // Whoever went second last time goes first now
    room.begin({ kind, players: last && last[0] === pair[0] && last[1] === pair[1] ? [pair[1], pair[0]] : pair });
  };
  const topics = [...new Set([...TOPICS, topic])];
  return (
    <Panel title={going ? 'Next' : 'What shall we do?'}>
      <div className="mb-3 flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1">
        {topics.map((t) => <span key={t} className="shrink-0"><Chip active={t === topic} onClick={() => setTopic(t)}>{nameOf(t)}</Chip></span>)}
        <select aria-label="Another topic" value="" onChange={(e) => e.target.value && setTopic(e.target.value)} className="h-8 shrink-0 rounded-full border border-line bg-surface px-3 text-[13px]">
          <option value="">More…</option>
          {[...MIXES, ...SKILLS].filter((s) => !topics.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{nameOf(s.id)}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {card('solve', 'Solve together', 'One question, everyone has a go', () => room.begin({ kind: 'solve', ask: make(topic, 1)[0] }))}
        {card('race', 'Quiz race', 'Five questions, first to finish', () => room.begin({ kind: 'race', asks: make(topic, 5), topic }))}
        {card('quiz', 'Live quiz', 'Buttons, a timer and a podium', () => setQuizzing(true))}
        {card('noughts', 'Tic-tac-toe', others.length ? `You and ${others[0].name}` : 'Needs two people', game('noughts'), false)}
        {card('four', 'Connect four', others.length ? `You and ${others[0].name}` : 'Needs two people', game('four'), false)}
      </div>
      {quizzing && <div className="mt-4 border-t border-line pt-4"><QuizSetup room={room} code={code} /></div>}
      <button type="button" onClick={() => ask('')} className="mt-4 text-sm text-muted underline underline-offset-2 hover:text-fg">Leave the room</button>
    </Panel>
  );
}
function finished({ stage, members }: Room): boolean {
  if (stage.kind === 'solve') return members.every((m) => playOf(m, stage)?.right);
  if (stage.kind === 'race') return members.every((m) => (playOf(m, stage)?.at ?? 0) >= stage.asks.length);
  if (stage.kind === 'quiz') return stage.phase === 'end';
  if (stage.kind === 'noughts' || stage.kind === 'four') return boardOf(members, stage).over || !stage.players.every((p) => members.some((m) => m.pub === p));
  return true;
}

/** A question with somewhere to answer it. */
function Answering({ ask, onTry, done, button = 'Check' }: { ask: Ask; onTry: (answer: string, r: CheckResult) => void; done: boolean; button?: string }) {
  const question = useMemo(() => open(ask.q, ask.topic), [ask.q, ask.topic]);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (!question) return <p className="text-center text-muted">This question doesn't work on your version of the page. Reload it, or pick another.</p>;
  const check = () => {
    if (!answer.trim() || done) return;
    const r = question.check(answer);
    setResult(r);
    setAttempt((a) => a + 1);
    if (r.status === 'correct' || r.status === 'incorrect') onTry(answer.trim(), r);
  };
  const like = question.like;
  return (
    <>
      <div className="py-6 text-center">
        {question.say && <p className="mb-2 text-sm text-muted">{question.say}</p>}
        <h2 className={cx('font-semibold tracking-tight text-balance break-words', ask.q.length > 45 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl')}>{ask.q}</h2>
      </div>
      {!done && (
        <form onSubmit={(e) => (e.preventDefault(), check())} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 pl-4 focus-within:border-accent/60 focus-within:ring-4 focus-within:ring-accent/10">
          <input value={answer} onChange={(e) => (setAnswer(e.target.value), setResult(null))} aria-label="Your answer" placeholder={/^(?:a|one|just) /.test(like) ? like : `e.g. ${like}`} autoCapitalize="off" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 bg-transparent font-mono text-[16px] outline-none placeholder:font-sans placeholder:text-muted" />
          <Button type="submit" variant="primary" disabled={!answer.trim()}>{button}</Button>
        </form>
      )}
      <Verdict result={result} attempt={attempt} />
    </>
  );
}

function Solve({ room, stage }: { room: Room; stage: Stage & { kind: 'solve' } }) {
  const mine = room.play.v === stage.v ? room.play : { v: stage.v };
  const all = room.members.map((m) => ({ m, p: playOf(m, stage) }));
  const everyone = all.length > 1 && all.every((x) => x.p?.right);
  useEffect(() => {
    if (everyone) effect('party');
  }, [everyone]);
  return (
    <Panel title={nameOf(stage.ask.topic)}>
      <Answering ask={stage.ask} done={!!mine.right} onTry={(answer, r) => room.act({ answer, right: r.status === 'correct', tries: (mine.tries ?? 0) + 1 })} />
      <ul className="mt-5 space-y-2 border-t border-line pt-4">
        {all.map(({ m, p }) => (
          <li key={m.pub} className="flex items-center gap-3">
            <Face m={m} size="size-8 text-sm" />
            <span className="min-w-0 flex-1 truncate">{m.name}</span>
            {/* Their answer stays hidden until you've got it too */}
            <span className={cx('text-sm', p?.right ? 'font-medium text-good' : 'text-muted')}>{p?.right ? `Got it${mine.right && p.answer ? `: ${p.answer}` : ''}` : p?.tries ? `${p.tries} ${p.tries === 1 ? 'try' : 'tries'} so far` : 'Thinking'}</span>
          </li>
        ))}
      </ul>
      {mine.right && <Button variant="soft" className="mt-4 w-full" onClick={() => room.begin({ kind: 'solve', ask: make(stage.ask.topic, 1)[0] })}>Another one for everyone</Button>}
      {!mine.right && (mine.tries ?? 0) >= 3 && <p className="mt-4 text-center text-sm text-muted">Stuck? <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => window.open(`/?q=${encodeURIComponent(stage.ask.q)}`, '_blank', 'noopener')}>See the working in a new tab</button></p>}
    </Panel>
  );
}

function Race({ room, stage }: { room: Room; stage: Stage & { kind: 'race' } }) {
  const n = stage.asks.length;
  const mine = room.play.v === stage.v ? room.play : { v: stage.v };
  const at = mine.at ?? 0;
  const [began] = useState(() => Date.now());
  const all = room.members.map((m) => ({ m, p: playOf(m, stage) })).sort((a, b) => (b.p?.score ?? 0) - (a.p?.score ?? 0) || (a.p?.ms ?? Infinity) - (b.p?.ms ?? Infinity));
  const over = all.every((x) => (x.p?.at ?? 0) >= n);
  const won = over && all[0]?.m.pub === room.me && all.length > 1;
  useEffect(() => {
    if (won) effect('party');
  }, [won]);
  const answered = (right: boolean) => room.act({ at: at + 1, score: (mine.score ?? 0) + (right ? 1 : 0), ...(at + 1 >= n && { ms: Date.now() - began }) });
  return (
    <Panel title={`${nameOf(stage.topic)} race`} actions={<span className="text-sm text-muted tabular-nums">{Math.min(at + 1, n)} of {n}</span>}>
      {at < n ? (
        <motion.div key={at} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }}>
          <Answering ask={stage.asks[at]} done={false} button="Next" onTry={(_, r) => answered(r.status === 'correct')} />
          <button type="button" onClick={() => answered(false)} className="mt-3 text-sm text-muted underline underline-offset-2 hover:text-fg">Skip this one</button>
        </motion.div>
      ) : (
        <p className="py-4 text-center text-xl font-semibold">{over ? (all.length === 1 ? `${mine.score} out of ${n}` : won ? 'You won!' : `${all[0].m.name} won`) : `${mine.score} out of ${n}. Waiting for the others…`}</p>
      )}
      <ol className="mt-5 space-y-3 border-t border-line pt-4">
        {all.map(({ m, p }, i) => (
          <motion.li layout key={m.pub} transition={SPRING} className="flex items-center gap-3">
            <Face m={m} size="size-8 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-2 text-sm"><span className="truncate">{over && i === 0 && all.length > 1 ? '🏆 ' : ''}{m.name}</span><span className="shrink-0 text-muted tabular-nums">{p?.score ?? 0} right{p?.ms !== undefined && `, ${(p.ms / 1000).toFixed(0)} s`}</span></p>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(1, (p?.at ?? 0) / n) * 100}%`, background: inkOf(m.pub) }} /></span>
            </div>
          </motion.li>
        ))}
      </ol>
      {over && <Button variant="soft" className="mt-5 w-full" onClick={() => room.begin({ kind: 'race', asks: make(stage.topic, n), topic: stage.topic })}>Race again</Button>}
    </Panel>
  );
}

type Game = Stage & { kind: 'noughts' | 'four' };
const boardOf = (members: Member[], stage: Game) => {
  const moves = stage.players.map((p) => playOf(members.find((m) => m.pub === p), stage)?.moves ?? []);
  return table(stage.kind, moves[0], moves[1]);
};
function Match({ room, stage }: { room: Room; stage: Game }) {
  const t = boardOf(room.members, stage);
  const seat = stage.players.indexOf(room.me!);
  const who = stage.players.map((p) => room.members.find((m) => m.pub === p));
  const mine = room.play.v === stage.v ? (room.play.moves ?? []) : [];
  const yours = !t.over && seat === t.turn;
  const go = (i: number | null) => i !== null && yours && t.cells[i] === null && room.act({ moves: [...mine, i] });
  const won = t.won && t.won.who === seat;
  useEffect(() => {
    if (won) effect('party');
  }, [won]);
  const left = who.findIndex((m) => !m);
  const say = t.won ? (won ? 'You win!' : `${who[t.won.who]?.name ?? 'They'} ${who[t.won.who] ? 'wins' : 'win'}`) : t.over ? "It's a draw" : left >= 0 ? 'The other player has left' : yours ? 'Your turn' : `${who[t.turn]?.name}'s turn`;
  const ink = (p: 0 | 1) => (p ? '#eab308' : '#e11d48');
  return (
    <Panel title={stage.kind === 'four' ? 'Connect four' : 'Tic-tac-toe'} actions={seat < 0 ? <span className="text-sm text-muted">Watching</span> : undefined}>
      <div className="mb-3 flex items-center justify-between text-sm">{([0, 1] as const).map((p) => <span key={p} className={cx('flex items-center gap-2', !t.over && t.turn === p && 'font-semibold', p === 1 && 'flex-row-reverse')}><Mark p={p} kind={stage.kind} className="size-5" />{who[p]?.name ?? 'Gone'}</span>)}</div>
      <p role="status" className="mb-4 text-center text-xl font-semibold">{say}</p>
      {stage.kind === 'noughts' ? (
        <div className="mx-auto grid max-w-80 grid-cols-3 gap-2">
          {t.cells.map((c, i) => (
            <button key={i} type="button" disabled={!yours || c !== null} onClick={() => go(i)} aria-label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${c === null ? 'empty' : who[c]?.name}`} className={cx('flex aspect-square items-center justify-center rounded-2xl border bg-surface-2/60', t.won?.line.includes(i) ? 'border-good bg-good-soft' : 'border-line', yours && c === null && 'hover:border-accent/60')}>
              {c !== null && <Mark p={c} kind="noughts" className="size-3/5" draw />}
            </button>
          ))}
        </div>
      ) : (
        <div className="mx-auto grid max-w-md grid-cols-7 overflow-hidden rounded-2xl bg-[#3730a3] p-1.5">
          {[0, 1, 2, 3, 4, 5, 6].map((col) => (
            <button key={col} type="button" disabled={!yours || drop(t.cells, col) === null} onClick={() => go(drop(t.cells, col))} aria-label={`Column ${col + 1}, ${[0, 1, 2, 3, 4, 5].map((r) => t.cells[r * 7 + col]).filter((c) => c !== null).length} filled`} className="group space-y-1 rounded-lg p-0.5 enabled:hover:bg-white/15">
              {[0, 1, 2, 3, 4, 5].map((r) => {
                const i = r * 7 + col;
                const c = t.cells[i];
                return (
                  <span key={r} className="relative block aspect-square rounded-full bg-[#1e1b4b]">
                    {c !== null && <motion.span initial={{ y: `${-(r + 1) * 110}%` }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} style={{ background: ink(c) }} className={cx('absolute inset-[6%] flex items-center justify-center rounded-full ring-2 ring-inset', t.won?.line.includes(i) ? 'ring-white' : 'ring-black/20')}>{i === t.last && !t.won && <i className="size-1/4 rounded-full bg-white/80" />}</motion.span>}
                  </span>
                );
              })}
            </button>
          ))}
        </div>
      )}
      {t.over && seat >= 0 && left < 0 && <Button variant="soft" className="mt-5 w-full" onClick={() => room.begin({ kind: stage.kind, players: [stage.players[1], stage.players[0]] })}>Play again</Button>}
    </Panel>
  );
}
function Mark({ p, kind, className, draw }: { p: 0 | 1; kind: 'noughts' | 'four'; className?: string; draw?: boolean }) {
  if (kind === 'four') return <span aria-hidden className={cx('inline-block rounded-full', className)} style={{ background: p ? '#eab308' : '#e11d48' }} />;
  const line = { initial: draw ? { pathLength: 0 } : false, animate: { pathLength: 1 }, transition: { duration: 0.25 } } as const;
  return (
    <svg aria-hidden viewBox="-10 -10 20 20" className={className} fill="none" strokeWidth={2.6} strokeLinecap="round">
      {p ? <motion.circle r={7} stroke="var(--s2)" {...line} /> : <motion.path d="M-7-7 7 7M7-7-7 7" stroke="var(--s1)" {...line} />}
    </svg>
  );
}
