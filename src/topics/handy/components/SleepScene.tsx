import { useAsk } from '@/core/ask';
import { LOCALE } from '@/core/region';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Headline } from '@/core/ui/Answer';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { CYCLE, options } from '../logic/sleep';
import type { Sleep } from '../logic/sleep';

const text = (m: number) => new Date(2020, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
const plain = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
export function SleepScene({ problem: s }: { problem: Sleep }) {
  const ask = useAsk();
  const d = useNow(10_000, s.at === null);
  const now = d.getHours() * 60 + d.getMinutes();
  const all = options(s, now);
  const at = s.at ?? now;
  const wake = s.kind === 'wake';
  const go = (m: number) => ask(wake ? `wake up at ${plain(m)}` : `go to bed at ${plain(m)}`);
  return (
    <AnswerLayout>
      <Headline label={wake ? `To wake up at ${text(at)}, go to bed at` : `${s.at === null ? 'If you go to bed now' : `In bed at ${text(at)}`}, set an alarm for`} value={text(all[1].at)} note={`That's ${(5 * CYCLE) / 60} hours of sleep, plus 15 minutes to fall asleep.`} />
      <div className="flex justify-center"><Segmented label="I know when I" value={s.kind} onChange={(k) => ask(k === 'wake' ? 'wake up at 7:00' : 'when should I wake up')} options={[{ value: 'wake', label: 'I have to get up at…' }, { value: 'bed', label: 'I’m going to bed at…' }]} /></div>
      <div className="flex items-center justify-center gap-3"><Button aria-label="15 minutes earlier" onClick={() => go((at - 15 + 1440) % 1440)}>−</Button><input type="time" aria-label={wake ? 'Get up at' : 'Go to bed at'} value={plain(at).padStart(5, '0')} onChange={(e) => e.target.value && ask(`${wake ? 'wake up' : 'go to bed'} at ${e.target.value}`)} className="h-12 rounded-xl border border-line bg-surface px-4 text-xl font-semibold tabular-nums outline-none focus:border-accent" /><Button aria-label="15 minutes later" onClick={() => go((at + 15) % 1440)}>+</Button></div>
      <ul className="trickle grid grid-cols-2 gap-3 sm:grid-cols-4">{all.map((o) => <li key={o.cycles} className={cx('rounded-2xl border p-4 text-center', o.cycles >= 5 ? 'border-good/50 bg-good/10' : 'border-line bg-surface')}><p className="text-xl font-semibold tabular-nums">{text(o.at)}</p><p className="mt-1 text-sm text-muted">{(o.cycles * CYCLE) / 60} hours</p><p className="mt-2 text-xs tracking-widest text-accent" aria-label={`${o.cycles} cycles`}>{'●'.repeat(o.cycles)}</p></li>)}</ul>
      <Panel><p className="text-muted">Sleep comes in cycles of about 90 minutes, from light to deep to dreaming. Waking between two of them feels much better than waking in the middle of one. Everyone’s are a bit different. Teenagers need 8 to 10 hours, and most adults 7 to 9.</p></Panel>
    </AnswerLayout>
  );
}
