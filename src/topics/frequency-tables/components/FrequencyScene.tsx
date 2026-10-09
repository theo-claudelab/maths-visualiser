import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import type { Line } from '@/core/steps/types';
import { CheckBar } from '@/core/ui/CheckBar';
import { PlusIcon, XIcon } from '@/core/ui/icons';
import { Panel, Segmented, cx } from '@/core/ui/primitives';
import { Tex } from '@/core/ui/Tex';
import { Chart } from '@/core/viz/Chart';
import { EXAMPLE_GROUPED, EXAMPLE_UNGROUPED, FrequencyError, showNumber, solveFrequency } from '../logic/table';
import type { Column, FreqData, FreqSolution, GroupedSolution, StepView, UngroupedSolution } from '../logic/table';

export function FrequencyScene({ problem }: { problem: FreqData }) {
  const [data, setData] = useState<FreqData>(problem);
  const result = useMemo(() => {
    try {
      return { ok: true as const, sol: solveFrequency(data) };
    } catch (e) {
      if (e instanceof FrequencyError) return { ok: false as const, error: e.message };
      throw e;
    }
  }, [data]);
  const sig = JSON.stringify(data);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Table type"
          value={data.kind}
          onChange={(k) => setData(k === 'grouped' ? EXAMPLE_GROUPED : EXAMPLE_UNGROUPED)}
          options={[
            { value: 'ungrouped', label: 'Values' },
            { value: 'grouped', label: 'Grouped classes' },
          ]}
        />
        <p className="text-sm text-muted">Edit any number: the working and charts update straight away.</p>
      </div>
      {result.ok ? (
        <Solved key={sig} data={data} setData={setData} sol={result.sol} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <Panel>
            <EditableTable data={data} setData={setData} sol={null} view={null} />
          </Panel>
          <p className="text-sm text-bad">{result.error}</p>
        </div>
      )}
    </div>
  );
}

