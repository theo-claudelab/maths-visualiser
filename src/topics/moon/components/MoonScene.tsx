import { useId } from 'react';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { litPath, moonAt } from '../logic/moon';

const soon = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' });

export function MoonScene() {
  const now = useNow(60_000);
  const m = moonAt(now);
  return (
    <AnswerLayout>
      <div className="mx-auto max-w-60 pt-2">
        <MoonPicture phase={m.phase} />
      </div>
      <Headline label="Tonight's moon" value={m.name} note={`${Math.round(m.lit * 100)}% lit`} />
      <Facts items={[{ label: 'Next full moon', value: soon(m.nextFull) }, { label: 'Next new moon', value: soon(m.nextNew) }, { label: 'Days since new', value: (m.phase * 29.53).toFixed(1) }]} />
      <p className="text-center text-xs text-muted">Worked out from the moon's average cycle, so dates can be a day out. Drawn as seen from the northern hemisphere.</p>
    </AnswerLayout>
  );
}

export function MoonPicture({ phase }: { phase: number }) {
  const id = useId();
  return (
    <svg viewBox="-52 -52 104 104" className="block w-full" aria-hidden>
      <clipPath id={id}>
        <path d={litPath(phase, 48)} />
      </clipPath>
      <circle r={48} fill="var(--surface-2)" stroke="var(--line)" />
      <g clipPath={`url(#${id})`}>
        <circle r={48} fill="#e6e4da" />
        {[[-16, -18, 13], [12, -22, 9], [20, 2, 11], [-22, 10, 8], [2, 22, 7], [-4, -2, 6], [22, 24, 5]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#c4c1b4" opacity={0.7} />
        ))}
      </g>
    </svg>
  );
}
