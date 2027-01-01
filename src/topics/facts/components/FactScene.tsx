import { by, say } from '@/core/region';
import { useAsk } from '@/core/ask';
import { usePractice } from '@/core/practice';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { RichText } from '@/core/ui/Tex';
import { answerOf, eventOf, nameOfFact } from '../logic/facts';
import type { FactProblem } from '../logic/facts';

const NAMES = { english: 'English', 'us-history': 'history', geography: 'geography', biology: 'biology', 'physics-terms': 'physics terms', 'chemistry-terms': 'chemistry terms', 'computer-science': 'computer science', economics: 'economics', government: 'government', psychology: 'psychology', arts: 'art and music' };

export function FactScene({ problem: { fact, near, subject } }: { problem: FactProblem }) {
  const ask = useAsk();
  const embedded = usePractice()?.embedded;
  const answer = say(answerOf(fact));
  const big = answer[0].toUpperCase() + answer.slice(1);
  return (
    <AnswerLayout>
      <Headline label={fact.ask} value={big} />
      {fact.more && (
        <Panel>
          <p className="text-center text-lg leading-relaxed text-balance"><RichText text={fact.more} /></p>
        </Panel>
      )}
      {!embedded && (
        <>
          <Panel title={fact.set === 'date' ? 'Around then' : fact.set === 'term' ? 'Others to know' : fact.set === 'person' ? 'Others to try' : 'More capitals'}>
            {fact.set === 'date' ? (
              <ol className="trickle space-y-1">
                {near.map((f) => (
                  <li key={f.ask}>
                    <button type="button" aria-current={f === fact} onClick={() => ask(f.ask)} className={cx('flex w-full items-baseline gap-4 rounded-xl border px-3 py-2 text-left', f === fact ? 'border-accent/50 bg-accent-soft' : 'border-transparent hover:bg-surface-2')}>
                      <b className="w-16 shrink-0 tabular-nums">{answerOf(f)}</b>
                      <span className="min-w-0">{eventOf(f)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="trickle flex flex-wrap gap-2">{near.filter((f) => f !== fact).map((f) => <Chip key={f.ask} onClick={() => ask(f.set === 'term' || f.set === 'person' ? f.ask : f.names[0])}>{nameOfFact(f)}</Chip>)}</div>
            )}
          </Panel>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => ask(`${by('practice', 'practise')} ${NAMES[subject].toLowerCase()}`)}>{by('Practice', 'Practise')} {NAMES[subject]}</Button>
            <Button onClick={() => ask(`look up ${fact.set === 'date' || /^\d+$/.test(fact.answer) ? fact.names[0] : fact.answer}`)}>Read more</Button>
          </div>
        </>
      )}
    </AnswerLayout>
  );
}
