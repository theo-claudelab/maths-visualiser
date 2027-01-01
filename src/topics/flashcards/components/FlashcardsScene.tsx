import { useEffect, useRef, useState } from 'react';
import { useAsk } from '@/core/ask';
import { dayOf, record } from '@/core/log';
import { say } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { boardQuestion, boards } from '@/topics/boards/logic/store';
import { shareDeck, tellOthers, tooLong } from '@/topics/boards/logic/study';
import { begin, cardLines, checkTyped, deckNamed, deckQuestion, decks, dueCount, dueIn, mark, putBack, readCards, review, waits, withCards } from '../logic/flashcards';
import type { Card, Deck, FlashcardQuery, Go, Grade, Typed } from '../logic/flashcards';

const save = (d: Deck) => decks.set([d, ...decks.get().filter((k) => k.id !== d.id)]);
const cards = (n: number) => `${n} card${n === 1 ? '' : 's'}`;

export function FlashcardsScene({ problem: { name, review: due } }: { problem: FlashcardQuery }) {
  const all = decks.use();
  const deck = name ? deckNamed(name, all) : undefined;
  if (deck) return <Study key={deck.id} deck={deck} />;
  return due && all.length ? <Review /> : <Decks all={all} wanted={name} />;
}

function Decks({ all, wanted }: { all: Deck[]; wanted: string | null }) {
  const ask = useAsk();
  const due = dueCount(all, new Date());
  return (
    <AnswerLayout>
      {all.length > 1 && !wanted && due > 0 && (
        <button type="button" onClick={() => ask('daily review')} className="flex w-full items-center justify-between gap-3 rounded-3xl bg-accent px-5 py-4 text-left text-accent-fg transition active:scale-[0.98]">
          <span><span className="block text-lg font-semibold">Daily review</span><span className="block text-sm opacity-85">{cards(due)} you're about to forget, from all your sets</span></span><span aria-hidden className="text-2xl">→</span>
        </button>
      )}
      {all.length > 0 && !wanted && (
        <div className="grid gap-2 sm:grid-cols-2">
          {all.map((d) => {
            const due = dueIn(d, new Date()).length;
            return (
              <button key={d.id} type="button" onClick={() => ask(deckQuestion(d))} className="min-w-0 rounded-2xl border border-line bg-surface/80 px-4 py-3 text-left backdrop-blur hover:border-accent/50">
                <span className="block truncate font-medium">{d.name}</span>
                <span className="mt-0.5 block text-xs text-muted">{cards(d.cards.length)} · {due ? <b className="font-semibold text-accent">{due} to go over</b> : 'all done for today'}</span>
              </button>
            );
          })}
        </div>
      )}
      <Editor key={wanted ?? ''} start={wanted ?? ''} onDone={(d) => ask(deckQuestion(d))} />
    </AnswerLayout>
  );
}

/** Making a set, or changing one. */
function Editor({ was, start = '', onDone, onCancel }: { was?: Deck; start?: string; onDone: (d: Deck) => void; onCancel?: () => void }) {
  const [name, setName] = useState(was?.name ?? start);
  const [text, setText] = useState(was ? cardLines(was) : '');
  const found = readCards(text);
  const title = name.trim();
  const clash = title && deckNamed(title, decks.get());
  const taken = clash && clash.id !== was?.id;
  return (
    <Panel title={was ? 'Change this set' : 'New set'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!found.cards.length || !title || taken) return;
          const d = withCards(was, was?.id ?? `${Date.now()}`, title, found.cards);
          save(d);
          onDone(d);
        }}
      >
        <label className="block text-sm font-medium" htmlFor="deck-name">Name</label>
        <input id="deck-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Spanish food" autoComplete="off" className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface-2/60 px-4 text-[16px] outline-none placeholder:text-muted focus:border-accent/60 focus:ring-4 focus:ring-accent/10" />
        {taken && <p role="alert" className="mt-1.5 text-sm text-warn">You already have a set called that.</p>}
        <label className="mt-4 block text-sm font-medium" htmlFor="deck-text">Your list</label>
        <p id="deck-help" className="mt-0.5 text-sm text-muted">One card on each line: the term, a dash, then what it means. Pasting from Quizlet or a spreadsheet works too.</p>
        <textarea id="deck-text" aria-describedby="deck-help" value={text} onChange={(e) => setText(e.target.value)} rows={8} spellCheck={false} placeholder={'la manzana - the apple\nel pan - the bread\nla leche - the milk'} className="mt-2 block w-full resize-y rounded-2xl border border-line bg-surface-2/60 px-4 py-3 font-mono text-[16px] leading-relaxed outline-none placeholder:text-muted focus:border-accent/60 focus:ring-4 focus:ring-accent/10 sm:text-sm" />
        <p role="status" className={cx('mt-2 min-h-5 text-sm', found.skipped.length ? 'text-warn' : 'text-muted')}>
          {found.cards.length > 0 && cards(found.cards.length)}
          {found.skipped.length > 0 && `${found.cards.length ? '. ' : ''}${found.skipped.length === 1 ? 'One line has' : `${found.skipped.length} lines have`} no dash, so ${found.skipped.length === 1 ? "it's" : "they're"} left out: “${found.skipped[0].slice(0, 40)}”`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="submit" variant="primary" disabled={!found.cards.length || !title || !!taken}>{was ? 'Save' : 'Make the cards'}</Button>
          {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        </div>
      </form>
    </Panel>
  );
}

