import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAsk, useEnter } from '@/core/ask';
import { newSyncCode } from '@/core/sync/code';
import { by } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { SPRING } from '@/core/ui/motion';
import { Button, Panel } from '@/core/ui/primitives';
import { draw } from '@/core/ui/qr';
import { cardsOf } from '../logic/board';
import type { Board, Card } from '../logic/board';
import { deleteBoard, dropCopy, readMe, startBoard, useBoard, writeMe } from '../logic/live';
import type { Me } from '../logic/live';
import { shareDeck, tooLong } from '../logic/study';
import { boardQuestion, boards, dropBoard, keepBoard } from '../logic/store';
import { deckQuestion, decks } from '@/topics/flashcards/logic/flashcards';
import type { Deck } from '@/topics/flashcards/logic/flashcards';
import { LEAGUES } from '@/topics/sports/logic/sports';
import type { LeagueId } from '@/topics/sports/logic/sports';
import type { BoardQuery, Starter } from '../logic/store';
import { BOX } from './bits';
import { CardView } from './cards';

export function BoardsScene({ problem: p }: { problem: BoardQuery }) {
  if (p.kind === 'open') return <Open key={p.code} code={p.code} />;
  return <AnswerLayout>{p.kind === 'list' && <List />}{p.kind === 'new' && p.what === 'study' ? <StartStudy /> : p.kind === 'new' ? <Start key={`${p.name}${p.league}`} {...p} /> : <Start name="" />}</AnswerLayout>;
}

function List() {
  const ask = useAsk();
  const all = boards.use();
  if (!all.length) return null;
  return (
    <Panel title="Your boards">
      <ul className="divide-y divide-line">{all.map((b) => <li key={b.code}><button type="button" onClick={() => ask(boardQuestion(b.name))} className="flex w-full items-center justify-between gap-3 py-3.5 text-left font-medium hover:text-accent">{b.name}<span aria-hidden className="text-muted">→</span></button></li>)}</ul>
    </Panel>
  );
}

