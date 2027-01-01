import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import { uk } from '@/core/region';
import { newSyncCode } from '@/core/sync/code';
import { startTimer } from '@/core/timers';
import { AnswerLayout, Waiting } from '@/core/ui/Answer';
import { CheckIcon } from '@/core/ui/icons';
import { useStoredState } from '@/core/ui/hooks';
import { SPRING } from '@/core/ui/motion';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { addToBoard, startBoard } from '@/topics/boards/logic/live';
import type { Board } from '@/topics/boards/logic/board';
import { boardQuestion, boards, keepBoard } from '@/topics/boards/logic/store';
import { anyRecipes, cookbook, findRecipes, getRecipe, inAmerican, pieces, recipesWith, scale, timerName } from '../logic/recipes';
import type { Brief, Recipe, RecipeQuery } from '../logic/recipes';

export function RecipesScene({ problem: p }: { problem: RecipeQuery }) {
  const saved = cookbook.use();
  const key = p.kind === 'saved' ? null : `recipes:${p.kind}:${'text' in p ? p.text : ''}`;
  const found = useRemote<{ list: Brief[]; sure: boolean }>(key, async (signal) => (p.kind === 'find' ? findRecipes(p.text, signal) : { list: await (p.kind === 'with' ? recipesWith(p.text, signal) : anyRecipes(signal)), sure: true }), 500);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setOpen(null), [key]);
  const list = p.kind === 'saved' ? saved : found.data?.list;
  const near = p.kind === 'find' && found.data?.sure === false;
  if (!list || found.error) return <AnswerLayout><Waiting remote={found} what="recipes" /></AnswerLayout>;
  if (!list.length)
    return (
      <AnswerLayout>
        <Panel className="py-9! text-center">
          <p aria-hidden className="text-4xl">🍳</p>
          <h2 className="mt-3 text-xl font-semibold text-balance">{p.kind === 'saved' ? 'No saved recipes yet' : `No recipe for ${'text' in p ? p.text : 'that'}`}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-balance text-muted">{p.kind === 'saved' ? 'Tap the heart on one you like and it’ll be here.' : 'This cookbook has a few hundred dishes in it. Try something simpler, or what you have, like “what can I make with chicken”.'}</p>
        </Panel>
      </AnswerLayout>
    );
  // A dish by name goes straight to the best one
  const id = open ?? (p.kind === 'find' && !near ? list[0].id : null);
  const rest = list.filter((r) => r.id !== id);
  return (
    <AnswerLayout>
      {id && <Dish key={id} id={id} back={p.kind === 'find' && !near ? undefined : () => setOpen(null)} />}
      {rest.length > 0 && (!id || (p.kind === 'find' && !near)) && (
        <div className={cx('transition-opacity', found.stale && 'opacity-50')}>
          <h2 className="mb-3 text-sm text-muted">{id ? 'Or one of these' : near ? `Nothing quite like “${p.text}”, but these are close` : p.kind === 'with' ? `With ${p.text}` : p.kind === 'saved' ? 'Your saved recipes' : 'How about…'}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {rest.slice(0, 24).map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => (setOpen(r.id), window.scrollTo({ top: 0, behavior: 'smooth' }))} className="block w-full overflow-hidden rounded-2xl border border-line bg-surface/80 text-left transition hover:border-accent/50 active:scale-[0.98]">
                  <img src={`${r.picture}/preview`} alt="" loading="lazy" className="aspect-4/3 w-full bg-surface-2 object-cover" />
                  <span className="line-clamp-2 min-h-12 px-3 py-2 text-sm font-medium">{r.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {p.kind === 'any' && <p className="mt-4 text-center"><Button onClick={found.retry}>Show me others</Button></p>}
        </div>
      )}
    </AnswerLayout>
  );
}

function Dish({ id, back }: { id: string; back?: () => void }) {
  const r = useRemote(`recipe:${id}`, (signal) => getRecipe(id, signal), 0);
  return (
    <>
      {back && <Button size="sm" variant="ghost" onClick={back}>‹ Back</Button>}
      {r.data && !r.error ? <Open r={r.data} /> : <Waiting remote={r} what="the recipe" />}
    </>
  );
}