type Way = 'flip' | 'type';
const NOTES: Record<Typed, string> = { right: 'Correct!', accents: 'Right, but watch the accents.', spelling: 'Right, but check the spelling.', wrong: 'Not quite.' };

function Study({ deck }: { deck: Deck }) {
  const ask = useAsk();
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const [way, setWay] = useStoredState<Way>('flashcards-way', 'flip');
  const [swapped, setSwapped] = useStoredState<boolean>('flashcards-swapped', false);
  const [go, setGo] = useState<Go>(() => begin(deck, new Date(), false));
  const [turn, setTurn] = useState(0);
  if (editing) return <AnswerLayout><Editor was={deck} onCancel={() => setEditing(false)} onDone={(d) => (setEditing(false), setGo(begin(d, new Date(), false)), ask(deckQuestion(d)))} /></AnswerLayout>;

  const known = deck.cards.filter((c) => c.box >= 3).length;
  const card = deck.cards[go.queue[0]];
  const answer = (grade: Grade) => {
    // Only the first try at a card counts towards progress
    if (!go.missed.includes(go.queue[0])) record('flashcards', grade > 1);
    const next = mark(deck, go, grade, new Date());
    save(next.deck);
    setGo(next.go);
    setTurn((t) => t + 1);
    if (!next.go.queue.length) tellOthers(next.deck);
  };
  return (
    <AnswerLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-semibold">{deck.name}</h2>
          <p className="text-sm text-muted">{cards(deck.cards.length)}, {known} known well</p>
        </div>
        {card && <Segmented<Way> size="sm" label="How to answer" value={way} onChange={setWay} options={[{ value: 'flip', label: 'Flip' }, { value: 'type', label: 'Type' }]} />}
      </div>
      {card ? (
        <>
          <Done go={go} />
          <Ask key={`${turn}${way}${swapped}`} way={way} front={swapped ? card.back : card.front} back={swapped ? card.front : card.back} card={card} again={go.missed.includes(go.queue[0])} onAnswer={answer} />
        </>
      ) : (
        <Panel className="py-8! text-center">
          <h3 className="text-2xl font-semibold" role="status">{go.total ? 'All done' : 'Nothing to go over today'}</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
            {go.total ? (go.missed.length ? `${go.total - go.missed.length} of ${go.total} right first time. The ${go.missed.length === 1 ? 'one' : go.missed.length} you missed will be back tomorrow.` : `Every one right first time.`) : nextUp(deck)}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {go.missed.length > 0 && <Button variant="primary" onClick={() => setGo({ queue: go.missed, missed: [], done: 0, total: go.missed.length })}>Go over the ones you missed</Button>}
            <Button variant={go.missed.length ? 'secondary' : 'primary'} onClick={() => setGo(begin(deck, new Date(), true))}>Go through them all</Button>
          </div>
        </Panel>
      )}
      <div className="flex flex-wrap justify-center gap-1">
        {new Set(deck.cards.map((c) => c.back)).size >= 4 && <Button size="sm" variant="ghost" onClick={() => ask(`live quiz on ${deck.name}`)}>Play it with friends</Button>}
        <Share deck={deck} />
        <Button size="sm" variant="ghost" onClick={() => setSwapped(!swapped)}>Swap sides</Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>
        {/* Two taps, as there's no getting it back */}
        <Button size="sm" variant="ghost" onBlur={() => setSure(false)} onClick={() => (sure ? (decks.set(decks.get().filter((d) => d.id !== deck.id)), ask(deckQuestion(null))) : setSure(true))}>{sure ? 'Tap again to delete' : 'Delete'}</Button>
        <Button size="sm" variant="ghost" onClick={() => ask(deckQuestion(null))}>All sets</Button>
      </div>
    </AnswerLayout>
  );
}
/** Sends the set to friends, or goes to where they are. */
function Share({ deck }: { deck: Deck }) {
  const ask = useAsk();
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const on = boards.use().find((b) => b.code === deck.shared?.code);
  const go = async () => {
    if (on) return ask(boardQuestion(on.name));
    setState('busy');
    const name = await shareDeck(deck);
    if (name) ask(boardQuestion(name));
    else setState('failed');
  };
  if (!on && tooLong(deck)) return null;
  return <Button size="sm" variant="ghost" disabled={state === 'busy'} onClick={() => void go()}>{on ? "Friends' streaks" : state === 'busy' ? 'Sharing…' : state === 'failed' ? 'That didn’t work. Try again' : 'Study with friends'}</Button>;
}
const Done = ({ go }: { go: Go }) => <div role="progressbar" aria-valuemin={0} aria-valuemax={go.total} aria-valuenow={go.done} aria-label="Cards done" className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(go.done / go.total) * 100}%` }} /></div>;

/** A short go through whatever's due, wherever it's from. Each card is put back in its own set as it's answered. */
function Review() {
  const ask = useAsk();
  const [way, setWay] = useStoredState<Way>('flashcards-way', 'flip');
  const start = () => {
    const r = review(decks.get(), new Date());
    return { ...r, go: { queue: r.deck.cards.map((_, i) => i), missed: [], done: 0, total: r.deck.cards.length } as Go, turn: 0 };
  };
  const [now, setNow] = useState(start);
  const { deck, from, go } = now;
  const i = go.queue[0];
  const card = deck.cards[i];
  const answer = (grade: Grade) => {
    if (!go.missed.includes(i)) record('flashcards', grade > 1);
    const next = mark(deck, go, grade, new Date());
    decks.set(putBack(decks.get(), from[i], next.deck.cards[i]));
    setNow({ ...now, ...next, turn: now.turn + 1 });
    if (!next.go.queue.length) decks.get().filter((d) => from.includes(d.id)).forEach(tellOthers);
  };
  const more = dueCount(decks.get(), new Date());
  return (
    <AnswerLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><h2 className="text-xl font-semibold">Daily review</h2><p className="truncate text-sm text-muted">{card ? `From ${decks.get().find((d) => d.id === from[i])?.name ?? 'your sets'}` : 'From all your sets'}</p></div>
        {card && <Segmented<Way> size="sm" label="How to answer" value={way} onChange={setWay} options={[{ value: 'flip', label: 'Flip' }, { value: 'type', label: 'Type' }]} />}
      </div>
      {card ? (
        <><Done go={go} /><Ask key={`${now.turn}${way}`} way={way} front={card.front} back={card.back} card={card} again={go.missed.includes(i)} onAnswer={answer} /></>
      ) : (
        <Panel className="py-8! text-center">
          <p aria-hidden className="text-4xl">🧠</p>
          <h3 className="mt-2 text-2xl font-semibold" role="status">{go.total ? 'Done for now' : 'Nothing due today'}</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">{go.total ? `${go.total - go.missed.length} of ${go.total} right first time.` : 'Cards come back here just before you’d forget them.'}{more > 0 && ` ${more} more ${more === 1 ? 'is' : 'are'} due if you have time.`}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">{more > 0 && <Button variant="primary" onClick={() => setNow(start())}>Keep going</Button>}<Button onClick={() => ask(deckQuestion(null))}>All sets</Button></div>
        </Panel>
      )}
    </AnswerLayout>
  );
}
function nextUp(d: Deck): string {
  const days = Math.max(1, Math.min(...d.cards.map((c) => c.due)) - dayOf(new Date()));
  return `You know these well enough to wait. The next ones come back ${days === 1 ? 'tomorrow' : `in ${days} days`}.`;
}

const wait = (n: number) => (n === 1 ? 'tomorrow' : n < 14 ? `${n} days` : n < 60 ? `${Math.round(n / 7)} weeks` : n < 360 ? `${Math.round(n / 30)} months` : 'a year');
function Ask({ way, front, back, card, again, onAnswer }: { way: Way; front: string; back: string; card: Card; again: boolean; onAnswer: (grade: Grade) => void }) {
  const [shown, setShown] = useState(false);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Typed | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const open = way === 'flip' ? shown : !!verdict;
  useEffect(() => { if (way === 'type' && matchMedia('(pointer: fine)').matches) box.current?.focus({ preventScroll: true }); }, [way]);
  useEffect(() => { if (verdict) next.current?.focus({ preventScroll: true }); }, [verdict]);
  // Space turns it over; then 1 to 4, or ← for forgot and → for got it
  const keys = useRef({ shown, onAnswer });
  keys.current = { shown, onAnswer };
  useEffect(() => {
    if (way !== 'flip') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || el?.closest('input, textarea, select, .topic-strip, [data-examples], [role=tablist]')) return;
      const k = keys.current;
      const answer = k.shown ? ({ 1: 1, ArrowLeft: 1, 2: 2, 3: 3, ArrowRight: 3, 4: 4 } as Record<string, Grade>)[e.key] : undefined;
      if (answer === undefined && !(e.key === ' ' && !el?.closest('button')) && !(e.key === 'ArrowRight' && !k.shown)) return;
      e.preventDefault();
      e.stopPropagation();
      if (answer === undefined) setShown((s) => !s);
      else k.onAnswer(answer);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [way]);
  const days = waits(card, dayOf(new Date()));
  const size = (s: string) => (s.length > 120 ? 'text-base' : s.length > 40 ? 'text-xl' : 'text-3xl');
  const face = (
    <>
      {again && <span className="absolute top-4 left-5 text-xs text-muted">Another go</span>}
      <span className={cx('font-semibold text-balance break-words whitespace-pre-wrap', size(front))}>{front}</span>
      {open && (
        <>
          <span className="my-5 h-px w-24 bg-line" aria-hidden />
          <span className={cx('text-balance break-words whitespace-pre-wrap text-accent', size(back))}>{back}</span>
        </>
      )}
      {way === 'flip' && !shown && <span className="mt-6 text-sm text-muted">Tap to turn over</span>}
    </>
  );
  const look = 'relative flex min-h-60 w-full flex-col items-center justify-center rounded-3xl border border-line bg-surface/85 p-6 text-center shadow-card backdrop-blur';
  if (way === 'flip')
    return (
      <>
        <button type="button" onClick={() => setShown(!shown)} aria-live="polite" className={look}>{face}</button>
        <div className={cx('grid gap-2', again ? 'grid-cols-2' : 'grid-cols-4', !shown && 'invisible')}>
          {(again ? ([[1, 'Forgot'], [3, 'Got it']] as const) : ([[1, 'Forgot'], [2, 'Hard'], [3, 'Got it'], [4, 'Easy']] as const)).map(([g, name]) => (
            <Button key={g} variant={g === 3 ? 'primary' : 'secondary'} className="h-14! flex-col gap-0! px-1!" onClick={() => onAnswer(g)}>
              {name}<span className="text-[11px] font-normal opacity-75">{g === 1 ? 'again soon' : again ? 'tomorrow' : wait(days[g])}</span>
            </Button>
          ))}
        </div>
      </>
    );
  return (
    <>
      <div className={look} aria-live="polite">{face}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (verdict) onAnswer(verdict === 'wrong' ? 1 : 3); else if (typed.trim()) setVerdict(checkTyped(typed, back)); }} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 pl-4 focus-within:border-accent/60 focus-within:ring-4 focus-within:ring-accent/10">
        <input ref={box} value={typed} readOnly={!!verdict} onChange={(e) => setTyped(e.target.value)} aria-label="Your answer" placeholder="Type the other side" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted" />
        {!verdict && <Button type="submit" variant="primary" disabled={!typed.trim()}>Check</Button>}
      </form>
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-2">
        <p role="status" className={cx('text-sm font-medium', verdict === 'wrong' ? 'text-bad' : 'text-good')}>{verdict && say(NOTES[verdict])}</p>
        <span className="flex gap-2">
          {!verdict && <Button variant="ghost" onClick={() => setVerdict('wrong')}>I don't know</Button>}
          {verdict === 'wrong' && typed.trim() && <Button variant="ghost" onClick={() => onAnswer(3)}>I was right</Button>}
          {verdict && <button ref={next} type="button" onClick={() => onAnswer(verdict === 'wrong' ? 1 : 3)} className="h-10 rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg">Next</button>}
        </span>
      </div>
    </>
  );
}
