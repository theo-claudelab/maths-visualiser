import { LOCALE } from '@/core/region';
import { useNow } from '@/core/live/useNow';
import { AnswerLayout, Facts, Headline } from '@/core/ui/Answer';
import { moonAt } from '../logic/moon';
import { MoonPicture } from './MoonPicture';

const soon = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'long' });

export function MoonScene() {
  const now = useNow(60_000);
  const m = moonAt(now);
  return (
    <AnswerLayout>
      <div className="mx-auto max-w-60 pt-2">
        <div className="float rounded-full shadow-[0_0_70px_rgb(230_228_218/0.18)]"><MoonPicture phase={m.phase} /></div>
      </div>
      <Headline label="Tonight's moon" value={m.name} note={`${Math.round(m.lit * 100)}% lit`} />
      <Facts items={[{ label: 'Next full moon', value: soon(m.nextFull) }, { label: 'Next new moon', value: soon(m.nextNew) }, { label: 'Days since new', value: (m.phase * 29.53).toFixed(1) }]} />
      <p className="text-center text-xs text-muted">Worked out from the moon's average cycle, so dates can be a day out. Drawn as seen from the northern hemisphere.</p>
    </AnswerLayout>
  );
}
