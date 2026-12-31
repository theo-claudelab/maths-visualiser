import { useEffect, useState } from 'react';
import { useAsk, useToggleKey } from '@/core/ask';
import { AnswerLayout } from '@/core/ui/Answer';
import { Button, Panel, Segmented } from '@/core/ui/primitives';
import { PATTERNS, breathAt } from '../logic/breathe';
import type { Pattern } from '../logic/breathe';

export function BreatheScene({ problem: p }: { problem: Pattern }) {
  const ask = useAsk();
  const [since, setSince] = useState<number | null>(null);
  const [t, setT] = useState(0);
  const going = since !== null;
  const toggle = () => (setT(0), setSince(going ? null : performance.now()));
  useToggleKey(toggle, going);
  useEffect(() => (setSince(null), setT(0)), [p]);
  useEffect(() => {
    if (since === null) return;
    let raf = 0;
    const tick = () => (setT(Math.max(0, performance.now() - since) / 1000), (raf = requestAnimationFrame(tick)));
    tick();
    return () => cancelAnimationFrame(raf);
  }, [since]);
  const b = breathAt(p, t);
  return (
    <AnswerLayout>
      <Panel>
        <div className="flex justify-center"><Segmented label="Pattern" value={p.name} onChange={(n) => ask(PATTERNS.find((x) => x.name === n)!.ask)} options={PATTERNS.map((x) => ({ value: x.name, label: x.name }))} /></div>
        <div className="relative mx-auto my-6 flex h-72 w-72 max-w-full items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-line" />
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--s2)_70%,transparent),color-mix(in_oklab,var(--accent)_45%,transparent))]" style={{ transform: `scale(${going ? 0.35 + 0.65 * b.full : 0.35})` }} />
          <div className="relative text-center [text-shadow:0_1px_8px_rgb(0_0_0/0.6)]">
            <p className="text-2xl font-semibold" aria-live="polite">{going ? b.say : 'Ready?'}</p>
            {going && <p className="text-4xl font-semibold tabular-nums" aria-hidden>{b.count}</p>}
          </div>
        </div>
        <p className="text-center text-sm text-muted">{going && b.rounds > 0 ? `${b.rounds} breath${b.rounds === 1 ? '' : 's'} done` : p.about}</p>
        <div className="mt-4 flex justify-center"><Button variant="primary" onClick={toggle}>{going ? 'Stop' : 'Start'}</Button></div>
      </Panel>
    </AnswerLayout>
  );
}
