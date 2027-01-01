import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Button, Chip } from '@/core/ui/primitives';
import { sayNode } from '@/core/ui/say';
import { EGGS, JOKE_COUNT } from '../logic/eggs';
import type { Egg, EggQuery } from '../logic/eggs';
import { play } from '../logic/effects';
import { find, found } from '../logic/found';

export function EggScene({ problem: p }: { problem: EggQuery }) {
  if (p.kind === 'list') return <List />;
  return p.kind === 'joke' ? <Joke key={p.n} joke={p.joke} n={p.n} /> : <One key={p.egg.id} egg={p.egg} />;
}

function One({ egg }: { egg: Egg }) {
  const ask = useAsk();
  const [{ count, fresh }] = useState(() => find(egg.id));
  useEffect(() => {
    if (!egg.effect) return;
    let stop = () => {};
    const t = setTimeout(() => (stop = play(egg.effect!)), 350);
    return () => { clearTimeout(t); stop(); };
  }, []);
  return (
    <AnswerLayout>
      <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="py-6">
        <Headline value={<span className={egg.line.length > 24 ? 'text-3xl sm:text-5xl' : ''}>{egg.line}</span>} note={egg.note && <span className="text-base text-balance">{egg.note}</span>} />
      </motion.div>
      <div className="flex flex-col items-center gap-3">
        {egg.effect && <Button size="sm" onClick={() => play(egg.effect!)}>Again!</Button>}
        <Chip onClick={() => ask('easter eggs')}>{fresh ? 'New! ' : ''}{count} of {EGGS.length} Easter eggs found</Chip>
      </div>
    </AnswerLayout>
  );
}

function Joke({ joke: [ask1, end], n }: { joke: [string, string]; n: number }) {
  const ask = useAsk();
  const [told, setTold] = useState(false);
  return (
    <AnswerLayout>
      <div className="py-6 text-center">
        <p className="text-2xl font-semibold text-balance sm:text-3xl">{sayNode(ask1)}</p>
        <div className="mt-5 min-h-16">{told ? <motion.p initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} className="text-xl text-balance text-accent sm:text-2xl">{sayNode(end)}</motion.p> : <Button variant="primary" onClick={() => setTold(true)}>Go on…</Button>}</div>
      </div>
      <div className="flex justify-center"><Chip onClick={() => ask(`joke ${(n % JOKE_COUNT) + 1}`)}>Another</Chip></div>
    </AnswerLayout>
  );
}

function List() {
  const have = found();
  return (
    <AnswerLayout wide>
      <Headline label="Easter eggs found" value={`${have.length} / ${EGGS.length}`} note={have.length === EGGS.length ? 'Every one. Go outside. (Then come back.)' : have.length ? 'Here are some clues for the rest.' : 'Just type what comes to mind. Here are some clues.'} />
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {EGGS.map((e) => { const got = have.includes(e.id); return <li key={e.id} className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${got ? 'border-good/50 bg-good/10' : 'border-line bg-surface'}`}><span aria-hidden className={got ? '' : 'opacity-50 grayscale'}>🥚</span><span className={got ? 'font-medium' : 'text-muted'}>{sayNode(got ? e.name : e.hint)}</span></li>; })}
      </ul>
    </AnswerLayout>
  );
}
