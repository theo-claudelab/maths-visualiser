import { motion } from 'motion/react';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Chip, Panel, cx } from '@/core/ui/primitives';
import { RichText } from '@/core/ui/Tex';
import { TIMELINES } from '../logic/data';
import { LEADERS, eventsOf, yearText } from '../logic/timelines';
import type { Leader, TimelineQuery } from '../logic/timelines';

const short = (t: string) => t.replace(/^(?:The|Ancient) /, (x) => (x === 'The ' ? '' : x)).replace('history of ', '');
export function TimelineScene({ problem: p }: { problem: TimelineQuery }) {
  return p.kind === 'timeline' ? <Events key={p.id} id={p.id} /> : <Leaders key={p.of} of={p.of} who={p.who} />;
}

function Events({ id }: { id: string }) {
  const ask = useAsk();
  const { title } = TIMELINES[id];
  const events = eventsOf(id);
  return (
    <AnswerLayout>
      <Headline label={`${yearText(events[0].from)} to ${yearText(events.at(-1)!.to ?? events.at(-1)!.from)}`} value={<span className="text-3xl sm:text-5xl">{title}</span>} />
      <ol className="relative ml-3 sm:ml-28">
        <motion.span aria-hidden className="absolute top-3 bottom-3 left-0 w-0.5 origin-top bg-accent/40" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 1 }} />
        {events.map((e, i) => (
          <motion.li key={i} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -40px' }} transition={{ delay: Math.min(i, 5) * 0.06 }} className="relative pb-6 pl-6">
            <span aria-hidden className="absolute top-2 -left-[5px] h-3 w-3 rounded-full border-2 border-accent bg-bg" />
            <b className="text-accent tabular-nums sm:absolute sm:top-0.5 sm:right-full sm:mr-5 sm:text-lg sm:whitespace-nowrap">{yearText(e.from)}{e.to && `–${String(e.to).slice(2)}`}</b>
            <p className="text-lg leading-snug font-semibold">{e.what}</p>
            <p className="mt-0.5 text-muted"><RichText text={e.more} /></p>
          </motion.li>
        ))}
      </ol>
      <div className="flex flex-wrap justify-center gap-2">{Object.entries(TIMELINES).filter(([k]) => k !== id).map(([k, t]) => <Chip key={k} onClick={() => ask(`${short(t.title).replace(/^\w(?=[a-z]+ (?:race|rights|revolution))/, (c) => c.toLowerCase())} timeline`)}>{short(t.title)[0].toUpperCase() + short(t.title).slice(1)}</Chip>)}</div>
    </AnswerLayout>
  );
}

const SIDE: Record<string, string> = { Democratic: '#3b82f6', Republican: '#ef4444', 'Democratic-Republican': '#22a34a', Whig: '#eab308', Federalist: '#a855f7', 'National Union': '#f97316', Normandy: '#b45309', Blois: '#64748b', Plantagenet: '#dc2626', Lancaster: '#e11d48', York: '#94a3b8', Tudor: '#16a34a', Stuart: '#2563eb', Hanover: '#9333ea', 'Saxe-Coburg and Gotha': '#0d9488', Windsor: '#6366f1' };
function Leaders({ of, who }: { of: 'presidents' | 'monarchs'; who: Leader | null }) {
  const ask = useAsk();
  const all = LEADERS[of];
  const title = (l: Leader) => (of === 'presidents' ? `president ${l.name}` : `${/^(?:Mary|Elizabeth|Anne|Victoria)/.test(l.name) ? 'queen' : 'king'} ${l.name}`);
  const end = new Date().getFullYear();
  const years = (l: Leader) => `${l.from}–${l.to ?? 'now'}`;
  const first = all[0].from;
  return (
    <AnswerLayout>
      {who ? <Headline label={of === 'presidents' ? `President number ${who.number}${who.side === 'None' ? '' : ` · ${who.side}`}` : `House of ${who.side}`} value={<span className="text-4xl sm:text-5xl">{who.name}</span>} note={<><b className="text-base text-fg">{years(who)}</b><span className="mt-1 block text-base">{who.more}</span></>} /> : <Headline label={of === 'presidents' ? 'Presidents of the United States' : 'Kings and queens since 1066'} value={all.length} />}
      <Panel>
        <div className="flex h-9 gap-px overflow-hidden rounded-lg" role="img" aria-label="Who was in charge when">
          {all.map((l) => <button key={l.number} type="button" tabIndex={-1} title={`${l.name}, ${years(l)}`} onClick={() => ask(title(l))} className={cx('min-w-[3px] transition-opacity', who && who !== l && 'opacity-35')} style={{ flexGrow: Math.max(0.4, (l.to ?? end) - l.from), flexBasis: 0, background: SIDE[l.side] ?? 'var(--muted)' }} />)}
        </div>
        <p className="mt-1.5 flex justify-between text-xs text-muted tabular-nums"><span>{first}</span><span>Now</span></p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{[...new Set(all.map((l) => l.side))].filter((s) => s !== 'None').map((s) => <li key={s} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SIDE[s] }} />{s}</li>)}</ul>
      </Panel>
      <ol className="grid gap-1.5 sm:grid-cols-2">
        {all.map((l) => (
          <li key={l.number}>
            <button type="button" aria-current={l === who} onClick={() => ask(title(l))} className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left', l === who ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface hover:border-accent/50')}>
              <span className="w-6 text-right text-sm text-muted tabular-nums">{l.number}</span>
              <span className="h-7 w-1 rounded-full" style={{ background: SIDE[l.side] ?? 'var(--muted)' }} />
              <span className="min-w-0 flex-1 font-medium">{l.name}</span>
              <span className="text-sm text-muted tabular-nums">{years(l)}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="flex justify-center gap-2"><Chip onClick={() => ask(of === 'presidents' ? 'kings and queens of England' : 'list of presidents')}>{of === 'presidents' ? 'Kings and queens' : 'US presidents'}</Chip>{who && <Chip onClick={() => ask(`look up ${who.name}`)}>Read more</Chip>}</div>
    </AnswerLayout>
  );
}
