import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { ChevronLeftIcon, ChevronRightIcon } from '@/core/ui/icons';
import { Button, Panel, cx } from '@/core/ui/primitives';
import { daysBetween } from '@/topics/dates/logic/dates';
import { FIRST, LAST, comingUp, federalHolidays, holidayQuestion } from '../logic/holidays';
import type { HolidayQuery } from '../logic/holidays';

const long = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
export const away = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n.toLocaleString('en-US')} days`);

export function HolidaysScene({ problem: { year } }: { problem: HolidayQuery }) {
  const ask = useAsk();
  const now = useNow(60_000);
  const next = comingUp(now)[0];
  const shown = year ?? next.date.getFullYear();
  const list = federalHolidays(shown);
  const same = (d: Date) => d.getTime() === next.date.getTime();
  return (
    <AnswerLayout>
      <Headline label={`Next: ${next.name}`} value={away(daysBetween(now, next.date))} note={`${long(next.date)}, ${next.date.getFullYear()}`} />
      <Panel
        title={`Federal holidays ${shown}`}
        actions={
          <>
            <Button size="sm" variant="ghost" aria-label="Year before" disabled={shown <= FIRST} onClick={() => ask(holidayQuestion(shown - 1))}><ChevronLeftIcon size={16} /></Button>
            <Button size="sm" variant="ghost" aria-label="Year after" disabled={shown >= LAST} onClick={() => ask(holidayQuestion(shown + 1))}><ChevronRightIcon size={16} /></Button>
          </>
        }
      >
        <ol className="space-y-1">
          {list.map((h) => (
            <li key={h.name} className={cx('flex items-baseline justify-between gap-4 rounded-xl border px-3 py-2', same(h.date) ? 'border-accent/50 bg-accent-soft' : 'border-transparent', daysBetween(now, h.date) < 0 && 'opacity-50')}>
              <span className="min-w-0">
                {h.name}
                {h.observed !== h.date && <span className="ml-2 text-xs text-muted">observed {h.observed.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
              </span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{h.date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </li>
          ))}
        </ol>
      </Panel>
      <p className="text-center text-xs text-muted">These are the days federal offices close. Schools, stores and states can differ, so check before you make plans.</p>
    </AnswerLayout>
  );
}
