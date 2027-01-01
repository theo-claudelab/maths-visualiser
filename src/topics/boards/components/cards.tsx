import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { LOCALE } from '@/core/region';
import { SPRING } from '@/core/ui/motion';
import { rolled } from '@/core/ui/Rolling';
import { Button, cx } from '@/core/ui/primitives';
import { inside, tally } from '../logic/board';
import type { Board, Card } from '../logic/board';
import type { Me, Put } from '../logic/live';

export const BOX = 'min-w-0 rounded-xl border border-line bg-surface px-3 text-base outline-none placeholder:text-muted/60 focus:border-accent/60';
type Of<K extends Card['kind']> = { card: Extract<Card, { kind: K }>; board: Board; put: Put; me: Me };

export function CardView(p: { card: Card; board: Board; put: Put; me: Me }) {
  const { card, put } = p;
  const [sure, setSure] = useState(false);
  return (
    <section className="rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        {card.kind === 'note' ? <span className="flex-1 text-sm text-muted">Note</span> : <Text label="Title" value={card.title} most={80} onSave={(title) => title && put({ ...card, title })} className="flex-1 text-lg font-semibold tracking-tight" />}
        <Button size="sm" variant="ghost" aria-label="Remove this card" onBlur={() => setSure(false)} onClick={() => (sure ? put({ ...card, gone: true }) : setSure(true))}>{sure ? 'Remove?' : '✕'}</Button>
      </div>
      {card.kind === 'list' ? <List {...p} card={card} /> : card.kind === 'count' ? <Count {...p} card={card} /> : card.kind === 'scores' ? <Scores {...p} card={card} /> : card.kind === 'poll' ? <Poll {...p} card={card} /> : <Text label="Note" lines value={card.text} most={1000} placeholder="Write something for everyone" onSave={(text) => put({ ...card, text })} className="w-full" />}
    </section>
  );
}
/** Saved when you leave it, so others don't watch every letter. */
function Text({ value, onSave, label, most, className, placeholder, lines }: { value: string; onSave: (v: string) => void; label: string; most: number; className?: string; placeholder?: string; lines?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shared = {
    'aria-label': label, maxLength: most, value: draft ?? value, placeholder,
    onFocus: () => setDraft(value),
    onBlur: () => { if (draft !== null && draft.trim() !== value) onSave(draft.trim()); setDraft(null); },
    className: cx('min-w-0 resize-none rounded-lg bg-transparent outline-none focus:text-accent placeholder:text-muted/60', className),
  };
  return lines ? <textarea {...shared} rows={Math.max(3, (draft ?? value).split('\n').length)} onChange={(e) => setDraft(e.target.value)} /> : <input {...shared} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
}
function AddLine({ label, onAdd, most = 200 }: { label: string; onAdd: (t: string) => void; most?: number }) {
  const [v, setV] = useState('');
  return <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onAdd(v.trim()); setV(''); }}><input aria-label={label} placeholder={label} maxLength={most} value={v} onChange={(e) => setV(e.target.value)} className={`${BOX} h-11 flex-1`} /><Button type="submit" className="h-11!" disabled={!v.trim()}>Add</Button></form>;
}