function Solved({ data, setData, sol }: { data: FreqData; setData: (d: FreqData) => void; sol: FreqSolution }) {
  const stepper = useStepper(sol.steps);
  const [q, setQ] = useState(0);
  const view: StepView = stepper.index < 0 ? { columns: [], rows: [] } : sol.views[stepper.index];
  const start: Line = [{ id: 'q', tex: `\\text{${sol.kind === 'grouped' ? 'Grouped frequency table' : 'Frequency table'}: } n = ${sol.n}` }];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <Panel>
          <EditableTable data={data} setData={setData} sol={sol} view={view} />
        </Panel>
        <div className="space-y-4">
          <Stage stepper={stepper} start={start} />
          <div className="flex flex-wrap gap-1.5">
            {sol.answers.map((a, i) => (
              <button key={a.label} type="button" onClick={() => setQ(i)} className={cx('rounded-full border px-3 py-1 text-[13px] transition', i === q ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:text-fg')}>
                {a.label}
              </button>
            ))}
          </div>
          <CheckBar key={q} placeholder={`Got the ${sol.answers[q].label.toLowerCase()}? Type it`} check={sol.answers[q].check} />
        </div>
      </div>
      <Charts sol={sol} />
    </div>
  );
}

// ─── The table ──────────────────────────────────────────────────────────────

const COL_HEAD: Record<Column, string> = { fx: 'fx', cf: '\\text{Cumulative}', mid: '\\text{Midpoint}', fmid: 'f \\times \\text{mid}', fd: '\\text{Freq. density}', totals: '' };

function EditableTable({ data, setData, sol, view }: { data: FreqData; setData: (d: FreqData) => void; sol: FreqSolution | null; view: StepView | null }) {
  const cols = (view?.columns ?? []).filter((c) => c !== 'totals') as Column[];
  const showTotals = view?.columns.includes('totals');
  const hiRow = new Set(view?.rows ?? []);
  const update = (i: number, key: string, value: string) =>
    setData({ ...data, rows: data.rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)) } as FreqData);
  const remove = (i: number) => setData({ ...data, rows: data.rows.filter((_, j) => j !== i) } as FreqData);
  const addRow = () =>
    setData(
      data.kind === 'grouped'
        ? { kind: 'grouped', rows: [...data.rows, { lo: data.rows.at(-1)?.hi ?? '0', hi: '', f: '' }] }
        : { kind: 'ungrouped', rows: [...data.rows, { x: '', f: '' }] },
    );
  const cell = 'h-10 w-full min-w-0 rounded-lg border border-transparent bg-surface-2 text-center font-medium tabular-nums outline-none transition focus:border-accent focus:bg-surface';
  const colVal = (i: number, c: Column): string => {
    if (!sol) return '';
    const r = sol.rows[i] as Record<string, unknown>;
    const v = r[c];
    return typeof v === 'number' ? String(v) : v ? showNumber(v as never) : '';
  };
  const hl = (c: string) => view?.col === c;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-x-1 border-spacing-y-1 text-sm">
        <thead>
          <tr className="text-xs text-muted">
            {data.kind === 'grouped' ? (
              <th className={cx('px-1 pb-1 font-medium', hl('x') && 'text-accent')}>Class</th>
            ) : (
              <th className={cx('px-1 pb-1 font-medium', hl('x') && 'text-accent')}>
                Value <Tex math="x" />
              </th>
            )}
            <th className={cx('px-1 pb-1 font-medium', hl('f') && 'text-accent')}>
              Frequency <Tex math="f" />
            </th>
            <AnimatePresence initial={false}>
              {cols.map((c) => (
                <motion.th key={c} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cx('px-1 pb-1 font-medium whitespace-nowrap', hl(c) && 'text-accent')}>
                  <Tex math={COL_HEAD[c]} />
                </motion.th>
              ))}
            </AnimatePresence>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i} className={cx('transition-colors', hiRow.has(i) && '[&>td]:bg-accent-soft')}>
              {data.kind === 'grouped' ? (
                <td className="rounded-l-xl">
                  <div className="flex items-center gap-1">
                    <input value={(r as { lo: string }).lo} onChange={(e) => update(i, 'lo', e.target.value)} className={cx(cell, 'w-14')} aria-label="Lower bound" />
                    <span className="text-xs whitespace-nowrap text-muted">
                      <Tex math="< x \le" />
                    </span>
                    <input value={(r as { hi: string }).hi} onChange={(e) => update(i, 'hi', e.target.value)} className={cx(cell, 'w-14')} aria-label="Upper bound" />
                  </div>
                </td>
              ) : (
                <td className="rounded-l-xl">
                  <input value={(r as { x: string }).x} onChange={(e) => update(i, 'x', e.target.value)} className={cell} aria-label="Value" />
                </td>
              )}
              <td>
                <input value={r.f} onChange={(e) => update(i, 'f', e.target.value)} className={cx(cell, hl('f') && hiRow.has(i) && 'ring-2 ring-accent/40')} aria-label="Frequency" inputMode="numeric" />
              </td>
              <AnimatePresence initial={false}>
                {cols.map((c) => (
                  <motion.td
                    key={c}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: hl(c) ? i * 0.07 : 0 }}
                    className={cx('px-2 text-center font-semibold tabular-nums', hl(c) ? 'text-accent' : 'text-fg')}
                  >
                    {colVal(i, c)}
                  </motion.td>
                ))}
              </AnimatePresence>
              <td className="rounded-r-xl">
                <button type="button" onClick={() => remove(i)} disabled={data.rows.length <= 2} aria-label="Remove row" className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-fg disabled:opacity-20">
                  <XIcon size={14} />
                </button>
              </td>
            </tr>
          ))}
          {showTotals && sol && (
            <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cx('font-semibold', hl('totals') && 'text-accent')}>
              <td className="border-t border-line pt-2 text-center text-xs text-muted uppercase">Total</td>
              <td className="border-t border-line pt-2 text-center tabular-nums">{sol.n}</td>
              {cols.map((c) => (
                <td key={c} className="border-t border-line pt-2 text-center tabular-nums">
                  {c === 'fx' ? showNumber((sol as UngroupedSolution).sumFx) : c === 'fmid' ? showNumber((sol as GroupedSolution).sumFmid) : ''}
                </td>
              ))}
              <td />
            </motion.tr>
          )}
        </tbody>
      </table>
      <button type="button" onClick={addRow} className="mt-2 flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm text-muted transition hover:bg-surface-2 hover:text-fg">
        <PlusIcon size={15} /> Add a row
      </button>
    </div>
  );
}

