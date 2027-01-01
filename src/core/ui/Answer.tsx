import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Remote } from '../live/useRemote';
import { AlertIcon, CheckIcon } from './icons';
import { Button, cx, Panel } from './primitives';
import { rolled } from './Rolling';
import { sayNode } from './say';

/** The main column plus an optional side one, like the worked solutions. */
export function AnswerLayout({ children, side, wide }: { children: ReactNode; side?: ReactNode; wide?: boolean }) {
  return (
    <div className={cx('grid grid-cols-[minmax(0,1fr)] gap-6', side ? 'lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start' : cx('mx-auto', wide ? 'w-full max-w-5xl' : 'max-w-3xl'))}>
      <div className="cascade min-w-0 space-y-5">{children}</div>
      {side && <div className="cascade min-w-0 space-y-5">{side}</div>}
    </div>
  );
}

/** The answer itself, big: what it is, the value, and a line underneath. */
export function Headline({ label, value, note, dim }: { label?: ReactNode; value: ReactNode; note?: ReactNode; dim?: boolean }) {
  return (
    <div className={cx('py-3 text-center transition-opacity duration-200', dim && 'opacity-50')}>
      {label && <p className="mb-2 text-sm text-muted">{sayNode(label)}</p>}
      <p className="text-4xl leading-tight font-semibold tracking-tight break-words tabular-nums sm:text-6xl">{rolled(value)}</p>
      {note && <p className="mt-3 text-sm text-muted">{sayNode(note)}</p>}
    </div>
  );
}

/** Small labelled values. Give one `copy` and tapping it copies that. */
export function Facts({ items }: { items: { label: ReactNode; value: ReactNode; copy?: string; active?: boolean }[] }) {
  return (
    <dl className="trickle grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((f, i) => (
        <div key={i} className={cx('min-w-0 rounded-2xl border px-3.5 py-2.5', f.active ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface-2/60')}>
          <dt className="text-xs text-muted">{sayNode(f.label)}</dt>
          <dd className="mt-0.5 font-medium break-words tabular-nums">{f.copy ? <Copyable text={f.copy}>{rolled(f.value)}</Copyable> : rolled(f.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Copyable({ text, children }: { text: string; children: ReactNode }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1200);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      title="Copy"
      aria-label={`Copy ${text}`}
      className="inline-flex max-w-full items-center gap-1.5 text-left hover:text-accent"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => {})}
    >
      <span className="min-w-0 break-words">{children}</span>
      {done && <CheckIcon size={14} className="ink shrink-0 text-good" />}
    </button>
  );
}

/** What to show when there's no data (yet): a message with a way to retry, or a quiet loading line. */
export function Waiting({ remote, what }: { remote: Pick<Remote<unknown>, 'error' | 'retry'>; what: string }) {
  return (
    <Panel>
      {remote.error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-2 text-warn">
            <AlertIcon size={16} /> {remote.error}
          </span>
          <Button size="sm" onClick={remote.retry}>
            Try again
          </Button>
        </div>
      ) : (
        <div role="status">
          <span aria-hidden className="shimmer mx-auto block h-9 w-2/5" />
          <span aria-hidden className="shimmer mt-4 block h-4" />
          <span aria-hidden className="shimmer mt-2 block h-4 w-4/5" />
          <p className="mt-4 text-center text-sm text-muted">Getting {what}…</p>
        </div>
      )}
    </Panel>
  );
}
