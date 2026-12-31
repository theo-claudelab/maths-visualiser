import { AnswerLayout, Copyable, Facts, Headline } from '@/core/ui/Answer';
import { Tex } from '@/core/ui/Tex';
import { Panel } from '@/core/ui/primitives';
import { asFraction } from '../logic/calculate';
import type { Calculation } from '../logic/calculate';

export function CalculatorScene({ problem }: { problem: Calculation }) {
  const { value, tex, partial } = problem;
  const text = format(value);
  const fraction = asFraction(value);
  const [m, e] = value.toExponential().split('e');
  const items = [
    ...(fraction ? [{ label: 'As a fraction', value: <Tex math={`${value < 0 ? '-' : ''}\\frac{${Math.abs(fraction[0])}}{${fraction[1]}}`} /> }] : []),
    ...(!Number.isInteger(value) && Math.abs(value) >= 0.01 ? [{ label: 'To 2 decimal places', value: value.toFixed(2) }] : []),
    ...(value && (Math.abs(value) >= 1000 || Math.abs(value) < 0.01) ? [{ label: 'Standard form', value: <Tex math={`${Number(Number(m).toPrecision(6))} \\times 10^{${Number(e)}}`} /> }] : []),
    ...(value > 1 && Number.isInteger(value) && value < 1e9 ? [{ label: 'Square root', value: format(Number(Math.sqrt(value).toPrecision(8))) }] : []),
  ];
  return (
    <AnswerLayout>
      <Headline label={partial ? 'So far' : undefined} value={<Copyable text={String(value)}>{text}</Copyable>} />
      <Panel>
        <Tex display math={`${tex} = ${/×/.test(text) ? `${Number(m)} \\times 10^{${Number(e)}}` : text.replace(/,/g, '{,}')}`} />
      </Panel>
      {items.length > 0 && <Facts items={items} />}
    </AnswerLayout>
  );
}

function format(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e15 || (a > 0 && a < 1e-7)) {
    const [m, e] = v.toExponential().split('e');
    return `${Number(Number(m).toPrecision(8))} × 10${[...String(Number(e))].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻').join('')}`;
  }
  return v.toLocaleString('en-GB', { maximumSignificantDigits: Math.max(10, Math.ceil(Math.log10(a + 1))) });
}
