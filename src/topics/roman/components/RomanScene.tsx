import { LOCALE } from '@/core/region';
import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Copyable, Headline } from '@/core/ui/Answer';
import { NumberField } from '@/core/ui/fields';
import { Panel, cx } from '@/core/ui/primitives';
import { MAX, fromRoman, parts, romanQuestion, toRoman } from '../logic/roman';
import type { Roman } from '../logic/roman';

export function RomanScene({ problem: { value, from } }: { problem: Roman }) {
  const ask = useAsk();
  const text = toRoman(value);
  const [draft, setDraft] = useState<string | null>(null);
  const answer = from === 'number' ? text : value.toLocaleString(LOCALE, { useGrouping: value > 9999 });
  return (
    <AnswerLayout>
      <Headline label={from === 'number' ? `${value} in Roman numerals` : `${text} in numbers`} value={<Copyable text={answer}>{answer}</Copyable>} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField big label="Number" value={value} min={1} max={MAX} onChange={(v) => Number.isInteger(v) && ask(romanQuestion(v, 'number'))} />
        <input
          aria-label="Roman numeral"
          value={draft ?? text}
          aria-invalid={draft !== null && !fromRoman(draft)}
          spellCheck={false}
          autoComplete="off"
          onFocus={(e) => (setDraft(text), e.currentTarget.select())}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onChange={(e) => {
            const t = e.target.value.toUpperCase().replace(/[^MDCLXVI]/g, '');
            setDraft(t);
            const v = fromRoman(t);
            if (v) ask(romanQuestion(v, 'numeral'));
          }}
          className="h-16 w-full min-w-0 rounded-2xl border border-line bg-surface-2/60 px-4 text-2xl font-semibold uppercase outline-none focus:border-accent/60 focus:ring-4 focus:ring-accent/10 aria-invalid:border-bad/50"
        />
      </div>
      <Panel title="How it adds up">
        <div className="trickle flex flex-wrap items-center justify-center gap-2">
          {parts(value).map((p, i) => (
            <span key={i} className="flex items-center gap-2">
              {i > 0 && <span className="text-muted">+</span>}
              <span className="rounded-xl border border-line bg-surface-2/60 px-3 py-1.5 text-center">
                <span className="block text-xl font-semibold">{p.text}</span>
                <span className="block text-xs text-muted tabular-nums">{p.value}</span>
              </span>
            </span>
          ))}
        </div>
      </Panel>
      <Panel title="The letters">
        <dl className="trickle grid grid-cols-7 gap-1 text-center">
          {([['I', 1], ['V', 5], ['X', 10], ['L', 50], ['C', 100], ['D', 500], ['M', 1000]] as const).map(([s, v]) => (
            <div key={s} className={cx('rounded-xl py-2', text.includes(s) && 'bg-accent-soft text-accent')}>
              <dt className="text-lg font-semibold">{s}</dt>
              <dd className="text-xs tabular-nums opacity-80">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-center text-sm text-muted">A smaller letter before a bigger one is taken away: IV is 5 − 1 = 4.</p>
      </Panel>
    </AnswerLayout>
  );
}
