import { useMemo, useState } from 'react';
import { Fraction } from '@/core/math/fraction';
import { Stage } from '@/core/steps/Stage';
import { useStepper } from '@/core/steps/useStepper';
import type { Line } from '@/core/steps/types';
import { CheckBar } from '@/core/ui/CheckBar';
import { ChevronLeftIcon, ChevronRightIcon, DiceIcon, XIcon } from '@/core/ui/icons';
import { Panel, Segmented, cx } from '@/core/ui/primitives';
import { NumberLine } from '@/core/viz/NumberLine';
import { checkInequalityAnswer } from '../logic/check';
import { randomNumberLine } from '../logic/generate';
import { numberLineSteps, readNumberLine } from '../logic/numberLine';
import type { Direction } from '../logic/numberLine';

interface Drawn {
  value: number;
  filled: boolean;
}

/** Draw a number line by clicking, then work out which inequality it shows. */
export function NumberLineScene() {
  const [markers, setMarkers] = useState<Drawn[]>([{ value: -2, filled: true }, { value: 3, filled: false }]);
  const [direction, setDirection] = useState<Direction>('right');
  const [offset, setOffset] = useState(0);
  const [min, max] = [-8 + offset, 8 + offset];

  const pick = (value: number) =>
    setMarkers((ms) => {
      const i = ms.findIndex((m) => m.value === value);
      if (i >= 0) return ms.map((m, j) => (j === i ? { ...m, filled: !m.filled } : m));
      if (ms.length < 2) return [...ms, { value, filled: false }];
      const far = Math.abs(ms[0].value - value) < Math.abs(ms[1].value - value) ? 1 : 0;
      return [ms[far], { value, filled: false }];
    });

  const exact = useMemo(() => markers.map((m) => ({ value: Fraction.of(m.value), filled: m.filled })), [markers]);
  const set = readNumberLine(exact, direction);
  const sorted = [...markers].sort((a, b) => a.value - b.value);
  const segments =
    markers.length === 1
      ? [direction === 'left' ? { from: null, to: markers[0].value } : { from: markers[0].value, to: null }]
      : markers.length === 2
        ? [{ from: sorted[0].value, to: sorted[1].value }]
        : [];
  const key = markers.map((m) => `${m.value}${m.filled ? 'f' : 'o'}`).join() + direction;

  return (
    <div className="space-y-6">
      <Panel
        title="Draw it: click to place circles, click a circle to fill it"
        actions={
          <>
            <button
              type="button"
              aria-label="Random"
              onClick={() => {
                const r = randomNumberLine();
                setMarkers(r.markers);
                setDirection(r.direction);
                setOffset(0);
              }}
              className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted hover:bg-surface-2 hover:text-fg"
            >
              <DiceIcon size={14} /> Random
            </button>
            <button type="button" onClick={() => setMarkers([])} className="h-8 rounded-lg px-2 text-xs text-muted hover:bg-surface-2 hover:text-fg">
              Clear
            </button>
          </>
        }
      >
        <div className="mx-auto flex max-w-3xl items-center gap-1">
          <button type="button" aria-label="Shift left" onClick={() => setOffset((o) => o - 4)} className="rounded-xl p-2 text-muted hover:bg-surface-2">
            <ChevronLeftIcon />
          </button>
          <div className="min-w-0 flex-1">
            <NumberLine min={min} max={max} markers={markers.filter((m) => m.value >= min && m.value <= max)} segments={segments} onPick={pick} ariaLabel="Interactive number line" />
          </div>
          <button type="button" aria-label="Shift right" onClick={() => setOffset((o) => o + 4)} className="rounded-xl p-2 text-muted hover:bg-surface-2">
            <ChevronRightIcon />
          </button>
        </div>
        <div className="trickle mt-3 flex flex-wrap items-center justify-center gap-2">
          {sorted.map((m) => (
            <span key={m.value} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 py-1 pr-1 pl-3 text-sm">
              <button type="button" onClick={() => pick(m.value)} className="flex items-center gap-1.5">
                <span className={cx('inline-block h-3 w-3 rounded-full border-2 border-accent', m.filled && 'bg-accent')} />
                {m.filled ? 'Filled' : 'Open'} at {m.value}
              </button>
              <button type="button" className="rounded-full p-1 text-muted hover:text-fg" onClick={() => setMarkers((ms) => ms.filter((x) => x.value !== m.value))} aria-label={`Remove ${m.value}`}>
                <XIcon size={13} />
              </button>
            </span>
          ))}
          {markers.length === 1 && (
            <Segmented size="sm" label="Arrow direction" value={direction} onChange={setDirection} options={[{ value: 'left', label: '← Left' }, { value: 'right', label: 'Right →' }]} />
          )}
        </div>
      </Panel>
      {markers.length > 0 && <ReadIt key={key} exact={exact} direction={direction} set={set} />}
    </div>
  );
}

function ReadIt({ exact, direction, set }: { exact: { value: Fraction; filled: boolean }[]; direction: Direction; set: ReturnType<typeof readNumberLine> }) {
  const steps = useMemo(() => numberLineSteps(exact, direction, 'x'), [exact, direction]);
  const stepper = useStepper(steps);
  const start: Line = [{ id: 'q', tex: '\\text{?}' }];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Stage stepper={stepper} start={start} intro="Which inequality does this number line show? Try it, then step through." />
      <CheckBar placeholder="Type the inequality, e.g. -2 ≤ x < 3" check={(s) => checkInequalityAnswer(s, set, 'x')} />
    </div>
  );
}
