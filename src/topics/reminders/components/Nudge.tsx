import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { Button } from '@/core/ui/primitives';
import { support } from '@/topics/alerts/logic/device';
import { change, settings, useSettings } from '../logic/device';
import { KINDS, USUAL } from '../logic/reminders';
import type { Kind } from '../logic/reminders';

/** Offers reminders where they'd be handy. Gone once they're on, or if this browser can't have them. */
export function Nudge({ kind }: { kind: Kind }) {
  const ask = useAsk();
  const on = useSettings();
  const [state, setState] = useState<'ready' | 'busy' | 'on'>('ready');
  const [wrong, setWrong] = useState<string | null>(null);
  const can = support();
  const k = KINDS.find((x) => x.id === kind)!;
  if (can === 'no' || (on[kind] !== undefined && state !== 'on')) return null;
  const go = async () => {
    if (can !== 'ok') return ask('my reminders');
    setState('busy');
    setWrong(null);
    await change({ ...settings(), [kind]: USUAL[kind] }).then(() => setState('on'), (e: unknown) => (setWrong(e instanceof Error ? e.message : 'That didn’t work. Try again.'), setState('ready')));
  };
  return (
    <div className="rounded-3xl border border-line bg-surface/80 p-4 backdrop-blur">
      <div className="flex items-center gap-3">
        <span aria-hidden className="text-2xl">⏰</span>
        <span className="min-w-0 flex-1 text-sm"><span className="block font-medium">{state === 'on' ? 'Reminders are on' : 'Want a reminder?'}</span><span className="block text-muted">{k.what}</span></span>
        {state === 'on' ? <Button size="sm" variant="ghost" onClick={() => ask('my reminders')}>Change</Button> : <Button size="sm" variant="primary" disabled={state === 'busy'} onClick={() => void go()}>{state === 'busy' ? 'One moment…' : 'Turn on'}</Button>}
      </div>
      {wrong && <p role="alert" className="mt-2 text-sm text-warn">{wrong}</p>}
    </div>
  );
}
