import { useEffect, useMemo, useState } from 'react';
import { readCode, spaced } from '@/core/sync/code';
import { join, removeAll, syncNow, turnOff, turnOn, useSync } from '@/core/sync/sync';
import type { Status } from '@/core/sync/sync';
import { AnswerLayout } from '@/core/ui/Answer';
import { useFlash } from '@/core/ui/fields';
import { Button, Panel } from '@/core/ui/primitives';
import { draw } from '@/core/ui/qr';

/** A scanned code comes after the #, which browsers never send anywhere. Read once, then taken out of the address. */
let scanned: string | null = null;
function takeCode(): string | null {
  const m = /^#sync=([\w-]+)$/.exec(window.location.hash);
  if (m) {
    scanned = readCode(m[1]);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  return scanned;
}
const SAYS: Record<NonNullable<Status['trouble']>, string> = {
  offline: "Can't get through right now. It'll try again when you're back online.",
  busy: "That didn't go through. Try again in a minute.",
  big: "There's too much saved to sync. Deleting some old flashcards or citations will help.",
  gone: 'There is no saved copy for that code. It may have been deleted from another device. Everything on this one is still here.',
  locked: "The saved copy can't be read with this code.",
};

export function SyncScene() {
  const s = useSync();
  return <AnswerLayout>{s.code ? <On s={s} code={s.code} /> : <Off s={s} />}</AnswerLayout>;
}

function Off({ s }: { s: Status }) {
  const [scan, setScan] = useState(takeCode);
  const [typed, setTyped] = useState('');
  const [trouble, setTrouble] = useState<Status['trouble']>(s.trouble);
  const code = scan ?? readCode(typed);
  const go = async (what: () => Promise<Status['trouble']>) => {
    setTrouble(null);
    const t = await what();
    scanned = null;
    setTrouble(t);
  };
  const alert = trouble && <p role="alert" className="focus-in mt-4 text-sm text-warn">{SAYS[trouble]}</p>;
  if (scan)
    return (
      <Panel className="py-8! text-center">
        <h2 className="text-2xl font-semibold tracking-tight">Sync this device?</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">What's saved here will be joined with what's on your other devices. Only go on if the code came from your own device: anyone who has it can see what you sync.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => ((scanned = null), setScan(null))}>Not now</Button>
          <Button variant="primary" disabled={s.busy} onClick={() => go(() => join(scan))}>{s.busy ? 'Syncing…' : 'Yes, sync it'}</Button>
        </div>
        {alert}
      </Panel>
    );
  return (
    <>
      <Panel className="py-8! text-center">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">The same on all your devices</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Your tiles, history, flashcards, practice, study plans, citations and game scores. No account: you get a code to scan with your other device.</p>
        <Button variant="primary" className="mt-6 h-12! px-6! text-base!" disabled={s.busy} onClick={() => go(turnOn)}>{s.busy ? 'Just a moment…' : 'Turn on sync'}</Button>
        {alert}
      </Panel>
      <Panel title="Already on somewhere else?">
        <p className="text-sm text-muted">Open “sync” on that device and scan its code with this one's camera, or type it in.</p>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => (e.preventDefault(), code && go(() => join(code)))}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Sync code" placeholder="ABCDE-FGHJK-LMNPQ-RSTUV" autoCapitalize="characters" autoComplete="off" spellCheck={false} className="h-11 min-w-0 flex-1 basis-64 rounded-xl border border-line bg-surface px-3 font-mono text-[16px] uppercase outline-none placeholder:text-muted/60 focus:border-accent/60" />
          <Button type="submit" className="h-11!" disabled={!code || s.busy}>Sync this device</Button>
        </form>
      </Panel>
      <Privacy />
    </>
  );
}

function On({ s, code }: { s: Status; code: string }) {
  const [copied, flash] = useFlash();
  const [sure, setSure] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, [s.at]);
  const qr = useMemo(() => draw(`${window.location.origin}/?q=sync#sync=${code}`), [code]);
  const mins = s.at ? Math.floor((now - s.at) / 60_000) : null;
  const ago = mins === null ? '' : mins < 1 ? 'just now' : mins < 60 ? `${mins} minute${mins === 1 ? '' : 's'} ago` : `on ${new Date(s.at!).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`;
  return (
    <>
      <Panel className="text-center">
        <p className="text-sm font-medium text-good">✓ Sync is on</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Scan this with your other device</h2>
        {qr && (
          <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code that syncs another device" shapeRendering="crispEdges" className="focus-in mx-auto mt-5 w-full max-w-56 rounded-2xl">
            <path fill="#fff" d={`M0 0h${qr.size}v${qr.size}H0z`} />
            <path fill="#000" d={qr.path} />
          </svg>
        )}
        <p className="mt-4 text-sm text-muted">or type “sync” there and put in</p>
        <p className="mt-1 font-mono text-lg font-semibold tracking-wide break-words select-all">{spaced(code)}</p>
        <Button className="mt-3" onClick={() => void navigator.clipboard?.writeText(spaced(code)).then(flash, () => {})}>{copied ? 'Copied' : 'Copy the code'}</Button>
        <p className="mx-auto mt-4 max-w-sm text-xs text-muted">Treat it like a password. Anyone with it can see and change what you sync, and if you lose every device that has it, the saved copy can't be opened again.</p>
      </Panel>
      <Panel>
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm">{s.busy ? 'Syncing…' : `Last synced ${ago}`}</p>
          <Button disabled={s.busy} onClick={() => void syncNow()}>Sync now</Button>
        </div>
        {s.trouble && <p role="alert" className="mt-2 text-sm text-warn">{SAYS[s.trouble]}</p>}
        <p className="mt-2 text-sm text-muted">It happens by itself when you open the page and shortly after you change something.</p>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <Button variant="ghost" onClick={turnOff}>Turn off on this device</Button>
          <Button variant="ghost" onClick={() => (sure ? void removeAll() : setSure(true))}>{sure ? 'Tap again to delete it' : 'Turn off everywhere and delete the saved copy'}</Button>
        </div>
      </Panel>
      <Privacy />
    </>
  );
}
const Privacy = () => <p className="text-center text-xs text-muted">It's all locked on your device before it's sent, and the code never leaves your devices, so nobody else can read it, including whoever runs this site.</p>;