// ─── Charts ─────────────────────────────────────────────────────────────────

type ChartKind = 'bar' | 'histogram' | 'polygon' | 'cumulative';

function Charts({ sol }: { sol: FreqSolution }) {
  const options: { value: ChartKind; label: string }[] =
    sol.kind === 'grouped'
      ? [
          { value: 'histogram', label: 'Histogram' },
          { value: 'polygon', label: 'Frequency polygon' },
          { value: 'cumulative', label: 'Cumulative frequency' },
        ]
      : [
          { value: 'bar', label: 'Bar chart' },
          { value: 'cumulative', label: 'Cumulative frequency' },
        ];
  const [kind, setKind] = useState<ChartKind>(options[0].value);
  const active = options.some((o) => o.value === kind) ? kind : options[0].value;
  return (
    <Panel title="Charts" actions={<Segmented size="sm" label="Chart" value={active} onChange={setKind} options={options} />}>
      <AnimatePresence mode="wait">
        <motion.div key={active} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto max-w-3xl">
          {sol.kind === 'ungrouped' ? (active === 'bar' ? <BarChart sol={sol} /> : <CumulativeUngrouped sol={sol} />) : active === 'histogram' ? <Histogram sol={sol} /> : active === 'polygon' ? <Polygon sol={sol} /> : <CumulativeGrouped sol={sol} />}
        </motion.div>
      </AnimatePresence>
    </Panel>
  );
}

const grow = (i: number) => ({ initial: { scaleY: 0 }, animate: { scaleY: 1 }, transition: { duration: 0.6, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] as const } });

function BarChart({ sol }: { sol: UngroupedSolution }) {
  const n = sol.rows.length;
  const maxF = Math.max(...sol.rows.map((r) => r.f));
  return (
    <Chart xMin={-0.5} xMax={n - 0.5} yMax={maxF} xLabel="Value" yLabel="Frequency" xTicks={sol.rows.map((r, i) => ({ at: i, label: showNumber(r.x) }))} ariaLabel="Bar chart">
      {(s) =>
        sol.rows.map((r, i) => (
          <motion.rect key={i} x={s.sx(i - 0.32)} width={s.sx(0.32) - s.sx(-0.32)} y={s.sy(r.f)} height={s.y0 - s.sy(r.f)} rx={4} fill={sol.modes.some((m) => m.eq(r.x)) ? 'var(--accent)' : 'var(--s2)'} style={{ transformOrigin: `0 ${s.y0}px`, transformBox: 'view-box' }} {...grow(i)} />
        ))
      }
    </Chart>
  );
}

