import { useAsk } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { CheckIcon } from '@/core/ui/icons';
import { Button, Panel } from '@/core/ui/primitives';
import { nameOf, practiceQuestion } from '@/topics/practice/logic/practice';
import { active, habits, mistakes, SORTED } from '../logic/mistakes';
import { SLIPS } from '../logic/slips';

export function MistakesScene() {
  const ask = useAsk();
  const all = mistakes.use();
  const left = active(all);
  const often = habits(all);
  const sorted = all.length - left.length;
  if (!all.length)
    return (
      <AnswerLayout>
        <Panel className="py-10! text-center">
          <h2 className="text-2xl font-semibold">No mistakes yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">When a practice answer goes wrong, Asyou works out what kind of slip it was. The ones you keep making show up here, with questions to fix them.</p>
          <Button variant="primary" className="mt-6" onClick={() => ask(practiceQuestion(null))}>Practice</Button>
        </Panel>
      </AnswerLayout>
    );
  return (
    <AnswerLayout>
      <Panel className="text-center">
        <p className="text-4xl font-semibold tabular-nums sm:text-5xl">{left.length}</p>
        <p className="mt-1 text-sm text-muted">{left.length === 1 ? 'question' : 'questions'} to put right{sorted > 0 && `, ${sorted} sorted already`}</p>
        {left.length > 0 && <Button variant="primary" className="mt-5" onClick={() => ask(practiceQuestion('mistakes'))}>Practice questions like these</Button>}
        {!left.length && <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-good"><CheckIcon size={16} className="ink" /> All sorted</p>}
      </Panel>
      {often.map((h) => (
        <Panel key={h.slip} title={SLIPS[h.slip].name} actions={<span className="text-sm text-muted tabular-nums">{h.times} times</span>}>
          <p className="leading-relaxed">{SLIPS[h.slip].tip}</p>
          <p className="mt-2 text-sm text-muted">Mostly in {h.topics.slice(0, 3).map((t) => nameOf(t).toLowerCase()).join(', ')}.</p>
          <Button variant="soft" className="mt-4" onClick={() => ask(practiceQuestion(`slip-${h.slip}`))}>Practice this</Button>
        </Panel>
      ))}
      {left.length > 0 && (
        <Panel title="What went wrong">
          <ul className="trickle divide-y divide-line">
            {left.slice(0, 12).map((m) => (
              <li key={m.q}>
                <button type="button" title="Open the full working" onClick={() => ask(m.q)} className="w-full py-3 text-left hover:text-accent">
                  <span className="block font-mono text-sm break-words">{m.q}</span>
                  <span className="mt-1 block text-xs text-muted">{m.wrote ? <>You put <span className="font-mono">{m.wrote}</span>. </> : 'Left blank. '}{m.slip ? SLIPS[m.slip].spotted : nameOf(m.topic)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">A question comes off the list after {SORTED} right answers to ones like it.</p>
        </Panel>
      )}
    </AnswerLayout>
  );
}