/** A league with games on at this time of year. */
const inSeason = (): LeagueId => by<LeagueId[]>(['nfl', 'nba', 'mlb'], ['epl']).find((l) => !LEAGUES[l].months.length || (LEAGUES[l].months as readonly number[]).includes(new Date().getMonth())) ?? 'mls';
const STARTERS: Record<string, [string, (id: () => string, made: () => number, league: LeagueId) => { id: string }[]]> = {
  split: ['Shared costs', (id, made) => [{ id: id(), kind: 'split', title: 'Who paid for what', money: by('USD', 'GBP'), made: made() }]],
  league: ['Picks', (id, made, league) => [{ id: id(), kind: 'league', title: `${LEAGUES[league].name} picks`, league, made: made() }]],
  trip: ['Trip', (id, made) => [{ id: id(), kind: 'list', title: 'To pack', made: made() }, { id: id(), kind: 'poll', title: 'Where should we eat?', options: ['Tacos', 'Pizza', 'Sushi'], made: made() }]],
  game: ['Game night', (id, made) => [{ id: id(), kind: 'scores', title: 'Scores', made: made() }, { id: id(), kind: 'poll', title: 'What should we play?', options: ['Cards', 'Charades', 'Mario Kart'], made: made() }]],
  any: ['Family', (id, made) => [{ id: id(), kind: 'list', title: 'Shopping', made: made() }, { id: id(), kind: 'note', text: 'Anyone with the link can add to this board.', made: made() }]],
};
const SET_UP = {
  split: { icon: '💸', title: 'Split costs with friends', note: 'Put in who paid for what, and it works out the fewest payments that make it fair.', go: 'Start it' },
  league: { icon: '🏈', title: 'Pick the winners', note: 'Everyone picks who’ll win each week, and the scores are kept for you.', go: 'Start it' },
};
function StartStudy() {
  const ask = useAsk();
  const all = decks.use();
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const go = async (d: Deck) => {
    const on = boards.get().find((b) => b.code === d.shared?.code);
    if (on) return ask(boardQuestion(on.name));
    setState('busy');
    const name = await shareDeck(d);
    if (name) ask(boardQuestion(name));
    else setState('failed');
  };
  return (
    <Panel className="py-8! text-center">
      <p aria-hidden className="text-5xl">🔥</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Study with friends</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">{all.length ? 'Choose a set of flashcards. Send the link, and you’ll see each other’s streaks.' : 'Make a set of flashcards first. Then send it with a link, and see each other’s streaks.'}</p>
      <div className="mx-auto mt-5 flex max-w-sm flex-col gap-2">{all.length ? all.slice(0, 12).map((d) => <Button key={d.id} className="h-12! justify-between!" disabled={state === 'busy' || tooLong(d)} onClick={() => void go(d)}><span className="truncate">{d.name}</span><span className="text-xs text-muted">{tooLong(d) ? 'Too long to share' : `${d.cards.length} cards`}</span></Button>) : <Button variant="primary" className="h-12!" onClick={() => ask(deckQuestion(null))}>Make some flashcards</Button>}</div>
      {state === 'failed' && <p role="alert" className="mt-3 text-sm text-warn">That didn't go through. Check your connection, or try again later if sharing is down.</p>}
    </Panel>
  );
}
function Start({ name: first, what, league }: { name: string; what?: Starter; league?: LeagueId }) {
  const ask = useAsk();
  const kit = what === 'split' || what === 'league' ? SET_UP[what] : null;
  const [name, setName] = useState(first);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const go = async () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    setWrong(false);
    const code = newSyncCode();
    const now = Date.now();
    let k = 0;
    const own = what === 'split' ? STARTERS.split : what === 'league' ? STARTERS.league : null;
    const set = own ?? (/trip|vacation|holiday/i.test(n) ? STARTERS.trip : /game|team|club/i.test(n) ? STARTERS.game : STARTERS.any);
    const items = [{ id: 'board', kind: 'board', name: n }, ...set[1](() => crypto.randomUUID(), () => now + k++, league ?? inSeason())].map((i) => ({ ...i, at: now }));
    const ok = await startBoard(code, Object.fromEntries(items.map((i) => [i.id, i])) as unknown as Board);
    setBusy(false);
    if (!ok) return setWrong(true);
    ask(boardQuestion(keepBoard(code, n)));
  };
  useEnter(first ? () => void go() : null);
  return (
    <Panel className="py-8! text-center">
      <p aria-hidden className="text-5xl">{kit?.icon ?? '👥'}</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{kit?.title ?? (first ? `Start a ${first.toLowerCase()} board?` : 'A page you all share')}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">{kit?.note ?? 'Lists, shared costs, scores and votes that everyone sees change as it happens.'} No accounts: send people the link and they're in.</p>
      <form onSubmit={(e) => (e.preventDefault(), void go())} className="mx-auto mt-5 flex max-w-sm gap-2">
        <input aria-label="Name of the board" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Family" className={`${BOX} h-12 flex-1`} />
        <Button type="submit" variant="primary" className="h-12!" disabled={!name.trim() || busy}>{busy ? 'Starting…' : 'Start it'}</Button>
      </form>
      {wrong && <p role="alert" className="mt-3 text-sm text-warn">That didn't go through. Check your connection, or try again later if sharing is down.</p>}
    </Panel>
  );
}

const SAYS = { offline: "Can't get through right now. What you change is kept, and goes out when you're back.", asleep: 'Paused, as nothing has happened for a while.', locked: "This board can't be read with that link. Ask for it again." };
function Open({ code }: { code: string }) {
  const ask = useAsk();
  const { board, state, put, wake } = useBoard(code);
  const [me, setMe] = useState(readMe);
  const known = boards.use().find((b) => b.code === code);
  const head = board.board?.kind === 'board' ? board.board : null;
  // Its name goes in the box in place of the code, which is what lets people in
  useEffect(() => {
    if (!head) return;
    const was = boards.get().find((b) => b.code === code)?.name;
    const name = keepBoard(code, head.name);
    if (was !== name) ask(boardQuestion(name));
  }, [head?.name, code]);
  const cards = cardsOf(board);
  const leave = () => {
    dropBoard(code);
    dropCopy(code);
    ask('shared boards');
  };
  if (state === 'gone')
    return <AnswerLayout><Panel className="py-8! text-center"><h2 className="text-xl font-semibold">{known ? `“${known.name}” has been deleted` : 'There’s no board with that link'}</h2><p className="mt-2 text-sm text-muted">{known ? 'Someone who had the link deleted it for everyone.' : 'It may have been deleted, or the link isn’t complete.'}</p><Button className="mt-5" onClick={leave}>{known ? 'Take it off my list' : 'Start a new one'}</Button></Panel></AnswerLayout>;
  if (!head) return <AnswerLayout><p role="status" className="py-10 text-center text-muted">{state === 'loading' ? 'Opening the board…' : SAYS[state as keyof typeof SAYS] ?? ''}</p></AnswerLayout>;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="min-w-0 text-2xl font-semibold tracking-tight break-words sm:text-3xl">{known?.name ?? head.name}</h2>
        <Invite code={code} name={head.name} />
      </div>
      {state !== 'ok' && state !== 'loading' && <p role="status" className="flex flex-wrap items-center gap-3 text-sm text-warn">{SAYS[state]}{state === 'asleep' && <Button size="sm" onClick={wake}>Carry on</Button>}</p>}
      {!me.name && <Name onName={(name) => { const m: Me = { ...me, name }; writeMe(m); setMe(m); }} />}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <AnimatePresence initial={false}>
          {cards.map((c) => <motion.div key={c.id} layout="position" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={SPRING} className="min-w-0"><CardView card={c} board={board} put={put} me={me} code={code} /></motion.div>)}
        </AnimatePresence>
      </div>
      <Add put={put} />
      <Leave code={code} name={head.name} leave={leave} />
    </div>
  );
}
function Name({ onName }: { onName: (n: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form onSubmit={(e) => (e.preventDefault(), v.trim() && onName(v.trim()))} className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2/60 p-3">
      <input aria-label="Your first name" value={v} maxLength={20} onChange={(e) => setV(e.target.value)} placeholder="Your first name, so people know who's who" className={`${BOX} h-11 flex-1`} /><Button type="submit" disabled={!v.trim()}>OK</Button>
    </form>
  );
}
function Invite({ code, name }: { code: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [copied, flash] = useFlash();
  const url = `${window.location.origin}/#board=${code}`;
  const qr = useMemo(() => draw(url), [url]);
  const send = () => navigator.share?.({ title: `${name} board`, url }).catch(() => {});
  return (
    <>
      <Button variant="primary" aria-expanded={open} onClick={() => setOpen(!open)}>Invite people</Button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="w-full overflow-hidden">
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface/80 p-5 text-center">
              {qr && <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code that opens this board" shapeRendering="crispEdges" className="w-full max-w-44 rounded-xl"><path fill="#fff" d={`M0 0h${qr.size}v${qr.size}H0z`} /><path fill="#000" d={qr.path} /></svg>}
              <div className="flex flex-wrap justify-center gap-2">{'share' in navigator && <Button variant="primary" onClick={() => void send()}>Send the link</Button>}<Button onClick={() => void navigator.clipboard?.writeText(url).then(flash, () => {})}>{copied ? 'Copied' : 'Copy the link'}</Button></div>
              <p className="max-w-sm text-xs text-balance text-muted">Anyone with the link can see and change this board, so only send it to people you trust. What's on it is locked with a key that's in the link, so Asyou's server can't read it.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
function Add({ put }: { put: ReturnType<typeof useBoard>['put'] }) {
  const base = () => ({ id: crypto.randomUUID(), made: Date.now() });
  const week = () => { const d = new Date(Date.now() + 7 * 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const kinds: [string, () => Omit<Card, 'at'>][] = [
    ['✅ List', () => ({ ...base(), kind: 'list', title: 'List' })],
    ['⏳ Countdown', () => ({ ...base(), kind: 'count', title: 'The big day', date: week() })],
    ['🏆 Scores', () => ({ ...base(), kind: 'scores', title: 'Scores' })],
    ['💸 Costs', () => ({ ...base(), kind: 'split', title: 'Who paid for what', money: by('USD', 'GBP') })],
    ['🏈 Picks', () => { const league = inSeason(); return { ...base(), kind: 'league', title: `${LEAGUES[league].name} picks`, league }; }],
    ['🗳️ Poll', () => ({ ...base(), kind: 'poll', title: 'Which one?', options: ['This', 'That'] })],
    ['📝 Note', () => ({ ...base(), kind: 'note', text: '' })],
  ];
  return <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Add to the board">{kinds.map(([t, make]) => <Button key={t} onClick={() => put(make() as Parameters<typeof put>[0])}>{t}</Button>)}</div>;
}
function Leave({ code, name, leave }: { code: string; name: string; leave: () => void }) {
  const [sure, setSure] = useState(false);
  const [wrong, setWrong] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-sm text-muted">
      <Button size="sm" variant="ghost" onClick={leave}>Take it off my list</Button>
      <Button size="sm" variant="ghost" onBlur={() => setSure(false)} onClick={async () => { if (!sure) return setSure(true); if (await deleteBoard(code)) leave(); else setWrong(true); }}>{sure ? `Delete “${name}” for everyone?` : 'Delete for everyone'}</Button>
      {wrong && <span role="alert" className="text-warn">That didn't go through.</span>}
    </div>
  );
}