function Histogram({ sol }: { sol: GroupedSolution }) {
  const lo = sol.rows[0].lo.toNumber();
  const hi = sol.rows.at(-1)!.hi.toNumber();
  const useFd = !sol.equalWidths;
  const h = (r: GroupedSolution['rows'][number]) => (useFd ? r.fd.toNumber() : r.f);
  return (
    <>
      <Chart xMin={lo} xMax={hi} yMax={Math.max(...sol.rows.map(h))} xLabel="x" yLabel={useFd ? 'Frequency density' : 'Frequency'} xTicks={[...sol.rows.map((r) => ({ at: r.lo.toNumber(), label: showNumber(r.lo) })), { at: hi, label: showNumber(sol.rows.at(-1)!.hi) }]} ariaLabel="Histogram">
        {(s) =>
          sol.rows.map((r, i) => (
            <motion.rect key={i} x={s.sx(r.lo.toNumber())} width={s.sx(r.hi.toNumber()) - s.sx(r.lo.toNumber())} y={s.sy(h(r))} height={s.y0 - s.sy(h(r))} fill="var(--accent)" fillOpacity={0.75} stroke="var(--surface)" strokeWidth={1.5} style={{ transformOrigin: `0 ${s.y0}px`, transformBox: 'view-box' }} {...grow(i)} />
          ))
        }
      </Chart>
      <p className="mt-1 text-center text-xs text-muted">{useFd ? 'The classes are different widths, so bar height is frequency density and bar area is frequency.' : 'Equal class widths, so the bar height can be the frequency.'}</p>
    </>
  );
}

function Polygon({ sol }: { sol: GroupedSolution }) {
  const lo = sol.rows[0].lo.toNumber();
  const hi = sol.rows.at(-1)!.hi.toNumber();
  return (
    <Chart xMin={lo} xMax={hi} yMax={Math.max(...sol.rows.map((r) => r.f))} xLabel="x" yLabel="Frequency" ariaLabel="Frequency polygon">
      {(s) => {
        const pts = sol.rows.map((r) => [s.sx(r.mid.toNumber()), s.sy(r.f)]);
        return (
          <g>
            <motion.path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
            {pts.map((p, i) => (
              <motion.circle key={i} cx={p[0]} cy={p[1]} r={5} fill="var(--accent)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15 * i }} />
            ))}
          </g>
        );
      }}
    </Chart>
  );
}

function CumulativeGrouped({ sol }: { sol: GroupedSolution }) {
  const lo = sol.rows[0].lo.toNumber();
  const hi = sol.rows.at(-1)!.hi.toNumber();
  return (
    <Chart xMin={lo} xMax={hi} yMax={sol.n} xLabel="x (upper class bound)" yLabel="Cumulative frequency" ariaLabel="Cumulative frequency graph">
      {(s) => {
        const pts = [[s.sx(lo), s.sy(0)], ...sol.rows.map((r) => [s.sx(r.hi.toNumber()), s.sy(r.cf)])];
        // Read the median off the graph at n/2
        const half = sol.n / 2;
        const k = sol.rows.findIndex((r) => r.cf >= half);
        const prevCf = k > 0 ? sol.rows[k - 1].cf : 0;
        const r = sol.rows[k];
        const xMed = r.lo.toNumber() + ((half - prevCf) / Math.max(1, r.f)) * r.width.toNumber();
        return (
          <g>
            <motion.path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
            {pts.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={4.5} fill="var(--accent)" />
            ))}
            <motion.path d={`M${s.sx(lo)} ${s.sy(half)} L${s.sx(xMed)} ${s.sy(half)} L${s.sx(xMed)} ${s.y0}`} fill="none" stroke="var(--good)" strokeWidth={2} strokeDasharray="6 5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} />
            <motion.text x={s.sx(xMed) + 6} y={s.y0 - 8} fontSize={13} fill="var(--good)" fontWeight={600} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
              median ≈ {+xMed.toFixed(1)}
            </motion.text>
          </g>
        );
      }}
    </Chart>
  );
}

function CumulativeUngrouped({ sol }: { sol: UngroupedSolution }) {
  const n = sol.rows.length;
  return (
    <Chart xMin={-0.5} xMax={n - 0.5} yMax={sol.n} xLabel="Value" yLabel="Cumulative frequency" xTicks={sol.rows.map((r, i) => ({ at: i, label: showNumber(r.x) }))} ariaLabel="Cumulative frequency">
      {(s) => {
        const pts = sol.rows.map((r, i) => [s.sx(i), s.sy(r.cf)]);
        return (
          <g>
            <motion.path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
            {pts.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={4.5} fill="var(--accent)" />
            ))}
          </g>
        );
      }}
    </Chart>
  );
}
