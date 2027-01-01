import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { LOCALE } from '@/core/region';
import { SPRING } from '@/core/ui/motion';
import { rolled } from '@/core/ui/Rolling';
import { Button, Chip } from '@/core/ui/primitives';
import { inside } from '../logic/board';
import { balances, readCents, settle } from '../logic/split';
import { AddLine, BOX } from './bits';
import type { Of } from './bits';

/** What everyone's paid for, and the fewest payments that make it fair. */
export function Split({ card, board, put, me }: Of<'split'>) {
  const people = inside(board, card.id, 'person');
  const costs = inside(board, card.id, 'cost');
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  const cash = (c: number) => (c / 100).toLocaleString(LOCALE, { style: 'currency', currency: card.money }).replace(/\.00$/, '');
  const who = (id: string) => people.find((p) => p.id === id)?.name ?? 'Someone';
  const owed = balances(people.map((p) => p.id), costs);
  const pays = settle(owed);
  const spent = costs.filter((c) => !c.back).reduce((n, c) => n + c.amount, 0);
  const busy = new Set(costs.flatMap((c) => [c.paid, ...c.for]));
  const add = (name: string) => people.some((p) => p.name.toLowerCase() === name.toLowerCase()) || put({ id: crypto.randomUUID(), kind: 'person', in: card.id, name, made: Date.now() });
  const shown = [...costs].reverse();
  return (
    <>
      {costs.length > 0 && (
        <div className="mb-4 text-center">
          <p className="text-4xl font-semibold tracking-tight tabular-nums">{rolled(cash(spent))}</p>
          <p className="text-sm text-muted">spent between {people.length}</p>
        </div>
      )}
      <ul className="space-y-1.5">
        <AnimatePresence initial={false} mode="popLayout">
          {pays.map((p) => (
            <motion.li key={`${p.from}${p.to}`} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={SPRING} className="flex items-center gap-3 rounded-2xl bg-accent-soft py-2 pr-2 pl-3.5">
              <span className="min-w-0 flex-1 break-words"><b className="font-semibold">{who(p.from)}</b> pays <b className="font-semibold">{who(p.to)}</b></span>
              <span className="font-semibold tabular-nums">{cash(p.amount)}</span>
              <Button size="sm" aria-label={`${who(p.from)} has paid ${who(p.to)}`} onClick={() => put({ id: crypto.randomUUID(), kind: 'cost', in: card.id, what: 'Paid back', amount: p.amount, paid: p.from, for: [p.to], back: true, made: Date.now() })}>Paid</Button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {costs.length > 0 && !pays.length && <p role="status" className="rounded-2xl bg-good-soft py-3 text-center font-medium">All square 🎉</p>}

      {people.length > 1 && (adding ? <Cost key={costs.length} people={people} mine={people.find((p) => p.name === me.name)?.id} money={card.money} onClose={() => setAdding(false)} onAdd={(c) => (put({ id: crypto.randomUUID(), kind: 'cost', in: card.id, made: Date.now(), ...c }), setAdding(false))} /> : <Button variant="primary" className="mt-4 h-11! w-full" onClick={() => setAdding(true)}>Add something you paid for</Button>)}

      {costs.length > 0 && (
        <ul className="mt-4 divide-y divide-line">
          {shown.slice(0, all ? undefined : 4).map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1"><span className="block truncate">{c.back ? `${who(c.paid)} paid ${who(c.for[0])} back` : c.what}</span>{!c.back && <span className="block truncate text-xs text-muted">{who(c.paid)} paid, for {c.for.length === people.length ? 'everyone' : c.for.map(who).join(', ')}</span>}</span>
              <span className="tabular-nums">{cash(c.amount)}</span>
              <button type="button" aria-label={`Remove ${c.what}, ${cash(c.amount)}`} onClick={() => put({ ...c, gone: true })} className="grid size-11 place-items-center text-muted hover:text-fg">✕</button>
            </li>
          ))}
        </ul>
      )}
      {costs.length > 4 && <Button size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${costs.length}`}</Button>}

      <p className="mt-4 text-sm text-muted">{people.length ? 'Who’s in' : 'Add everyone who’s sharing'}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {people.map((p) => <span key={p.id} className="flex items-center rounded-full border border-line bg-surface pl-3.5 text-sm">{p.name}{busy.has(p.id) ? <span className="py-2 pr-3.5" /> : <button type="button" aria-label={`Take out ${p.name}`} onClick={() => put({ ...p, gone: true })} className="grid h-9 w-9 place-items-center text-muted hover:text-fg">✕</button>}</span>)}
        {me.name && !people.some((p) => p.name.toLowerCase() === me.name.toLowerCase()) && <Chip onClick={() => add(me.name)}>+ {me.name}</Chip>}
      </div>
      <AddLine label="Add a person" most={20} onAdd={add} />
    </>
  );
}
function Cost({ people, mine, money, onAdd, onClose }: { people: { id: string; name: string }[]; mine?: string; money: string; onAdd: (c: { what: string; amount: number; paid: string; for: string[] }) => void; onClose: () => void }) {
  const [what, setWhat] = useState('');
  const [text, setText] = useState('');
  const [paid, setPaid] = useState(mine ?? people[0].id);
  const [out, setOut] = useState<string[]>([]);
  const amount = readCents(text);
  const among = people.filter((p) => !out.includes(p.id)).map((p) => p.id);
  const sign = (0).toLocaleString(LOCALE, { style: 'currency', currency: money, maximumFractionDigits: 0 }).replace(/[\d\s]/g, '');
  return (
    <motion.form initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl border border-line bg-surface-2/60 p-3.5" onSubmit={(e) => { e.preventDefault(); if (amount && among.length) onAdd({ what: what.trim() || 'Something', amount, paid, for: among }); }}>
      <div className="flex gap-2">
        <input aria-label="What was it?" autoFocus value={what} maxLength={80} placeholder="Pizza" onChange={(e) => setWhat(e.target.value)} className={`${BOX} h-11 flex-1`} />
        <input aria-label="How much?" inputMode="decimal" value={text} maxLength={12} placeholder={`${sign}24.50`} onChange={(e) => setText(e.target.value)} aria-invalid={!!text && !amount} className={`${BOX} h-11 w-28`} />
      </div>
      <fieldset className="mt-3"><legend className="text-sm text-muted">Who paid</legend><div className="mt-1.5 flex flex-wrap gap-2">{people.map((p) => <Chip key={p.id} active={paid === p.id} onClick={() => setPaid(p.id)}>{p.name}</Chip>)}</div></fieldset>
      <fieldset className="mt-3"><legend className="text-sm text-muted">Split between</legend><div className="mt-1.5 flex flex-wrap gap-2">{people.map((p) => <Chip key={p.id} active={!out.includes(p.id)} onClick={() => setOut(out.includes(p.id) ? out.filter((o) => o !== p.id) : [...out, p.id])}>{p.name}</Chip>)}</div></fieldset>
      <div className="mt-4 flex gap-2"><Button type="submit" variant="primary" className="flex-1" disabled={!amount || !among.length}>Add</Button><Button variant="ghost" onClick={onClose}>Cancel</Button></div>
    </motion.form>
  );
}
