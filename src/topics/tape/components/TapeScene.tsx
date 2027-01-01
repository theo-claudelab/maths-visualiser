import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import '@fontsource/vt323/latin-400.css';
import './tape.css';
import { useAsk } from '@/core/ask';
import { LOCALE } from '@/core/region';
import { AnswerLayout } from '@/core/ui/Answer';
import { useStoredState } from '@/core/ui/hooks';
import { cx } from '@/core/ui/primitives';
import { price, readStocks } from '@/topics/stocks/logic/stocks';
import { TAPE, inTape } from '../logic/ask';
import { TapeError, linkUp, readTapeCode, unlink } from '../logic/link';
import type { Link } from '../logic/link';
import { sums } from '../logic/portfolio';
import { clearRemoved, useTape, wasRemoved } from '../logic/useTape';
import type { Snap } from '../logic/useTape';

const money = (v: number) => price(v, 'USD', LOCALE);
const signed = (v: number) => `${v < 0 ? '−' : '+'}${money(Math.abs(v))}`;
const percent = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}%`;
const way = (v: number | null) => (v === null || Math.abs(v) < 0.005 ? 'dim' : v > 0 ? 'up' : 'down');

export function TapeScene() {
  const t = useTape(15);
  return (
    <AnswerLayout>
      {!t.link ? (
        <LinkUp />
      ) : t.snap ? (
        <Mine link={t.link} snap={t.snap} trouble={t.trouble} />
      ) : (
        <Screen>
          {t.trouble ? (
            <div role="alert" className="mt-8 mb-4 text-center">
              <p>I can't reach TAPE right now.</p>
              <button type="button" className="tape-btn mt-4" onClick={t.retry}>Try again</button>
            </div>
          ) : (
            <p role="status" className="dim py-14 text-center">Getting your portfolios…</p>
          )}
        </Screen>
      )}
    </AnswerLayout>
  );
}

function Screen({ badge, children }: { badge?: ReactNode; children: ReactNode }) {
  return (
    <section className="tape p-4 sm:p-6">
      <header className="flex items-center justify-between gap-3">
        <h2 className="tape-logo" aria-label="TAPE"><span aria-hidden>TAPE<i /></span></h2>
        {badge}
      </header>
      {children}
    </section>
  );
}

function LinkUp() {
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
  return (
    <Screen>
      <h3 className="mt-7 text-xl font-semibold">Your stocks, here too</h3>
      <p className="dim mt-2 max-w-md">See your TAPE portfolios and watchlist with live prices, and keep them on your start page.</p>
      <ol className="mt-5 list-decimal space-y-1.5 pl-5">
        <li>Open <a href={TAPE} target="_blank" rel="noreferrer" className="up underline underline-offset-4">TAPE</a> and tap <b>SYNC</b>. Turn it on if it's off.</li>
        <li>Copy the sync code and paste it here.</li>
      </ol>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => (e.preventDefault(), void go())}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="TAPE sync code" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} className="flex-1 basis-60" />
        <button type="submit" className="tape-btn solid h-11" disabled={!code || busy}>{busy ? 'Linking…' : 'Link TAPE'}</button>
      </form>
      {says && <p role="alert" className="focus-in mt-3" style={{ color: 'var(--t-amber)' }}>{says}</p>}
      <p className="dim mt-5 text-xs leading-relaxed">Asyou can only look, never change anything. Your portfolios are unlocked on this device, and the code isn't sent anywhere. Asyou's server passes on which symbols to price, but not how many you own. It shows up in TAPE's list of devices, where you can remove it.</p>
    </Screen>
  );
}

function Mine({ link, snap, trouble }: { link: Link; snap: Snap; trouble: boolean }) {
  const ask = useAsk();
  const [at, setAt] = useState('all');
  const [hidden, setHidden] = useStoredState('tape-hidden', false);
  const [sure, setSure] = useState(false);
  const { portfolios, watch } = snap.kept;
  const shown = portfolios.filter((p) => p.id === at);
  const s = sums(shown.length ? shown : portfolios, snap.prices);
  const amount = (text: string) => (hidden ? '••••' : text);
  const market = snap.prices['^GSPC'];
  const open = market?.market === 'OPEN';
  const day = market?.at && new Date(market.at * 1000).toDateString() !== new Date().toDateString() ? new Date(market.at * 1000).toLocaleDateString(LOCALE, { weekday: 'long' }) : 'today';
  const go = (symbol: string) => {
    // Its page here if there is one, which has a button for TAPE's
    const coin = /^([A-Z]+)-USD$/.exec(symbol)?.[1];
    const q = coin ? `${coin} price` : `${symbol} stock`;
    if (readStocks(q)) ask(q);
    else window.open(inTape(symbol), '_blank', 'noopener');
  };
  return (
    <Screen badge={market && <span className={cx('text-xs tracking-wider', open ? 'up' : 'dim')}>{open ? '● MARKET OPEN' : market.market === 'PRE' ? '◐ PRE-MARKET' : market.market === 'AFTER' ? '◑ AFTER HOURS' : '○ MARKET CLOSED'}</span>}>
      {portfolios.length > 1 && (
        <div role="tablist" aria-label="Portfolio" className="mt-5 flex flex-wrap gap-2">
          {[{ id: 'all', name: 'All' }, ...portfolios].map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={p.id === (shown[0]?.id ?? 'all')} className="tape-btn" onClick={() => setAt(p.id)}>{p.name}</button>
          ))}
        </div>
      )}
      <div className="mt-6">
        <p className="head">BALANCE</p>
        <p className="tape-big mt-1 tabular-nums">{amount(money(s.value))}</p>
        {s.rows.length > 0 && (
          <p className={cx('mt-2 tabular-nums', way(s.day))}>
            {s.day > 0 ? '▲' : s.day < 0 ? '▼' : ''} {hidden ? percent(s.moved) : `${signed(s.day)} (${percent(s.moved)})`} <span className="dim">{day}</span>
          </p>
        )}
        {s.gain !== null && s.gained !== null && <p className="dim mt-1">Since you bought: <span className={cx('tabular-nums', way(s.gain))}>{hidden ? percent(s.gained) : `${signed(s.gain)} (${percent(s.gained)})`}</span></p>}
      </div>

      <h3 className="head mt-7 mb-2">&gt; HOLDINGS</h3>
      {s.rows.length ? (
        <ul>
          {s.rows.map((r) => (
            <li key={r.symbol}>
              <button type="button" className="tape-row" onClick={() => go(r.symbol)}>
                <span className="min-w-0 flex-1">
                  <b className="font-semibold">{r.symbol}</b>
                  <span className="dim block truncate text-xs">{hidden ? r.name : `${r.shares.toLocaleString(LOCALE, { maximumFractionDigits: 4 })} · ${r.name}`}</span>
                  {r.value !== null && s.value > 0 && <span className="tape-bar" style={{ width: `${Math.max(1, (r.value / s.value) * 100)}%` }} />}
                </span>
                <span className="text-right tabular-nums">
                  <Flash value={r.value}>{r.value === null ? 'No price' : amount(money(r.value))}</Flash>
                  {r.moved !== null && <span className={cx('block text-xs', way(r.moved))}>{percent(r.moved)}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dim border-t border-[#1b2723] py-4">Nothing in here yet. Add what you own in TAPE and it'll show up.</p>
      )}
      {s.missing > 0 && s.rows.length > 1 && <p className="dim text-xs">The balance leaves out {s.missing === 1 ? 'one' : s.missing} with no price.</p>}

      {watch.length > 0 && (
        <>
          <h3 className="head mt-7 mb-2">&gt; WATCHLIST</h3>
          <ul>
            {watch.map((symbol) => {
              const p = snap.prices[symbol];
              const moved = p?.before ? (p.price / p.before - 1) * 100 : null;
              return (
                <li key={symbol}>
                  <button type="button" className="tape-row" onClick={() => go(symbol)}>
                    <span className="min-w-0 flex-1"><b className="font-semibold">{symbol}</b><span className="dim block truncate text-xs">{p?.name}</span></span>
                    <span className="text-right tabular-nums">
                      <Flash value={p?.price ?? null}>{p ? (symbol.startsWith('^') ? p.price.toLocaleString(LOCALE, { maximumFractionDigits: 2 }) : price(p.price, p.currency, LOCALE)) : 'No price'}</Flash>
                      {moved !== null && <span className={cx('block text-xs', way(moved))}>{percent(moved)}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="mt-7 flex flex-wrap gap-2">
        <a className="tape-btn solid" href={TAPE} target="_blank" rel="noreferrer">Open TAPE</a>
        <a className="tape-btn" href={`${TAPE}/#recap`} target="_blank" rel="noreferrer">Recap</a>
        <a className="tape-btn" href={`${TAPE}/#earnings`} target="_blank" rel="noreferrer">Earnings</a>
        <button type="button" className="tape-btn" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>{hidden ? 'Show amounts' : 'Hide amounts'}</button>
      </div>
      <p className="dim mt-5 text-xs leading-relaxed">
        {trouble ? "Can't reach TAPE right now. " : ''}Prices from {new Date(snap.at).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })}, up to 15 minutes behind. Linked on this device only.{' '}
        {sure ? (
          <>
            Unlink TAPE?{' '}
            <button type="button" className="down px-1 py-2 underline underline-offset-4" onClick={() => unlink(link)}>Yes, unlink</button>{' '}
            <button type="button" className="px-1 py-2 underline underline-offset-4" onClick={() => setSure(false)}>Keep it</button>
          </>
        ) : (
          <button type="button" className="px-1 py-2 underline underline-offset-4" onClick={() => setSure(true)}>Unlink</button>
        )}
      </p>
    </Screen>
  );
}

/** Glows green or red for a moment when the number goes up or down. */
function Flash({ value, children }: { value: number | null; children: ReactNode }) {
  const was = useRef(value);
  const [move, setMove] = useState({ n: 0, by: 0 });
  useEffect(() => {
    if (value !== null && was.current !== null && value !== was.current) setMove((m) => ({ n: m.n + 1, by: value - was.current! }));
    was.current = value;
  }, [value]);
  return <span key={move.n} className={cx('block', move.by > 0 ? 'tape-up' : move.by < 0 && 'tape-down')}>{children}</span>;
}
