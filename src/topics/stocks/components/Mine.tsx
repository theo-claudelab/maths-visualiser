import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAsk } from '@/core/ask';
import { LOCALE } from '@/core/region';
import { Facts, Headline } from '@/core/ui/Answer';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { price, readStocks } from '../logic/stocks';
import { TAPE, inTape } from '../tape/ask';
import { TapeError, linkUp, readTapeCode, unlink } from '../tape/link';
import type { Link } from '../tape/link';
import { heldOf, sums, tradedOn } from '../tape/portfolio';
import type { Row } from '../tape/portfolio';
import { clearRemoved, useTape, wasRemoved } from '../tape/useTape';
import type { Snap } from '../tape/useTape';

const money = (v: number) => price(Math.round(v * 100) / 100, 'USD', LOCALE);
const signed = (v: number) => `${v < 0 ? '−' : '+'}${money(Math.abs(v))}`;
const percent = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}%`;
/** To the cent, nothing is neither a gain nor a loss. */
const way = (v: number | null) => (v === null || Math.abs(v) < 0.005 ? 'text-muted' : v > 0 ? 'text-good' : 'text-bad');
const arrow = (v: number) => (Math.abs(v) < 0.005 ? '' : v > 0 ? '▲ ' : '▼ ');
const gained = (r: Row) => (r.gain !== null && r.paid ? (r.gain / r.paid) * 100 : null);

/** How your own stocks are doing, from TAPE, or a way to link it. `first`: they're what was asked about. */
export function Mine({ first }: { first: boolean }) {
  const { link, snap, trouble, retry } = useTape(15);
  if (!link) return <LinkUp open={first} />;
  if (snap) return <Yours link={link} snap={snap} trouble={trouble} />;
  return (
    <Panel>
      {trouble ? (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm text-warn">I can't get your stocks from TAPE right now.<Button size="sm" onClick={retry}>Try again</Button></div>
      ) : (
        <div role="status" className="py-4 text-center text-sm text-muted">Getting your stocks…</div>
      )}
    </Panel>
  );
}

function Yours({ link, snap, trouble }: { link: Link; snap: Snap; trouble: boolean }) {
  const ask = useAsk();
  const [at, setAt] = useState('all');
  const [over, setOver] = useState<'day' | 'all'>('day');
  const [hidden, setHidden] = useStoredState('tape-hidden', false);
  const [sure, setSure] = useState(false);
  const { portfolios, watch } = snap.kept;
  const shown = portfolios.filter((p) => p.id === at);
  const s = sums(shown.length ? shown : portfolios, snap.prices);
  const when = tradedOn(snap.prices);
  const change = (r: Row) => (over === 'day' ? { by: r.day, share: r.moved } : { by: r.gain, share: gained(r) });
  // Winners at the top, losers at the bottom, with a bar each way from the middle
  const rows = [...s.rows].sort((a, b) => (change(b).by ?? -Infinity) - (change(a).by ?? -Infinity));
  const most = Math.max(...rows.map((r) => Math.abs(change(r).by ?? 0)), 0.01);
  const go = (symbol: string) => {
    const coin = /^([A-Z]+)-USD$/.exec(symbol)?.[1];
    const q = coin ? `${coin} price` : `${symbol} stock`;
    if (readStocks(q)) ask(q);
    else window.open(inTape(symbol), '_blank', 'noopener');
  };
  return (
    <>
      {portfolios.length > 1 && (
        <div className="flex justify-center"><Segmented label="Portfolio" value={shown[0]?.id ?? 'all'} onChange={setAt} options={[{ value: 'all', label: 'All' }, ...portfolios.map((p) => ({ value: p.id, label: p.name }))]} /></div>
      )}
      {s.rows.length ? (
        <>
          <Headline
            label={Math.abs(s.day) < 0.005 ? `Your stocks haven't moved ${when}` : `${when === 'today' ? "You're" : 'You were'} ${s.day > 0 ? 'up' : 'down'} ${when}`}
            value={<span className={way(s.day)}>{hidden ? percent(s.moved) : signed(s.day)}</span>}
            note={hidden ? undefined : <span className={way(s.day)}>{arrow(s.day)}{Math.abs(s.moved).toFixed(2)}%</span>}
          />
          <Facts
            items={[
              ...(hidden ? [] : [{ label: 'Worth', value: money(s.value) }]),
              ...(s.gain !== null && s.gained !== null ? [{ label: 'Since you bought', value: <span className={way(s.gain)}>{hidden ? percent(s.gained) : `${signed(s.gain)} (${percent(s.gained)})`}</span> }] : []),
            ]}
          />
          <Panel title="Your stocks" actions={<Segmented size="sm" label="Gains over" value={over} onChange={setOver} options={[{ value: 'day', label: 'Day' }, { value: 'all', label: 'Since bought' }]} />}>
            <ul className="divide-y divide-line">
              {rows.map((r) => {
                const { by, share } = change(r);
                return (
                  <li key={r.symbol}>
                    <button type="button" className="block w-full py-3 text-left hover:text-accent" onClick={() => go(r.symbol)}>
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate font-medium">{r.name}</span>
                        <span className={cx('shrink-0 font-medium tabular-nums', way(by))}>{by === null ? '–' : hidden ? percent(share ?? 0) : signed(by)}</span>
                      </span>
                      {!hidden && (
                        <span className="mt-0.5 flex items-baseline justify-between gap-3 text-xs text-muted tabular-nums">
                          <span>{r.shares.toLocaleString(LOCALE, { maximumFractionDigits: 4 })} {r.symbol}{r.value !== null ? ` · ${money(r.value)}` : ' · no price'}</span>
                          {share !== null && <span>{percent(share)}</span>}
                        </span>
                      )}
                      <span aria-hidden className="relative mt-2 block h-1 rounded-full bg-surface-2">
                        {by !== null && <span className={cx('absolute inset-y-0 rounded-full transition-all duration-500', by < 0 ? 'right-1/2 bg-bad' : 'left-1/2 bg-good')} style={{ width: `${(Math.abs(by) / most) * 50}%` }} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {s.missing > 0 && <p className="text-xs text-muted">The totals leave out what has no price.</p>}
          </Panel>
        </>
      ) : (
        <p className="py-4 text-center text-sm text-muted">There's nothing in here yet. Add what you own in TAPE and it'll show up.</p>
      )}
      {watch.length > 0 && (
        <Panel title="Your watchlist">
          <ul className="divide-y divide-line">
            {watch.map((symbol) => {
              const p = snap.prices[symbol];
              const moved = p?.before ? (p.price / p.before - 1) * 100 : null;
              return (
                <li key={symbol}>
                  <button type="button" className="flex w-full items-baseline justify-between gap-3 py-3 text-left hover:text-accent" onClick={() => go(symbol)}>
                    <span className="min-w-0 truncate font-medium">{p?.name ?? symbol}</span>
                    <span className="flex shrink-0 items-baseline gap-3 text-sm tabular-nums">
                      {p ? (symbol.startsWith('^') ? p.price.toLocaleString(LOCALE, { maximumFractionDigits: 0 }) : price(p.price, p.currency, LOCALE)) : 'No price'}
                      <span className={cx('w-20 text-right', way(moved))}>{moved !== null && percent(moved)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      <div className="flex flex-wrap items-center justify-center gap-1 text-xs text-muted">
        <span>{trouble ? "Can't reach TAPE right now" : 'From TAPE'}</span>
        <Button size="sm" variant="ghost" onClick={() => setHidden(!hidden)}>{hidden ? 'Show amounts' : 'Hide amounts'}</Button>
        <a href={TAPE} target="_blank" rel="noreferrer" className="px-2 py-2 hover:text-fg">Open TAPE</a>
        {sure ? (
          <>
            <Button size="sm" onClick={() => unlink(link)}>Yes, unlink</Button>
            <Button size="sm" variant="ghost" onClick={() => setSure(false)}>Keep it</Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setSure(true)}>Unlink</Button>
        )}
      </div>
    </>
  );
}

function LinkUp({ open: asked }: { open: boolean }) {
  const [opened, setOpened] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(() => (wasRemoved ? 'Asyou was taken off your list of devices in TAPE. Link it again to see your stocks here.' : ''));
  const code = readTapeCode(typed);
  const go = async () => {
    if (!code || busy) return;
    setBusy(true);
    setSays('');
    try {
      await linkUp(code);
      clearRemoved();
    } catch (e) {
      setSays(e instanceof TapeError && e.why === 'none' ? "No portfolios use that code. Check it for typos. If you've removed a device lately, the code changed." : "That didn't go through. Try again in a minute.");
      setBusy(false);
    }
  };
  if (!asked && !opened && !says)
    return (
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
        Keep your stocks in TAPE? <Button size="sm" onClick={() => setOpened(true)}>Show how mine are doing</Button>
      </div>
    );
  return (
    <Panel title="See how your own stocks are doing">
      <p className="text-sm text-muted">Link TAPE to see what you're gaining and losing here, on each stock's page and on your start page. In <a href={TAPE} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">TAPE</a>, tap SYNC and copy the code.</p>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => (e.preventDefault(), void go())}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="TAPE sync code" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} className="h-11 min-w-0 flex-1 basis-60 rounded-xl border border-line bg-surface-2/60 px-3 text-base outline-none placeholder:text-muted focus:border-accent/60" />
        <Button type="submit" variant="primary" className="h-11!" disabled={!code || busy}>{busy ? 'Linking…' : 'Link TAPE'}</Button>
      </form>
      {says && <p role="alert" className="focus-in mt-3 text-sm text-warn">{says}</p>}
      <p className="mt-3 text-xs text-muted">Asyou can only look, never change anything. Your stocks are unlocked on this device, and the code isn't sent anywhere.</p>
    </Panel>
  );
}

/** On a stock's own page: what you have of it, and what it's made or lost you. Nothing at all unless TAPE is linked. */
export function Held({ symbol }: { symbol: string | null }): ReactNode {
  const { snap } = useTape(30);
  const [hidden] = useStoredState('tape-hidden', false);
  const r = snap ? heldOf(snap, symbol) : undefined;
  if (!snap || !symbol || !r) return null;
  const all = gained(r);
  const when = tradedOn(snap.prices);
  return (
    <Panel title="Yours" actions={<a href={inTape(symbol)} target="_blank" rel="noreferrer" className="py-1 text-xs text-muted hover:text-fg">Open in TAPE</a>}>
      <div className="grid grid-cols-2 gap-4 tabular-nums">
        {r.day !== null && <Gain label={when === 'today' ? 'Today' : when.replace(/^on /, '')} by={r.day} share={r.moved} hidden={hidden} />}
        {r.gain !== null && all !== null && <Gain label="Since you bought" by={r.gain} share={all} hidden={hidden} />}
      </div>
      {!hidden && <p className="mt-3 text-sm text-muted">{r.shares.toLocaleString(LOCALE, { maximumFractionDigits: 4 })} {symbol.endsWith('-USD') ? symbol.slice(0, -4) : r.shares === 1 ? 'share' : 'shares'}{r.value !== null && `, worth ${money(r.value)}`}{r.paid !== null && r.paid > 0 && `. You paid ${money(r.paid)}`}</p>}
    </Panel>
  );
}
function Gain({ label, by, share, hidden }: { label: string; by: number; share: number | null; hidden: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className={cx('mt-0.5 text-xl font-semibold', way(by))}>{hidden ? percent(share ?? 0) : signed(by)}</p>
      {!hidden && share !== null && <p className={cx('text-sm', way(by))}>{arrow(by)}{Math.abs(share).toFixed(2)}%</p>}
    </div>
  );
}
