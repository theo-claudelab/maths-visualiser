import { LOCALE } from '@/core/region';
import { useEffect, useRef } from 'react';
import { useAsk } from '@/core/ask';
import { AnswerLayout, Copyable, Facts } from '@/core/ui/Answer';
import { Rolling } from '@/core/ui/Rolling';
import { useStoredState } from '@/core/ui/hooks';
import { Tex } from '@/core/ui/Tex';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { plain } from '@/core/ui/fields';
import { asFraction, calculate, calculatorQuestion } from '../logic/calculate';
import type { Desk } from '../logic/calculate';

/** Shown key → what it types, when that's different. */
const KEYS: [label: string, types: string, tone?: 'number' | 'op' | 'go'][] = [
  ['sin', 'sin('], ['(', '('], [')', ')'], ['%', '%'], ['AC', ''], ['⌫', ''],
  ['cos', 'cos('], ['x²', '²'], ['7', '7', 'number'], ['8', '8', 'number'], ['9', '9', 'number'], ['÷', ' ÷ ', 'op'],
  ['tan', 'tan('], ['xʸ', '^'], ['4', '4', 'number'], ['5', '5', 'number'], ['6', '6', 'number'], ['×', ' × ', 'op'],
  ['ln', 'ln('], ['√', '√('], ['1', '1', 'number'], ['2', '2', 'number'], ['3', '3', 'number'], ['−', ' - ', 'op'],
  ['log', 'log('], ['π', 'π'], ['x!', '!'], ['0', '0', 'number'], ['.', '.', 'number'], ['+', ' + ', 'op'],
];
const safe = (q: string) => {
  try {
    const c = calculate(q);
    return !!c && !c.partial;
  } catch {
    return false;
  }
};

export function CalculatorScene({ problem: { text, sum, error } }: { problem: Desk }) {
  const ask = useAsk();
  const [tape, setTape] = useStoredState<{ sum: string; answer: string }[]>('tape', []);
  // After =, a digit starts a new sum but + carries on from the answer, like a pocket calculator
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (done.current !== text) done.current = null;
  }, [text]);
  const put = (t: string) => ask(calculatorQuestion(t.trim(), safe));
  const press = ([label, types, tone]: (typeof KEYS)[number]) => {
    const fresh = done.current !== null;
    done.current = null;
    if (label === 'AC') return put('');
    if (label === '⌫') return put(text.replace(/(?:sin|cos|tan|ln|log|√)\($|\s*.\s*$/, ''));
    put(fresh && (tone === 'number' || /\($|π/.test(types)) ? types : /^ /.test(types) ? text.trimEnd() + types : text + (/[+\-×÷*/]$/.test(text) ? ' ' : '') + types);
  };
  const equals = () => {
    if (!sum || sum.partial) return;
    const answer = plain(sum.value);
    if (answer !== text) setTape((t) => [{ sum: text, answer }, ...t.filter((x) => x.sum !== text)].slice(0, 20));
    done.current = answer;
    put(answer);
  };
  const value = sum?.value ?? null;
  return (
    <AnswerLayout
      side={
        <>
          {value !== null && <Forms value={value} />}
          <Panel title="Recent sums" actions={tape.length > 0 && <Button size="sm" variant="ghost" onClick={() => setTape([])}>Clear</Button>}>
            {tape.length ? (
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {tape.map((t) => (
                  <li key={t.sum} className="pop">
                    <button type="button" onClick={() => put(t.sum)} className="flex w-full items-baseline justify-between gap-3 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-surface-2">
                      <span className="truncate text-muted">{t.sum}</span>
                      <span className="font-semibold tabular-nums">{t.answer}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Sums you finish with = are kept here.</p>
            )}
          </Panel>
        </>
      }
    >
      <Panel>
        <div className="mb-4 flex min-h-28 flex-col items-end justify-end rounded-2xl bg-surface-2/60 px-5 py-4" role="status">
          <p className="max-w-full overflow-x-auto text-muted">{sum && !/^-?[\d.,]+$/.test(text) ? <Tex math={sum.tex} /> : text || ' '}</p>
          <p className={cx('mt-1 max-w-full text-right font-semibold tracking-tight break-words tabular-nums', error ? 'text-lg text-warn' : 'text-4xl sm:text-5xl', sum?.partial && 'opacity-60')}>{error ?? (value !== null ? <Copyable text={String(value)}><Rolling>{format(value)}</Rolling></Copyable> : text ? '…' : '0')}</p>
        </div>
        <div className="trickle grid grid-cols-6 gap-1.5 sm:gap-2">
          {KEYS.map((k) => (
            <button
              key={k[0]}
              type="button"
              aria-label={{ '⌫': 'Delete', AC: 'Clear', 'x²': 'squared', 'xʸ': 'to the power of', 'x!': 'factorial', '√': 'square root' }[k[0]] ?? k[0]}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => press(k)}
              className={cx('h-12 rounded-xl text-base font-medium sm:h-13', k[2] === 'number' ? 'bg-surface-2 text-lg' : k[2] === 'op' ? 'bg-accent-soft text-xl text-accent' : 'border border-line text-muted')}
            >
              {k[0]}
            </button>
          ))}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={equals} className="col-span-6 h-12 rounded-xl bg-accent text-xl font-semibold text-accent-fg">
            =
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-muted">Angles are in degrees</p>
      </Panel>
    </AnswerLayout>
  );
}

/** The answer written other ways. */
function Forms({ value }: { value: number }) {
  const fraction = asFraction(value);
  const [m, e] = value.toExponential().split('e');
  const items = [
    ...(fraction ? [{ label: 'As a fraction', value: <Tex math={`${value < 0 ? '-' : ''}\\frac{${Math.abs(fraction[0])}}{${fraction[1]}}`} /> }] : []),
    ...(!Number.isInteger(value) && Math.abs(value) >= 0.01 ? [{ label: 'To 2 decimal places', value: value.toFixed(2) }] : []),
    ...(value && (Math.abs(value) >= 1000 || Math.abs(value) < 0.01) ? [{ label: 'Scientific notation', value: <Tex math={`${Number(Number(m).toPrecision(6))} \\times 10^{${Number(e)}}`} /> }] : []),
    ...(value > 1 && Number.isInteger(value) && value < 1e9 ? [{ label: 'Square root', value: format(Number(Math.sqrt(value).toPrecision(8))) }] : []),
  ];
  return items.length ? <Facts items={items} /> : null;
}

function format(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e15 || (a > 0 && a < 1e-7)) {
    const [m, e] = v.toExponential().split('e');
    return `${Number(Number(m).toPrecision(8))} × 10${[...String(Number(e))].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join('')}`;
  }
  return v.toLocaleString(LOCALE, { maximumSignificantDigits: Math.max(10, Math.ceil(Math.log10(a + 1))) });
}
