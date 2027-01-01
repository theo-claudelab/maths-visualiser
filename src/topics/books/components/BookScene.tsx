import { AnimatePresence, motion } from 'motion/react';
import { useAsk } from '@/core/ask';
import { say } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { Chip, Panel, Segmented } from '@/core/ui/primitives';
import { RichText } from '@/core/ui/Tex';
import { bookOf } from '../logic/data';
import { TITLES } from '../logic/titles';
import type { BookQuery, Section } from '../logic/titles';

export function BookScene({ problem: { id, title, section } }: { problem: BookQuery }) {
  const ask = useAsk();
  const b = bookOf(id);
  const go = (s: Section) => ask(s === 'summary' ? `summary of ${title}` : `${s} ${s === 'themes' ? 'in' : s === 'quotes' ? 'from' : 'in'} ${title}`);
  const pairs = section === 'themes' ? b.themes : section === 'characters' ? b.characters : [];
  return (
    <AnswerLayout>
      <div className="text-center">
        <p className="text-sm text-muted">{b.kind} · {b.year}</p>
        <h2 className="mt-1 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h2>
        <p className="mt-2 text-muted">{b.by}</p>
      </div>
      <div className="flex justify-center"><Segmented label="Part" size="sm" value={section} onChange={go} options={[{ value: 'summary', label: 'Summary' }, { value: 'themes', label: 'Themes' }, { value: 'characters', label: 'Characters' }, { value: 'quotes', label: 'Quotes' }]} /></div>
      <AnimatePresence mode="wait">
        <motion.div key={id + section} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
          {section === 'summary' ? (
            <Panel><p className="text-lg leading-relaxed">{say(b.summary)}</p><p className="mt-4 text-sm text-muted">Spoilers, obviously.</p></Panel>
          ) : section === 'quotes' ? (
            <ul className="trickle space-y-3">{b.quotes.map(([q, who]) => <li key={q}><Panel><blockquote className="font-serif text-xl leading-relaxed">“{q}”</blockquote><p className="mt-2 text-sm text-muted"><RichText text={who} /></p></Panel></li>)}</ul>
          ) : (
            <dl className="trickle grid gap-3 sm:grid-cols-2">{pairs.map(([k, v]) => <div key={k} className="rounded-2xl border border-line bg-surface p-4"><dt className="font-semibold">{say(k)}</dt><dd className="mt-1 text-muted"><RichText text={say(v)} /></dd></div>)}</dl>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="trickle flex flex-wrap justify-center gap-2">
        {Object.entries(TITLES).filter(([k]) => k !== id).map(([k, [t]]) => <Chip key={k} onClick={() => ask(`summary of ${t.replace(/ by .*/, '')}`)}>{t.replace(/ by .*/, '')}</Chip>)}
      </div>
    </AnswerLayout>
  );
}
