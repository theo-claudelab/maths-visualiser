import { LOCALE } from '@/core/region';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Panel } from '@/core/ui/primitives';
import { changes, faces } from '../logic/clocks';
import type { ClocksQuery } from '../logic/clocks';

export function ClocksScene({ problem: { place, way } }: { problem: ClocksQuery }) {
  const now = useNow(60_000);
  const all = changes(place.zone, now);
  if (!all.length)
    return (
      <AnswerLayout>
        <Headline label={place.name} value="They don't change" note="The clocks stay the same all year there." />
      </AnswerLayout>
    );
  const wanted = all.find((c) => (way === 'back' ? c.by < 0 : way === 'forward' ? c.by > 0 : true)) ?? all[0];
  const date = (d: Date, year = true) => d.toLocaleDateString(LOCALE, { timeZone: place.zone, weekday: 'long', day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) });
  // Whole days on the calendar there
  const key = (d: Date) => Date.parse(d.toLocaleDateString('en-CA', { timeZone: place.zone }));
  const gap = Math.round((key(wanted.at) - key(now)) / 86_400_000);
  return (
    <AnswerLayout>
      <Headline label={`The clocks go ${wanted.by > 0 ? 'forward' : 'back'} in ${place.name}`} value={date(wanted.at, false)} note={`${gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : `In ${gap} days`}`} />
      <div className="trickle grid gap-4 sm:grid-cols-2">
        {all.map((c) => {
          const [before, after] = faces(place.zone, c);
          const amount = Math.abs(c.by) === 60 ? 'an hour' : `${Math.abs(c.by)} minutes`;
          return (
            <Panel key={c.at.getTime()} title={c.by > 0 ? 'Forward' : 'Back'}>
              <p className="text-2xl font-semibold tabular-nums">
                {before} <span className="text-muted">→</span> {after}
              </p>
              <p className="mt-1 text-sm">{date(c.at)}</p>
              <p className="mt-2 text-sm text-muted">{c.by > 0 ? `You lose ${amount}, and evenings are lighter.` : `You gain ${amount}, and mornings are lighter.`}</p>
            </Panel>
          );
        })}
      </div>
    </AnswerLayout>
  );
}
