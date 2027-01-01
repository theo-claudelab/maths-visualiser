import { say } from '@/core/region';
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { dayOf, record } from '@/core/log';
import { PracticeContext } from '@/core/practice';
import type { CheckResult } from '@/core/steps/types';
import { AnswerLayout } from '@/core/ui/Answer';
import { Verdict } from '@/core/ui/CheckBar';
import { CheckIcon, XIcon } from '@/core/ui/icons';
import { Rolling } from '@/core/ui/Rolling';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { addMistake, mistakes, putRight, seedsFor } from '@/topics/mistakes/logic/mistakes';
import { SLIPS, slipIn } from '@/topics/mistakes/logic/slips';
import type { Slip } from '@/topics/mistakes/logic/slips';
import { nextQuestion, open } from '../logic/bank';
import { LENGTH, MIXES, SKILLS, bests, finished, nameOf, practiceQuestion, rounds, score, secondGo, sessions, slipOf, weak } from '../logic/practice';
import type { Asked, Mark, PracticeQuery, Session } from '../logic/practice';

export function PracticeScene({ problem: { topic } }: { problem: PracticeQuery }) {
  return topic ? <Round key={topic} topic={topic} /> : <Choose />;
}

function Choose() {
  const ask = useAsk();
  const best = bests.use();
  const going = sessions.use().find((s) => !finished(s));
  return (
    <AnswerLayout>
      <div className="text-center">
        <h2 className="text-2xl font-semibold">{say('What do you want to practice?')}</h2>
        <p className="mt-1 text-sm text-muted">Ten questions, marked as you go, with full working when you want it.</p>
      </div>
      {going && (
        <button type="button" onClick={() => ask(practiceQuestion(going.topic))} className="w-full rounded-2xl border border-accent/50 bg-accent-soft px-4 py-3 text-left">
          Keep going with {nameOf(going.topic).toLowerCase()} <span className="text-sm text-muted">· question {going.asked.filter((a) => a.mark).length + 1} of {going.length}</span>
        </button>
      )}
      {[...new Set(SKILLS.map((k) => k.subject))].map((subject) => (
        <section key={subject} aria-label={subject}>
          <h3 className="mb-2 text-sm font-medium text-muted">{say(subject)}</h3>
          <div className="trickle grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[...MIXES, ...SKILLS].filter((k) => k.subject === subject).map((k) => {
              const b = best.find((x) => x.topic === k.id);
              return (
                <button key={k.id} type="button" onClick={() => ask(practiceQuestion(k.id))} className="min-w-0 rounded-2xl border border-line bg-surface/80 px-4 py-3 text-left backdrop-blur hover:border-accent/50">
                  <span className="block text-sm font-medium">{nameOf(k.id)}</span>
                  <span className={cx('mt-0.5 block text-xs tabular-nums', b?.right === b?.of && b ? 'text-good' : 'text-muted')}>{b ? `Best ${b.right} out of ${b.of}` : 'Not tried yet'}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </AnswerLayout>
  );
}

const store = (s: Session) => sessions.set([s, ...sessions.get().filter((x) => x.topic !== s.topic)].slice(0, 8));

function Round({ topic }: { topic: string }) {
  const s = sessions.use().find((x) => x.topic === topic);
  const slip = slipOf(topic);
  // A round on your mistakes is made from the questions that went wrong
  const fresh = (): Session => ({ topic, length: LENGTH, asked: [], ...(slip !== null && { from: seedsFor(mistakes.get(), slip) }) });
  const start = (next: Session = fresh()) => store({ ...next, asked: [nextQuestion(next)] });
  useToggleKey(() => !s && start(), !!s);
  if (!s)
    return (
      <AnswerLayout>
        <Panel className="py-10! text-center">
          <h2 className="text-2xl font-semibold">{nameOf(topic)}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{slip === null ? 'Ten questions. Your first answer to each is the one that counts, and anything you got wrong before comes back.' : slip ? SLIPS[slip as Slip].tip : 'Ten new questions like the ones that went wrong. Two right answers and each one is sorted.'}</p>
          <Button variant="primary" className="mt-6" onClick={() => start()}>Start</Button>
        </Panel>
      </AnswerLayout>
    );
  const at = s.asked.at(-1)!;
  if (finished(s) && s.done) return <Results s={s} start={start} />;
  return (
    <One
      key={`${s.asked.length}:${at.q}`}
      s={s}
      asked={at}
      onMark={(mark, wrote, slipped) => {
        record(at.topic, mark === 'right');
        // Right means it can come off the list to go over again; wrong puts it on
        const rest = weak.get().filter((w) => w.q !== at.q && !(mark === 'right' && w.q === at.seed));
        weak.set(mark === 'wrong' ? [{ topic: at.topic, q: at.q }, ...rest].slice(0, 60) : rest);
        if (mark === 'wrong') mistakes.set(addMistake(mistakes.get(), { q: at.q, topic: at.topic, slip: slipped, wrote }));
        else if (at.seed) mistakes.set(putRight(mistakes.get(), at.seed));
        store({ ...s, asked: [...s.asked.slice(0, -1), { ...at, mark }] });
      }}
      onNext={() => {
        if (s.asked.length < s.length) return store({ ...s, asked: [...s.asked, nextQuestion(s)] });
        const now = { topic, right: score(s), of: s.length };
        const was = bests.get().find((b) => b.topic === topic);
        // A round of only the hard ones isn't a fair score to compare
        if (!s.from && (!was || now.right > was.right)) bests.set([now, ...bests.get().filter((b) => b.topic !== topic)]);
        rounds.set([{ ...now, day: dayOf(new Date()) }, ...rounds.get()].slice(0, 200));
        store({ ...s, done: true });
      }}
    />
  );
}

const LETTERS: Record<string, string[]> = { spanish: ['á', 'é', 'í', 'ó', 'ú', 'ñ'], french: ['é', 'è', 'ê', 'à', 'ç', 'û'], german: ['ä', 'ö', 'ü', 'ß'] };
// Nothing to type but words and years
const WORDY = ['english', 'us-history', 'geography', 'biology', 'physics-terms', 'chemistry-terms', 'computer-science', 'government', 'economics', 'psychology', 'arts'];
const SYMBOLS = ['²', '³', '√', 'π', '×', '≤', '≥', '°'];

function One({ s, asked, onMark, onNext }: { s: Session; asked: Asked; onMark: (m: Mark, wrote: string, slip: Slip | null) => void; onNext: () => void }) {
  const question = useMemo(() => open(asked.q, asked.topic), [asked.q, asked.topic]);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [slip, setSlip] = useState<Slip | null>(null);
  const [working, setWorking] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const right = result?.status === 'correct';
  // Straight into the answer box, except on a phone (where the keyboard would cover the question)
  // or while something is still being typed at the top
  useEffect(() => {
    const el = document.activeElement;
    if (matchMedia('(pointer: fine)').matches && !(el instanceof HTMLInputElement)) box.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (right) next.current?.focus({ preventScroll: true }); // so Enter goes on
  }, [right]);
  useEffect(() => {
    if (!question) onNext(); // saved by an older version, and no longer readable
  }, [question]);
  if (!question) return null;
  const { module, problem } = question;

  const check = () => {
    if (!answer.trim()) return;
    const r = question.check(answer);
    setResult(r);
    setAttempt((a) => a + 1);
    const wrong = r.status === 'incorrect' ? slipIn(answer, question.check) : null;
    setSlip(wrong);
    if (!asked.mark && (r.status === 'correct' || r.status === 'incorrect')) onMark(r.status === 'correct' ? 'right' : 'wrong', answer.trim(), wrong);
  };
  const insert = (sym: string) => {
    const el = box.current;
    const [a, b] = [el?.selectionStart ?? answer.length, el?.selectionEnd ?? answer.length];
    setAnswer(answer.slice(0, a) + sym + answer.slice(b));
    setResult(null);
    requestAnimationFrame(() => (el?.focus(), el?.setSelectionRange(a + sym.length, a + sym.length)));
  };
  return (
    <div className="cascade space-y-5">
      <AnswerLayout>
        <Progress s={s} />
        <motion.div initial={{ opacity: 0, x: 40, rotate: 1 }} animate={{ opacity: 1, x: 0, rotate: 0 }}>
          <Panel>
            <p className="text-sm text-muted">Question {s.asked.length} of {s.length}</p>
            <div className="py-7 text-center">
              {question.say && <p className="mb-2 text-sm text-muted">{question.say}</p>}
              <h2 className={cx('font-semibold tracking-tight text-balance break-words', asked.q.length > 45 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl')}>{question.say || !/^[a-z]{2,}/.test(asked.q) ? asked.q : asked.q[0].toUpperCase() + asked.q.slice(1)}</h2>
            </div>
            <form
              onSubmit={(e) => (e.preventDefault(), right ? onNext() : check())}
              className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 pl-4 focus-within:border-accent/60 focus-within:ring-4 focus-within:ring-accent/10"
            >
              <input
                ref={box}
                value={answer}
                onChange={(e) => (setAnswer(e.target.value), setResult(null))}
                placeholder={/^(?:a|one|just) /.test(question.like) ? `${question.like[0].toUpperCase()}${question.like.slice(1)}` : `e.g. ${question.like}`}
                aria-label="Your answer"
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent font-mono text-[16px] outline-none placeholder:font-sans placeholder:text-muted"
              />
              <Button type="submit" variant={right ? 'secondary' : 'primary'} disabled={!answer.trim() || right}>Check</Button>
            </form>
            <div className="trickle mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Symbols">
              {(WORDY.includes(asked.topic) ? [] : (LETTERS[asked.topic] ?? SYMBOLS)).map((k) => (
                <button key={k} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(k)} className="h-8 min-w-8 rounded-lg border border-line bg-surface font-mono text-sm hover:border-accent/50">{k}</button>
              ))}
            </div>
            <Verdict result={result} attempt={attempt} />
            {slip && result?.status === 'incorrect' && <p className="focus-in mt-2 text-sm"><span className="font-medium">{SLIPS[slip].spotted}</span> <span className="text-muted">{SLIPS[slip].tip}</span></p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  if (!asked.mark) onMark('wrong', '', null);
                  setWorking((w) => !w);
                }}
              >
                {working ? 'Hide the working' : asked.mark ? 'Show the working' : "I'm stuck: show the working"}
              </Button>
              {asked.mark && (
                <button ref={next} type="button" onClick={onNext} className={cx('h-10 rounded-xl px-4 text-sm font-medium', right || working ? 'bg-accent text-accent-fg' : 'border border-line bg-surface')}>
                  {s.asked.length < s.length ? 'Next question' : 'See how you did'}
                </button>
              )}
            </div>
          </Panel>
        </motion.div>
      </AnswerLayout>
      <AnimatePresence>
        {working && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <PracticeContext.Provider value={{ available: false, tryAnother: () => false, embedded: true }}>
              <Suspense fallback={null}>
                <module.Scene problem={problem} />
              </Suspense>
            </PracticeContext.Provider>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Progress({ s }: { s: Session }) {
  return (
    <ol className="flex gap-1.5" aria-label={`${score(s)} right so far`}>
      {Array.from({ length: s.length }, (_, i) => {
        const m = s.asked[i]?.mark;
        return <li key={`${i}${m ?? ''}`} style={s.done ? { animationDelay: `${i * 60}ms` } : undefined} className={cx('h-2 flex-1 rounded-full', s.done ? 'hop' : m && 'pop', m === 'right' ? 'bg-good' : m === 'wrong' ? 'bg-bad' : i === s.asked.length - 1 ? 'bg-accent' : 'bg-line')} />;
      })}
    </ol>
  );
}

function Results({ s, start }: { s: Session; start: (next?: Session) => void }) {
  const ask = useAsk();
  const right = score(s);
  const missed = s.asked.filter((a) => a.mark === 'wrong');
  const best = bests.use().find((b) => b.topic === s.topic);
  // Every one right is worth some confetti
  useEffect(() => {
    if (right === s.length) void import('@/topics/eggs/logic/effects').then(({ play }) => play('party'));
  }, []);
  return (
    <AnswerLayout>
      <Progress s={s} />
      <Panel className="text-center">
        <p className="mt-2 text-sm text-muted">{s.from ? `Going over ${nameOf(s.topic).toLowerCase()}` : nameOf(s.topic)}</p>
        <p className="mt-1 text-5xl font-semibold tabular-nums sm:text-6xl" role="status"><Rolling>{right}</Rolling> <span className="text-2xl text-muted">out of {s.length}</span></p>
        <p className="mt-2 text-sm text-muted">{right === s.length ? 'Every one right.' : missed.length === 1 ? 'Just one to go over.' : `${missed.length} to go over.`}{!s.from && best && best.right > right && ` Your best is ${best.right}.`}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {missed.length > 0 && <Button variant="primary" onClick={() => start(secondGo(s))}>Practice the ones you missed</Button>}
          <Button variant={missed.length ? 'secondary' : 'primary'} onClick={() => start()}>Another ten</Button>
          <Button variant="ghost" onClick={() => ask('practice')}>Change topic</Button>
        </div>
      </Panel>
      <Panel title="Your questions">
        <ol className="trickle space-y-1">
          {s.asked.map((a, i) => (
            <li key={i}>
              <button type="button" onClick={() => ask(a.q)} title="Open the full working" className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2">
                <span className={a.mark === 'right' ? 'text-good' : 'text-bad'}>{a.mark === 'right' ? <CheckIcon size={16} /> : <XIcon size={16} />}</span>
                <span className="sr-only">{a.mark}:</span>
                <span className="min-w-0 truncate font-mono text-sm">{a.q}</span>
              </button>
            </li>
          ))}
        </ol>
      </Panel>
    </AnswerLayout>
  );
}
