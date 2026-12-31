import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { ChevronLeftIcon, ChevronRightIcon } from '@/core/ui/icons';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { daysBetween } from '@/topics/dates/logic/dates';
import { FIRST, LAST, NATIONS, bankHolidays, comingUp, holidayQuestion } from '../logic/holidays';
import type { HolidayQuery, Nation } from '../logic/holidays';

const long = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const away = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n.toLocaleString('en-GB')} days`);

export function HolidaysScene({ problem: { nation, year } }: { problem: HolidayQuery }) {
  const ask = useAsk();
  const now = useNow(60_000);
  const next = comingUp(nation, now)[0];
  const shown = year ?? next.date.getFullYear();
  const list = bankHolidays(shown, nation);
  const same = (d: Date) => d.getTime() === next.date.getTime();
  return (
    <AnswerLayout>
      <div className="flex justify-center">
        <Segmented label="Where" value={nation} onChange={(n) => ask(holidayQuestion(n, year))} options={(Object.keys(NATIONS) as Nation[]).map((n) => ({ value: n, label: NATIONS[n].short }))} />
      </div>
      <Headline label={`Next: ${next.name}`} value={away(daysBetween(now, next.date))} note={`${long(next.date)} ${next.date.getFullYear()}`} />
      <Panel
        title={`${shown} in ${NATIONS[nation].name}`}
        actions={
          <>
            <Button size="sm" variant="ghost" aria-label="Year before" disabled={shown <= FIRST} onClick={() => ask(holidayQuestion(nation, shown - 1))}><ChevronLeftIcon size={16} /></Button>
            <Button size="sm" variant="ghost" aria-label="Year after" disabled={shown >= LAST} onClick={() => ask(holidayQuestion(nation, shown + 1))}><ChevronRightIcon size={16} /></Button>
          </>
        }
      >
        <ol className="space-y-1">
          {list.map((h) => (
            <li key={h.name} className={cx('flex items-baseline justify-between gap-4 rounded-xl border px-3 py-2', same(h.date) ? 'border-accent/50 bg-accent-soft' : 'border-transparent', daysBetween(now, h.date) < 0 && 'opacity-50')}>
              <span className="min-w-0">
                {h.name}
                {h.substitute && <span className="ml-2 text-xs text-muted">instead of the weekend</span>}
              </span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{h.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </li>
          ))}
        </ol>
      </Panel>
      <p className="text-center text-xs text-muted">Worked out from the usual rules. The government sometimes adds or moves a day, so check GOV.UK before you book anything.</p>
    </AnswerLayout>
  );
}
