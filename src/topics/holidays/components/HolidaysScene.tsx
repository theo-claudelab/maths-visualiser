import { LOCALE } from '@/core/region';
import { useAsk } from '@/core/ask';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { ChevronLeftIcon, ChevronRightIcon } from '@/core/ui/icons';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { daysBetween } from '@/topics/dates/logic/dates';
import { LAST, NATIONS, comingUp, firstYear, holidayQuestion, holidaysOf } from '../logic/holidays';
import type { HolidayQuery, Nation } from '../logic/holidays';

const long = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
export const away = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n.toLocaleString(LOCALE)} days`);

export function HolidaysScene({ problem: { where, year } }: { problem: HolidayQuery }) {
  const ask = useAsk();
  const now = useNow(60_000);
  const next = comingUp(where, now)[0];
  const shown = year ?? next.date.getFullYear();
  const list = holidaysOf(where, shown);
  const same = (d: Date) => d.getTime() === next.date.getTime();
  return (
    <AnswerLayout>
      {where !== 'us' && (
        <div className="flex justify-center">
          <Segmented label="Where" value={where} onChange={(n) => ask(holidayQuestion({ where: n, year }))} options={(Object.keys(NATIONS) as Nation[]).map((n) => ({ value: n, label: NATIONS[n].short }))} />
        </div>
      )}
      <Headline label={`Next: ${next.name}`} value={away(daysBetween(now, next.date))} note={`${long(next.date)}, ${next.date.getFullYear()}`} />
      <Panel
        title={where === 'us' ? `Federal holidays ${shown}` : `${shown} in ${NATIONS[where].name}`}
        actions={
          <>
            <Button size="sm" variant="ghost" aria-label="Year before" disabled={shown <= firstYear(where)} onClick={() => ask(holidayQuestion({ where, year: shown - 1 }))}><ChevronLeftIcon size={16} /></Button>
            <Button size="sm" variant="ghost" aria-label="Year after" disabled={shown >= LAST} onClick={() => ask(holidayQuestion({ where, year: shown + 1 }))}><ChevronRightIcon size={16} /></Button>
          </>
        }
      >
        <ol className="trickle space-y-1">
          {list.map((h) => (
            <li key={h.name} className={cx('flex items-baseline justify-between gap-4 rounded-xl border px-3 py-2', same(h.date) ? 'border-accent/50 bg-accent-soft' : 'border-transparent', daysBetween(now, h.date) < 0 && 'opacity-50')}>
              <span className="min-w-0">
                {h.name}
                {h.moved && <span className="ml-2 text-xs text-muted">instead of the weekend</span>}
                {h.observed !== h.date && <span className="ml-2 text-xs text-muted">observed {h.observed.toLocaleDateString(LOCALE, { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
              </span>
              <span className="shrink-0 text-sm text-muted tabular-nums">{h.date.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </li>
          ))}
        </ol>
      </Panel>
      <p className="text-center text-xs text-muted">{where === 'us' ? 'These are the days federal offices close. Schools, stores and states can differ, so check before you make plans.' : 'Worked out from the usual rules. The government sometimes adds or moves a day, so check GOV.UK before you book anything.'}</p>
    </AnswerLayout>
  );
}
