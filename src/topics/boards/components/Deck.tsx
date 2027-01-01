import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAsk } from '@/core/ask';
import { dayOf, log } from '@/core/log';
import { SPRING } from '@/core/ui/motion';
import { Button, cx } from '@/core/ui/primitives';
import { deckQuestion, decks } from '@/topics/flashcards/logic/flashcards';
import { inside } from '../logic/board';
import { myStudy, sameCards, streakNow, takeDeck, tooLong } from '../logic/study';
import type { Member } from '../logic/study';
import type { Of } from './bits';

/** A set of flashcards everyone's learning, and how each of them is getting on. */
export function SharedCards({ card, board, put, me, code }: Of<'deck'> & { code: string }) {
  const ask = useAsk();
  const deck = decks.use().find((d) => d.shared?.card === card.id);
  const today = dayOf(new Date());
  const days = log.use();
  const [open, setOpen] = useState(false);
  const was = board[`member:${card.id}:${me.id}`] as Member | undefined;
  useEffect(() => {
    if (!deck) return;
    const now = myStudy(deck, card.id, me);
    if (!was || was.gone || now.name !== was.name || now.streak !== streakNow(was, today) || now.day > was.day || now.known !== was.known || now.of !== was.of) put(now);
  }, [deck, days, me.name]);
  const people = (inside(board, card.id, 'member') as Member[]).map((m) => ({ ...m, now: streakNow(m, today) })).sort((a, b) => b.now - a.now || b.known / (b.of || 1) - a.known / (a.of || 1) || a.name.localeCompare(b.name));
  const study = () => ask(deckQuestion(deck ?? takeDeck(code, card)));
  return (
    <>
      <p className="text-sm text-muted">{card.cards.length} flashcard{card.cards.length === 1 ? '' : 's'}</p>
      <Button variant="primary" className="mt-3 h-12! w-full text-base!" onClick={study}>{deck ? 'Study' : 'Get the cards and study'}</Button>
      {deck && !sameCards(deck, card) && (
        <div role="status" className="mt-3 rounded-2xl bg-surface-2/60 p-3.5 text-sm">
          <p>Your copy and this one have different cards.</p>
          <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => takeDeck(code, card)}>Use this one</Button>{!tooLong(deck) && <Button size="sm" onClick={() => put({ ...card, cards: deck.cards.map((c) => [c.front, c.back]) })}>Give everyone mine</Button>}</div>
        </div>
      )}
      {people.length > 0 && (
        <ul className="mt-4 space-y-2.5">
          {people.map((m) => (
            <motion.li key={m.id} layout transition={SPRING}>
              <span className="flex items-baseline gap-2"><span className={cx('min-w-0 flex-1 truncate', m.by === me.id && 'font-semibold')}>{m.name}{m.by === me.id && ' (you)'}</span><span className="text-sm tabular-nums">{m.now > 0 ? <>🔥 {m.now} day{m.now === 1 ? '' : 's'}</> : <span className="text-muted">No streak yet</span>}</span></span>
              <span className="mt-1 flex items-center gap-2"><span role="img" aria-label={`${m.known} of ${m.of} cards known well`} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><motion.span className="block h-full rounded-full bg-accent" initial={false} animate={{ width: `${m.of ? (m.known / m.of) * 100 : 0}%` }} transition={SPRING} /></span><span className="text-xs text-muted tabular-nums">{m.known} known</span></span>
              <span className="text-xs text-muted">{m.day === today ? 'Studied today' : m.now ? 'Still to study today' : ''}</span>
            </motion.li>
          ))}
        </ul>
      )}
      {people.length < 2 && <p className="mt-3 text-sm text-balance text-muted">Send the link with “Invite people”. Everyone who gets the cards shows up here with their streak.</p>}
      <Button size="sm" variant="ghost" className="mt-2" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the cards' : 'See the cards'}</Button>
      {open && <dl className="mt-2 max-h-72 divide-y divide-line overflow-y-auto text-sm">{card.cards.map(([f, b], i) => <div key={i} className="grid grid-cols-2 gap-3 py-2"><dt className="font-medium break-words">{f}</dt><dd className="break-words text-muted">{b}</dd></div>)}</dl>}
    </>
  );
}
