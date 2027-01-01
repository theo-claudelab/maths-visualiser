import { useAsk } from '@/core/ask';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { Panel, cx } from '@/core/ui/primitives';
import { ELEMENTS, KINDS, elementQuestion } from '../logic/elements';
import type { Element, ElementQuery, Kind } from '../logic/elements';

const STATE = { g: 'Gas', l: 'Liquid', s: 'Solid', '?': 'Not known' };
/** Metals, in-between and non-metals share a family of colour; the name always says which exactly. */
const TINT: Record<Kind, string> = { a: 'var(--s4)', e: 'var(--s3)', t: 'var(--s1)', p: 'var(--s5)', m: 'var(--s2)', n: 'var(--s6)', h: 'var(--s6)', g: 'var(--s2)', l: 'var(--s1)', c: 'var(--s4)' };
const tint = (k: Kind, by: number) => `color-mix(in oklab, ${TINT[k]} ${by}%, var(--surface))`;

export function ElementsScene({ problem: { element: e } }: { problem: ElementQuery }) {
  const ask = useAsk();
  return (
    <div className="cascade space-y-5">
      {e ? <Details e={e} /> : <p className="text-center text-sm text-muted">Choose an element.</p>}
      <Panel>
        <div className="scroll-area-x -mx-2 overflow-x-auto px-2 pb-2">
          <div role="group" aria-label="Periodic table" className="mx-auto grid min-w-[46rem] grid-cols-18 gap-1">
            {ELEMENTS.map((x) => (
              <button
                key={x.number}
                type="button"
                aria-label={`${x.name}, ${x.number}`}
                aria-pressed={x === e}
                title={`${x.name} · ${KINDS[x.kind]}`}
                onClick={() => ask(elementQuestion(x))}
                style={{ gridColumn: x.group ?? x.number - (x.period === 6 ? 57 : 89) + 3, gridRow: x.group ? x.period : x.period + 3, background: tint(x.kind, x === e ? 70 : 22), animationDelay: `${((x.group ?? x.number - (x.period === 6 ? 57 : 89) + 3) + (x.group ? x.period : x.period + 3)) * 22}ms` }}
                className={cx('pop aspect-square min-w-0 rounded-md p-0.5 text-center leading-none', x === e && 'ring-2 ring-fg')}
              >
                <span className="block text-[9px] tabular-nums opacity-70">{x.number}</span>
                <span className="block text-sm font-semibold sm:text-base">{x.symbol}</span>
              </button>
            ))}
            {/* Where the two rows underneath belong, and a gap above them */}
            {([[6, '57–71'], [7, '89–103']] as const).map(([row, text]) => (
              <span key={row} style={{ gridColumn: 3, gridRow: row }} className="flex aspect-square items-center justify-center text-[9px] text-muted">{text}</span>
            ))}
            <span aria-hidden style={{ gridRow: 8, gridColumn: 1 }} className="h-2" />
          </div>
        </div>
        <ul className="trickle mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-muted">
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <li key={k} className={cx('flex items-center gap-1.5', e?.kind === k && 'font-semibold text-fg')}>
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: tint(k, 60) }} /> {KINDS[k]}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Details({ e }: { e: Element }) {
  const [protons, mass] = [e.number, Math.round(Number(e.mass.replace(/[[\]]/g, '')))];
  return (
    <AnswerLayout
      side={
        <Panel title="Electrons in shells">
          <Shells e={e} />
          <p className="mt-2 text-center text-lg font-semibold tabular-nums">{e.shells.join(', ')}</p>
        </Panel>
      }
    >
      <Headline label={`Element ${e.number}`} value={e.symbol} note={<span className="text-xl font-semibold text-fg">{e.name}</span>} />
      <Facts
        items={[
          { label: 'Atomic number', value: e.number },
          { label: e.mass[0] === '[' ? 'Mass number (longest-lived)' : 'Relative atomic mass', value: e.mass.replace(/[[\]]/g, '') },
          { label: 'Kind', value: KINDS[e.kind] },
          { label: 'At room temperature', value: STATE[e.state] },
          { label: 'Group', value: e.group ? GROUP(e.group) : 'None' },
          { label: 'Period', value: e.period },
          { label: 'Protons', value: protons },
          { label: 'Neutrons (usually about)', value: e.symbol === 'H' ? 0 : mass - protons },
          { label: 'Electrons', value: protons },
        ]}
      />
    </AnswerLayout>
  );
}
/** School tables number the main groups 1 to 7 and 0; the full numbering goes up to 18. */
const GROUP = (g: number) => (g > 12 ? `${g} (or ${g === 18 ? 0 : g - 10})` : g);

function Shells({ e }: { e: Element }) {
  const n = e.shells.length;
  return (
    <svg viewBox="-104 -104 208 208" className="mx-auto block w-full max-w-64" role="img" aria-label={`${e.name} has ${e.shells.join(', ')} electrons in its shells`}>
      {e.shells.map((count, i) => {
        const r = 26 + ((i + 1) * 72) / Math.max(n, 3);
        const dot = Math.min(4, (Math.PI * r) / count / 1.35);
        return (
          <g key={`${e.symbol}${i}`} className="lab-orbit" style={{ animationDuration: `${16 + i * 10}s`, animationDirection: i % 2 ? 'reverse' : undefined }}>
            <circle r={r} fill="none" stroke="var(--line)" />
            {Array.from({ length: count }, (_, k) => {
              const a = (k / count) * 2 * Math.PI - Math.PI / 2;
              return <circle key={k} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={dot} fill="var(--accent)" />;
            })}
          </g>
        );
      })}
      <circle r={22} fill="var(--accent-soft)" stroke="var(--accent)" />
      <text textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={600} fill="var(--fg)">{e.symbol}</text>
    </svg>
  );
}
