import { useAsk } from '@/core/ask';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { NumberField, Select, Slider } from '@/core/ui/fields';
import { useStoredState } from '@/core/ui/hooks';
import { XIcon } from '@/core/ui/icons';
import { Button, Chip, Panel, cx } from '@/core/ui/primitives';
import { LETTERS, finalQuestion, gpaOf, letterOf, needed } from '../logic/grades';
import type { GradesQuery } from '../logic/grades';

const one = (n: number) => String(Math.round(n * 10) / 10);
export function GradesScene({ problem: q }: { problem: GradesQuery }) {
  const ask = useAsk();
  const others = (
    <div className="flex flex-wrap justify-center gap-2">
      {q.kind !== 'final' && <Chip onClick={() => ask('what do I need on my final')}>What do I need on my final?</Chip>}
      {q.kind !== 'gpa' && <Chip onClick={() => ask('GPA calculator')}>GPA</Chip>}
      <Chip onClick={() => ask('practice')}>Practice instead</Chip>
    </div>
  );
  if (q.kind === 'gpa') return <AnswerLayout><Gpa />{others}</AnswerLayout>;
  if (q.kind === 'score') {
    const p = (q.got / q.of) * 100;
    const [letter, , points] = letterOf(p);
    return <AnswerLayout><Headline label={q.of === 100 ? `${q.got}%` : `${q.got} out of ${q.of}`} value={letter} note="On the usual American scale. Your teacher may use another." /><Facts items={[{ label: 'Percent', value: `${one(p)}%` }, { label: 'GPA points', value: points.toFixed(1) }, { label: 'To the next letter', value: LETTERS[LETTERS.findIndex(([l]) => l === letter) - 1] ? `${one(Math.max(0, LETTERS[LETTERS.findIndex(([l]) => l === letter) - 1][1] - p))}% more` : 'You’re at the top' }]} />{others}</AnswerLayout>;
  }
  const need = needed(q.now, q.weight, q.want);
  const set = (x: Partial<typeof q>) => ask(finalQuestion({ ...q, ...x }));
  const note = need <= 0 ? 'You could sleep through it. (Don’t.)' : need > 100 ? `Not possible without extra credit: 100% gets you to ${one(q.now * (1 - q.weight / 100) + q.weight)}%.` : need > 90 ? 'It’s a big ask, but it can be done.' : need > 75 ? 'Very doable. Get some practice in.' : 'You’ve got this.';
  return (
    <AnswerLayout>
      <Headline label="You need, on the final" value={need <= 0 ? 'Nothing at all' : <span className={cx(need > 100 && 'text-warn')}>{one(need)}%</span>} note={<span className="text-base">{note}</span>} />
      <Panel>
        <div className="space-y-6">
          <Slider label="Your grade now" value={q.now} min={0} max={100} onChange={(now) => set({ now })} show={`${q.now}%`} />
          <Slider label="What the final is worth" value={q.weight} min={1} max={100} onChange={(weight) => set({ weight })} show={`${q.weight}%`} />
          <Slider label="The grade you want" value={q.want} min={0} max={100} onChange={(want) => set({ want })} show={`${q.want}%`} />
        </div>
      </Panel>
      <Panel title="If you get…">
        <ul className="trickle grid grid-cols-5 gap-2 text-center tabular-nums">{[100, 90, 80, 70, 60].map((f) => { const end = q.now * (1 - q.weight / 100) + (f * q.weight) / 100; return <li key={f} className={cx('rounded-xl border px-1 py-2', end >= q.want ? 'border-good/50 bg-good/10' : 'border-line')}><p className="text-xs text-muted">{f}%</p><p className="font-semibold">{one(end)}%</p><p className="text-sm text-accent">{letterOf(end)[0]}</p></li>; })}</ul>
      </Panel>
      {others}
    </AnswerLayout>
  );
}

type Row = { name: string; grade: string; credits: number; level: number };
const LEVELS = [['Regular', 0], ['Honors', 0.5], ['AP or IB', 1]] as const;
function Gpa() {
  const [rows, setRows] = useStoredState<Row[]>('gpa', [{ name: 'Math', grade: 'A', credits: 3, level: 0 }, { name: 'English', grade: 'B+', credits: 3, level: 0 }, { name: 'Science', grade: 'A-', credits: 4, level: 0 }]);
  const set = (i: number, x: Partial<Row>) => setRows((r) => r.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const plain = gpaOf(rows);
  const weighted = gpaOf(rows, rows.map((r) => (r.grade === 'F' ? 0 : r.level)));
  return (
    <>
      <Headline label="Your GPA" value={plain.toFixed(2)} note={Math.abs(weighted - plain) > 0.001 ? <span className="text-base">Weighted: <b className="text-fg">{weighted.toFixed(2)}</b></span> : 'out of 4.0'} />
      <Panel>
        <ul className="trickle space-y-4">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_2.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_8rem_6rem_2.5rem]">
              <input aria-label="Class" value={r.name} maxLength={40} onChange={(e) => set(i, { name: e.target.value })} className="h-11 min-w-0 rounded-xl border border-line bg-surface-2/60 px-3 outline-none focus:border-accent/60" />
              <button type="button" aria-label={`Remove ${r.name || 'class'}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="flex h-11 items-center justify-center rounded-xl text-muted hover:text-fg sm:order-last"><XIcon size={16} /></button>
              <div className="col-span-2 grid grid-cols-[1fr_1.45fr_1fr] gap-2 sm:contents">
                <Select label={`Grade for ${r.name}`} value={r.grade} onChange={(grade) => set(i, { grade })}>{LETTERS.map(([l]) => <option key={l}>{l}</option>)}</Select>
                <Select label={`Level of ${r.name}`} value={String(r.level)} onChange={(v) => set(i, { level: Number(v) })}>{LEVELS.map(([l, v]) => <option key={l} value={v}>{l}</option>)}</Select>
                <NumberField label={`Credits for ${r.name}`} value={r.credits} min={0} max={30} suffix="cr" onChange={(credits) => set(i, { credits })} />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4"><Button onClick={() => setRows([...rows, { name: '', grade: 'A', credits: 3, level: 0 }])}>Add a class</Button></div>
      </Panel>
    </>
  );
}
