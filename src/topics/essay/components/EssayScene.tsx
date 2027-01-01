import { motion } from 'motion/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { SPRING } from '@/core/ui/motion';
import { rolled } from '@/core/ui/Rolling';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { play } from '@/topics/eggs/logic/effects';
import { LONG, check, gradeName, gradeNote, pieces } from '../logic/essay';
import type { Problem } from '../logic/essay';

const GOALS = [250, 500, 750, 1000, 1500];
const MARK: Record<Exclude<Problem, 'long'>, string> = {
  weak: 'rounded bg-warn/20 underline decoration-warn decoration-2 underline-offset-4',
  repeat: 'rounded bg-accent/20',
  starts: 'rounded underline decoration-dashed decoration-accent decoration-2 underline-offset-4',
};
const DRAFT = 'essay-draft';
const readDraft = () => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } };

export function EssayScene({ problem: p }: { problem: { goal: number | null } }) {
  const [text, setText] = useState(readDraft);
  const [goal, setGoal] = useStoredState<number>('essay-goal', 500);
  const [view, setView] = useState<'write' | 'marked'>('write');
  const [was, setWas] = useState<string | null>(null);
  const [copied, flash] = useFlash();
  const box = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(text);
  latest.current = text;
  useEffect(() => { if (p.goal) setGoal(p.goal); }, [p.goal]);
  // Kept as it's written, and when the page goes away, so a closed tab doesn't lose an essay
  const keep = () => {
    try {
      if (latest.current) localStorage.setItem(DRAFT, latest.current);
      else localStorage.removeItem(DRAFT);
    } catch { /* full: it's still on screen */ }
  };
  useEffect(() => { const t = setTimeout(keep, 600); return () => clearTimeout(t); }, [text]);
  useEffect(() => { window.addEventListener('pagehide', keep); return () => { window.removeEventListener('pagehide', keep); keep(); }; }, []);
  // The checking can lag behind a little: the typing can't
  const slow = useDeferredValue(text);
  const c = useMemo(() => check(slow), [slow]);
  const share = Math.min(1, c.words / goal);
  const reached = useRef(share >= 1);
  useEffect(() => {
    if (share >= 1 && !reached.current) play('party');
    reached.current = share >= 1;
  }, [share]);
  const go = (at: number, to: number) => {
    setView('write');
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(at, to);
      // Selecting doesn't scroll a text box everywhere, so move to about the right line
      if (box.current) box.current.scrollTop = Math.max(0, (at / Math.max(1, text.length)) * box.current.scrollHeight - box.current.clientHeight / 2);
      box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };
  const most = Math.max(LONG + 5, ...c.lengths);
  const clean = c.words >= 30 && !c.long.length && !c.repeats.length && !c.weak.length && !c.starts.length;
  return (
    <AnswerLayout>
      <div className="rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p><span className="text-4xl font-semibold tracking-tight tabular-nums">{rolled(c.words.toLocaleString(LOCALE))}</span> <span className="text-muted">of {goal.toLocaleString(LOCALE)} words</span></p>
          <p role="status" className="text-sm text-muted">{share >= 1 ? '🎉 Goal reached' : c.words ? `${(goal - c.words).toLocaleString(LOCALE)} to go` : ''}</p>
        </div>
        <div aria-hidden className="mt-2.5 h-2 overflow-hidden rounded-full bg-line"><motion.div className={cx('h-full rounded-full', share >= 1 ? 'bg-good' : 'bg-accent')} initial={false} animate={{ width: `${share * 100}%` }} transition={SPRING} /></div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Word goal">{[...new Set([...GOALS, goal])].sort((a, b) => a - b).map((g) => <Chip key={g} active={g === goal} onClick={() => setGoal(g)}>{g.toLocaleString(LOCALE)}</Chip>)}</div>
      </div>

      {view === 'write' ? (
        <textarea ref={box} aria-label="Your essay" value={text} onChange={(e) => (setText(e.target.value), setWas(null))} placeholder="Write here, or paste in what you have" rows={12} className="block w-full resize-y rounded-3xl border border-line bg-surface/80 p-5 text-[16px] leading-relaxed outline-none placeholder:text-muted focus:border-accent/60 focus:ring-4 focus:ring-accent/10" />
      ) : (
        <div className="max-h-[32rem] overflow-y-auto rounded-3xl border border-line bg-surface/80 p-5 leading-relaxed break-words whitespace-pre-wrap">
          {pieces(slow, c.spots).map((x) => <span key={x.at} className={cx(x.long && 'bg-bad/10', x.kind && MARK[x.kind])}>{x.text}</span>)}
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {text && <Button size="sm" onClick={() => setView(view === 'write' ? 'marked' : 'write')}>{view === 'write' ? 'Show what to fix' : 'Back to writing'}</Button>}
        {text && <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(text).then(flash, () => {})}>{copied ? 'Copied' : 'Copy it all'}</Button>}
        {text ? <Button size="sm" variant="ghost" onClick={() => (setWas(text), setText(''), setView('write'))}>Start over</Button> : was && <Button size="sm" onClick={() => (setText(was), setWas(null))}>Bring it back</Button>}
      </div>

      {c.words > 0 && (
        <Panel title="Reading level">
          {c.grade === null ? <p className="text-sm text-muted">Write a couple more sentences to see it.</p> : <><p className="text-2xl font-semibold tracking-tight">{gradeName(c.grade)}</p><p className="text-sm text-muted">{gradeNote(c.grade)}</p></>}
          {c.lengths.length > 2 && (
            <>
              <p className="mt-4 text-sm text-muted">How long each sentence is. A mix of short and long reads best.</p>
              <div role="img" aria-label={`${c.sentences} sentences, ${Math.round(c.words / c.sentences)} words each on average`} className="mt-2 flex h-16 items-end gap-0.5 overflow-hidden">{c.lengths.slice(-60).map((n, i) => <span key={i} title={`${n} words`} className={cx('max-w-4 min-w-0.5 flex-1 rounded-t', n > LONG ? 'bg-warn' : 'bg-accent')} style={{ height: `${Math.max(6, (n / most) * 100)}%` }} />)}</div>
            </>
          )}
        </Panel>
      )}
      {clean && <p role="status" className="rounded-2xl bg-good-soft py-3 text-center text-sm font-medium">Nothing stands out to fix. Nice writing!</p>}
      {c.long.length > 0 && <Fix title={`${c.long.length === 1 ? 'A long sentence' : `${c.long.length} long sentences`}`} note="Could it be two?" swatch="bg-bad/20">{c.long.slice(0, 6).map((s) => <li key={s.at}><button type="button" onClick={() => go(s.at, s.at + s.text.length)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-accent"><span className="min-w-0 flex-1 truncate">{s.text}</span><span className="shrink-0 text-sm text-muted">{s.words} words ›</span></button></li>)}</Fix>}
      {c.repeats.length > 0 && <Fix title="Used a lot" note="Fine if it's what the essay's about. Otherwise try another word." swatch="bg-accent/30">{c.repeats.map((r) => <li key={r.word} className="flex justify-between py-2"><span>{r.word}</span><span className="text-sm text-muted tabular-nums">{r.times} times</span></li>)}</Fix>}
      {c.weak.length > 0 && <Fix title="Words that don't add much" swatch="bg-warn/40">{c.weak.slice(0, 8).map((w) => <li key={w.word} className="flex justify-between gap-4 py-2"><span className="shrink-0">{w.word}{w.times > 1 && <span className="text-sm text-muted"> ×{w.times}</span>}</span><span className="text-right text-sm text-muted">{w.try}</span></li>)}</Fix>}
      {c.starts.length > 0 && <Fix title="The same start" note="Try opening one of them another way." swatch="border-b-2 border-dashed border-accent">{c.starts.slice(0, 5).map((s) => <li key={s.at}><button type="button" onClick={() => go(s.at, s.at + s.word.length)} className="flex w-full justify-between py-2.5 text-left hover:text-accent"><span>“{s.word}”</span><span className="text-sm text-muted">{s.times} sentences in a row ›</span></button></li>)}</Fix>}
      <p className="text-center text-xs text-balance text-muted">This is all worked out on your device. Your writing is kept here and isn't sent anywhere.</p>
    </AnswerLayout>
  );
}
function Fix({ title, note, swatch, children }: { title: string; note?: string; swatch: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur sm:p-5">
      <h3 className="flex items-center gap-2 font-medium"><span aria-hidden className={cx('size-3.5 shrink-0 rounded', swatch)} />{title}</h3>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <ul className="mt-2 divide-y divide-line">{children}</ul>
    </section>
  );
}