/** They don't say how many they feed, and four's about usual. */
const USUAL = 4;
function Open({ r }: { r: Recipe }) {
  const saved = cookbook.use().some((x) => x.id === r.id);
  const [people, setPeople] = useState(USUAL);
  const [got, setGot] = useState<number[]>([]);
  const [american, setAmerican] = useStoredState('recipes-us', !uk);
  const by = people / USUAL;
  const amount = (a: string) => {
    const s = scale(a, by);
    return { shown: s, also: american ? inAmerican(s) : null };
  };
  return (
    <>
      <div className="overflow-hidden rounded-3xl border border-line bg-surface/80">
        <img src={r.picture} alt={r.name} className="aspect-video w-full bg-surface-2 object-cover" />
        <div className="flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-semibold tracking-tight text-balance">{r.name}</h2>
            <p className="mt-0.5 text-sm text-muted">{[r.from, r.sort].filter(Boolean).join(' · ')}</p>
          </div>
          <button type="button" aria-pressed={saved} aria-label="Save this recipe" onClick={() => cookbook.set(saved ? cookbook.get().filter((x) => x.id !== r.id) : [{ id: r.id, name: r.name, picture: r.picture }, ...cookbook.get()].slice(0, 200))} className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface-2/60">
            <motion.svg viewBox="0 0 24 24" width="22" height="22" animate={{ scale: saved ? [1, 1.35, 1] : 1 }} fill={saved ? 'var(--bad)' : 'none'} stroke={saved ? 'var(--bad)' : 'currentColor'} strokeWidth="2" strokeLinejoin="round"><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20Z" /></motion.svg>
          </button>
        </div>
      </div>
      <Panel title="Ingredients" actions={<Segmented size="sm" label="Units" value={american ? 'us' : 'as'} onChange={(v) => setAmerican(v === 'us')} options={[{ value: 'us', label: 'oz and °F' }, { value: 'as', label: 'g and °C' }]} />}>
        <div className="mb-3 flex items-center justify-between rounded-2xl bg-surface-2/60 px-4 py-2">
          <span className="text-sm">Feeding <span className="ml-1 text-xl font-semibold tabular-nums">{people}</span></span>
          <span className="flex gap-2">
            <Button aria-label="One fewer" className="size-10! p-0! text-lg!" disabled={people <= 1} onClick={() => setPeople(people - 1)}>−</Button>
            <Button aria-label="One more" className="size-10! p-0! text-lg!" disabled={people >= 40} onClick={() => setPeople(people + 1)}>+</Button>
          </span>
        </div>
        <ul className="divide-y divide-line">
          {r.ingredients.map((x, i) => {
            const on = got.includes(i);
            const a = amount(x.amount);
            return (
              <li key={i}>
                <button type="button" aria-pressed={on} onClick={() => setGot(on ? got.filter((g) => g !== i) : [...got, i])} className={cx('flex w-full items-center gap-3 py-2.5 text-left transition-opacity', on && 'opacity-50')}>
                  <span className={cx('grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-colors', on ? 'border-good bg-good text-white' : 'border-line')}>{on && <CheckIcon size={15} className="ink" strokeWidth={3} />}</span>
                  <span className={cx('min-w-0 flex-1 first-letter:uppercase', on && 'line-through')}>{x.what}</span>
                  <span className="max-w-[50%] text-right text-sm tabular-nums">{a.also ?? a.shown}{a.also && <span className="block text-xs text-muted">{a.shown}</span>}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">This recipe doesn't say how many it feeds, so the amounts as written are counted as {USUAL} people.</p>
        <Send key={people} r={r} items={r.ingredients.filter((_, i) => !got.includes(i)).map((x) => { const a = amount(x.amount); return `${x.what}${a.shown ? `, ${a.also ?? a.shown}` : ''}`.slice(0, 200); })} />
      </Panel>
      <Panel title="Steps">
        <ol className="space-y-4">{r.steps.map((s, i) => <Step key={i} n={i + 1} text={s} american={american} dish={r.name} />)}</ol>
      </Panel>
      <p className="text-center text-sm text-muted">
        {r.video && <><a href={r.video} target="_blank" rel="noreferrer" className="underline hover:text-fg">Watch it being made</a> · </>}
        {r.source && <><a href={r.source} target="_blank" rel="noreferrer" className="underline hover:text-fg">Where it's from</a> · </>}
        Recipes from <a href="https://www.themealdb.com/" target="_blank" rel="noreferrer" className="underline hover:text-fg">TheMealDB</a>
      </p>
    </>
  );
}

function Step({ n, text, american, dish }: { n: number; text: string; american: boolean; dish: string }) {
  const [done, setDone] = useState(false);
  const [going, setGoing] = useState<number[]>([]);
  return (
    <li className={cx('flex gap-3 transition-opacity', done && 'opacity-45')}>
      <button type="button" aria-pressed={done} aria-label={`Step ${n} done`} onClick={() => setDone(!done)} className={cx('grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold transition-colors', done ? 'bg-good text-white' : 'bg-accent-soft text-accent')}>{done ? <CheckIcon size={16} className="ink" strokeWidth={3} /> : n}</button>
      <p className="min-w-0 flex-1 pt-1 leading-relaxed">
        {pieces(text, american).map((x, i) =>
          'seconds' in x ? (
            <button key={i} type="button" title="Start a timer" onClick={() => (startTimer(x.seconds, timerName(text, dish)), setGoing([...going, i]))} className={cx('mx-0.5 rounded-lg px-1.5 font-medium whitespace-nowrap', going.includes(i) ? 'bg-good-soft text-good' : 'bg-accent-soft text-accent')}>{going.includes(i) ? '✓' : '⏱'} {x.text}</button>
          ) : 'also' in x ? <span key={i}>{x.text} <b className="font-medium">({x.also})</b></span> : <span key={i}>{x.text}</span>,
        )}
      </p>
    </li>
  );
}

/** Puts whatever isn't checked off onto a board you share, on its shopping list. */
function Send({ r, items }: { r: Recipe; items: string[] }) {
  const ask = useAsk();
  const mine = boards.use();
  const [choosing, setChoosing] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | { name: string }>('idle');
  const tasks = (list: string) => items.map((text, i) => ({ id: crypto.randomUUID(), kind: 'task' as const, in: list, text, done: false, made: Date.now() + i + 1 }));
  const to = async (code: string, name: string) => {
    setState('busy');
    const ok = await addToBoard(code, () => {
      const list = crypto.randomUUID();
      return [{ id: list, kind: 'list' as const, title: r.name.slice(0, 60), made: Date.now() }, ...tasks(list)];
    });
    setState(ok ? { name } : 'failed');
  };
  const fresh = async () => {
    setState('busy');
    const code = newSyncCode();
    const list = crypto.randomUUID();
    const all = [{ id: 'board', kind: 'board', name: 'Shopping' }, { id: list, kind: 'list', title: r.name.slice(0, 60), made: Date.now() }, ...tasks(list)].map((i) => ({ ...i, at: Date.now() }));
    const ok = await startBoard(code, Object.fromEntries(all.map((i) => [i.id, i])) as unknown as Board);
    setState(ok ? { name: keepBoard(code, 'Shopping') } : 'failed');
  };
  if (typeof state === 'object') return <p role="status" className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-good-soft px-4 py-2.5 text-sm">Added to {state.name}. <Button size="sm" onClick={() => ask(boardQuestion(state.name))}>Open it</Button></p>;
  return (
    <div className="mt-4">
      <Button variant="soft" className="w-full" disabled={!items.length || state === 'busy'} onClick={() => (mine.length ? setChoosing(!choosing) : void fresh())}>{state === 'busy' ? 'Adding…' : items.length ? `Put ${items.length === 1 ? 'the last one' : `${items.length} things`} on a shopping list to share` : 'You have everything'}</Button>
      <AnimatePresence initial={false}>
        {choosing && state !== 'busy' && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-hidden">
            <div className="flex flex-wrap gap-2 pt-3">{mine.map((b) => <Button key={b.code} size="sm" onClick={() => void to(b.code, b.name)}>{b.name}</Button>)}<Button size="sm" variant="ghost" onClick={() => void fresh()}>A new board</Button></div>
          </motion.div>
        )}
      </AnimatePresence>
      {state === 'failed' && <p role="alert" className="mt-2 text-sm text-warn">That didn't go through. Check your connection, or try again later if sharing is down.</p>}
    </div>
  );
}