function List({ card, board, put, me }: Of<'list'>) {
  const tasks = inside(board, card.id, 'task');
  const order = [...tasks.filter((t) => !t.done), ...tasks.filter((t) => t.done)];
  return (
    <>
      <ul>
        <AnimatePresence initial={false}>
          {order.map((t) => (
            <motion.li key={t.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING} className="flex items-center gap-1">
              <button type="button" role="checkbox" aria-checked={t.done} onClick={() => put({ ...t, done: !t.done, who: t.done ? undefined : me.name || undefined })} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
                <span aria-hidden className={cx('grid size-6 shrink-0 place-items-center rounded-lg border-2 text-sm font-bold transition-colors', t.done ? 'border-accent bg-accent text-white' : 'border-line')}>{t.done && '✓'}</span>
                <span className={cx('min-w-0 break-words', t.done && 'text-muted line-through')}>{t.text}</span>
                {t.done && t.who && <span className="shrink-0 text-xs text-muted">{t.who}</span>}
              </button>
              <button type="button" aria-label={`Remove ${t.text}`} onClick={() => put({ ...t, gone: true })} className="grid size-11 shrink-0 place-items-center text-muted hover:text-fg">✕</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <AddLine label="Add something" onAdd={(text) => put({ id: crypto.randomUUID(), kind: 'task', in: card.id, text, done: false, made: Date.now() })} />
    </>
  );
}
function Count({ card, put }: Of<'count'>) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  const [y, m, d] = card.date.split('-').map(Number);
  const now = new Date();
  const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
  return (
    <div className="text-center">
      <p className="text-5xl font-semibold tracking-tight tabular-nums">{days === 0 ? 'Today! 🎉' : rolled(Math.abs(days).toLocaleString(LOCALE))}</p>
      {days !== 0 && <p className="mt-1 text-muted">day{Math.abs(days) === 1 ? '' : 's'} {days > 0 ? 'to go' : 'ago'}</p>}
      <input type="date" aria-label="Date" value={card.date} onChange={(e) => /^\d{4}-\d\d-\d\d$/.test(e.target.value) && put({ ...card, date: e.target.value })} className={`${BOX} mt-4 h-11`} />
    </div>
  );
}
function Scores({ card, board, put }: Of<'scores'>) {
  const all = inside(board, card.id, 'player');
  const top = Math.max(...all.map((p) => p.score));
  return (
    <>
      <ul className="space-y-1">
        <AnimatePresence initial={false}>
          {[...all].sort((a, b) => b.score - a.score || a.made - b.made).map((p) => (
            <motion.li key={p.id} layout transition={SPRING} exit={{ opacity: 0 }} className="flex items-center gap-1.5">
              <span className="min-w-0 flex-1 truncate font-medium">{p.score === top && top > 0 && '👑 '}{p.name}</span>
              <button type="button" aria-label={`Take one from ${p.name}`} onClick={() => put({ ...p, score: p.score - 1 })} className="grid size-11 place-items-center rounded-xl bg-surface-2 text-xl active:scale-95">−</button>
              <b className="min-w-12 text-center text-2xl font-semibold tabular-nums">{rolled(String(p.score))}</b>
              <button type="button" aria-label={`Give one to ${p.name}`} onClick={() => put({ ...p, score: p.score + 1 })} className="grid size-11 place-items-center rounded-xl bg-accent-soft text-xl active:scale-95">+</button>
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => put({ ...p, gone: true })} className="grid h-11 w-8 place-items-center text-muted hover:text-fg">✕</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <AddLine label="Add a player" most={20} onAdd={(name) => put({ id: crypto.randomUUID(), kind: 'player', in: card.id, name, score: 0, made: Date.now() })} />
      {all.some((p) => p.score) && <Button size="sm" variant="ghost" className="mt-2" onClick={() => all.forEach((p) => put({ ...p, score: 0 }))}>Start again from 0</Button>}
    </>
  );
}
function Poll({ card, board, put, me }: Of<'poll'>) {
  const votes = tally(board, card);
  const total = votes.reduce((a, v) => a + v.length, 0);
  const id = `vote:${card.id}:${me.id}`;
  const was = board[id];
  const mine = was?.kind === 'vote' && !was.gone ? was.pick : null;
  return (
    <>
      <ul className="space-y-2">
        {card.options.map((o, i) => (
          <li key={i}>
            <button type="button" aria-pressed={mine === i} onClick={() => put({ id, kind: 'vote', in: card.id, pick: i, name: me.name || 'Someone', ...(mine === i && { gone: true }) })} className={cx('relative w-full overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-colors', mine === i ? 'border-accent' : 'border-line hover:border-accent/50')}>
              <motion.span aria-hidden className="absolute inset-y-0 left-0 bg-accent-soft" initial={false} animate={{ width: `${total ? (votes[i].length / total) * 100 : 0}%` }} transition={SPRING} />
              <span className="relative flex justify-between gap-3"><span className="min-w-0 font-medium break-words">{mine === i && '✓ '}{o}</span><span className="tabular-nums">{votes[i].length}</span></span>
              {votes[i].length > 0 && <span className="relative block truncate text-xs text-muted">{votes[i].map((v) => v.name).join(', ')}</span>}
            </button>
          </li>
        ))}
      </ul>
      {card.options.length < 8 && <AddLine label="Add a choice" most={80} onAdd={(o) => put({ ...card, options: [...card.options, o] })} />}
      {/* Only until someone has voted, so nobody's vote ends up meaning something else */}
      {total === 0 && card.options.length > 2 && <Button size="sm" variant="ghost" className="mt-2" onClick={() => put({ ...card, options: card.options.slice(0, -1) })}>Take off the last one</Button>}
    </>
  );
}
