import { useState } from 'react';
import { useAsk } from '@/core/ask';
import { useRemote } from '@/core/live/useRemote';
import { LOCALE } from '@/core/region';
import { AnswerLayout, Facts, Headline, Waiting } from '@/core/ui/Answer';
import { Elsewhere } from '@/core/ui/Elsewhere';
import { useStoredState } from '@/core/ui/hooks';
import { Button, Panel, Segmented, cx } from '@/core/ui/primitives';
import { SeriesChart } from '@/core/viz/SeriesChart';
import { coinSymbol, inTape } from '@/topics/tape/logic/ask';
import { sums } from '@/topics/tape/logic/portfolio';
import { useTape } from '@/topics/tape/logic/useTape';
import { coins, fetchCoin, fetchCoinHistory, fetchCoins, fetchShare, price, shares } from '../logic/stocks';
import type { Quote, Range, StockQuery } from '../logic/stocks';

export function StocksScene({ problem }: { problem: StockQuery }) {
  return problem.kind === 'board' ? <Board /> : <One problem={problem} />;
}

/** How far it's moved, with an arrow as well as a color. */
export function Moved({ from, to, currency }: { from: number | null; to: number; currency?: string }) {
  if (!from) return null;
  const by = to - from;
  const share = Math.abs((by / from) * 100).toFixed(2);
  return <span className={cx('tabular-nums', by > 0 ? 'text-good' : by < 0 ? 'text-bad' : 'text-muted')}>{by > 0 ? '▲' : by < 0 ? '▼' : ''} {currency && `${price(to >= 1 ? Math.round(Math.abs(by) * 100) / 100 : Math.abs(by), currency, LOCALE)} `}{currency ? `(${share}%)` : `${share}%`}</span>;
}

function One({ problem: p }: { problem: Exclude<StockQuery, { kind: 'board' }> }) {
  const key = p.kind === 'coin' ? `coin:${p.id}` : `share:${p.kind === 'share' ? p.symbol : p.text}`;
  const quote = useRemote<Quote>(`${key}:1D`, (s) => (p.kind === 'coin' ? fetchCoin(p.id, s) : fetchShare(p.kind === 'share' ? { symbol: p.symbol } : { text: p.text }, '1D', s)));
  const d = quote.stale ? undefined : quote.data;
  if (!d) return <AnswerLayout><Waiting remote={quote} what={`the price of ${p.kind === 'find' ? p.text : p.name}`} />{quote.error && <Elsewhere q={`${p.kind === 'find' ? p.text : p.name} stock price`} />}</AnswerLayout>;
  const when = new Date(d.at * 1000).toLocaleString(LOCALE, { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const index = p.kind === 'share' && p.symbol.startsWith('^');
  const show = (v: number) => (index ? v.toLocaleString(LOCALE, { maximumFractionDigits: 2 }) : price(v, d.currency, LOCALE));
  return (
    <AnswerLayout side={<History p={p} quote={d} show={show} />}>
      <Headline
        label={p.count !== null ? `${p.count.toLocaleString(LOCALE)} ${p.kind === 'coin' ? d.symbol : `${p.count === 1 ? 'share' : 'shares'} of ${d.name}`}` : `${d.name}${index ? '' : ` (${d.symbol})`}`}
        value={show(d.price * (p.count ?? 1))}
        note={<><Moved from={d.before} to={d.price} currency={index ? undefined : d.currency} /> {d.since}{p.count !== null && `, ${show(d.price)} each`}</>}
      />
      <Facts items={d.facts.filter((f): f is [string, number, ('money' | 'count')?] => f[1] !== null).map(([label, v, as]) => ({ label, value: as === 'count' ? v.toLocaleString(LOCALE, v > 1e6 ? { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 1 } : {}) : show(v) }))} />
      <InTape symbol={p.kind === 'coin' ? coinSymbol(d.symbol) : d.symbol} />
      <p className="text-center text-xs text-balance text-muted">
        As of {when}, from {p.kind === 'coin' ? 'CoinGecko' : 'Yahoo Finance and up to 15 minutes behind'}. Just information, not advice on what to buy.
      </p>
    </AnswerLayout>
  );
}

/** What you have of it in TAPE, if that's linked, and the way to its page there. */
function InTape({ symbol }: { symbol: string | null }) {
  const { link, snap } = useTape(60);
  const [hidden] = useStoredState('tape-hidden', false);
  if (!symbol) return null;
  const mine = link && snap ? sums(snap.kept.portfolios, snap.prices).rows.find((r) => r.symbol === symbol) : undefined;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
      {mine && !hidden && <span>You have <b className="font-semibold tabular-nums">{mine.shares.toLocaleString(LOCALE, { maximumFractionDigits: 4 })}</b>{mine.value !== null && <>, worth <b className="font-semibold tabular-nums">{price(mine.value, 'USD', LOCALE)}</b></>}</span>}
      <a href={inTape(symbol)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-3.5 font-medium hover:border-accent/50 hover:text-accent">Open in TAPE</a>
    </div>
  );
}

function History({ p, quote, show }: { p: Exclude<StockQuery, { kind: 'board' }>; quote: Quote; show: (v: number) => string }) {
  const [range, setRange] = useState<Range>('1M');
  const coin = p.kind === 'coin' ? p.id : null;
  const h = useRemote<[number, number][]>(`history:${coin ?? quote.symbol}:${range}`, (s) => (coin ? fetchCoinHistory(coin, range, s) : fetchShare({ symbol: quote.symbol }, range, s).then((d) => d.points)), 200);
  const pts = h.error ? undefined : h.data;
  const zone = quote.zone ?? undefined;
  const label = (t: number, o: Intl.DateTimeFormatOptions) => new Date(t * 1000).toLocaleString(LOCALE, { ...o, timeZone: zone });
  const long: Intl.DateTimeFormatOptions = range === '1D' ? { hour: 'numeric', minute: '2-digit' } : range === '1W' ? { weekday: 'short', hour: 'numeric' } : { month: 'short', day: 'numeric', ...(range !== '1M' && { year: 'numeric' }) };
  const short: Intl.DateTimeFormatOptions = range === '1D' ? { hour: 'numeric' } : range === '1W' ? { weekday: 'short' } : range === '5Y' ? { year: 'numeric' } : { month: 'short', ...(range === '1M' && { day: 'numeric' }) };
  const every = pts ? Math.ceil(pts.length / 4) : 1;
  return (
    <Panel title="Over time">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented size="sm" label="Time range" value={range} onChange={setRange} options={(['1D', '1W', '1M', '1Y', ...(coin ? [] : ['5Y'])] as Range[]).map((value) => ({ value, label: value }))} />
        {!!pts?.length && !h.stale && <span className="text-sm"><Moved from={pts[0][1]} to={pts.at(-1)![1]} /></span>}
      </div>
      {pts?.length ? (
        <SeriesChart title={`${quote.name} price`} dim={h.stale} values={pts.map((x) => x[1])} format={show} scale={(v) => v.toLocaleString(LOCALE, { notation: v >= 10_000 ? 'compact' : 'standard', maximumSignificantDigits: 4 })} name={(i) => label(pts[i][0], long)} marks={pts.flatMap((x, i) => (i % every === Math.floor(every / 2) ? [{ at: i, text: label(x[0], short) }] : []))} />
      ) : h.error ? (
        <div className="flex items-center justify-between gap-3 text-sm text-warn">{h.error}<Button size="sm" onClick={h.retry}>Try again</Button></div>
      ) : (
        <span role="status" aria-label="Getting the history" className="shimmer block h-52" />
      )}
    </Panel>
  );
}

const ROWS = ['^GSPC', '^DJI', '^IXIC', 'GC=F', 'CL=F', 'AAPL', 'NVDA', 'TSLA'];
function Board() {
  const ask = useAsk();
  const some = ['bitcoin', 'ethereum', 'solana', 'ripple', 'dogecoin'];
  const crypto = useRemote('coins', (s) => fetchCoins(some, s), 0);
  const row = 'flex w-full items-baseline justify-between gap-3 py-3 text-left hover:text-accent';
  return (
    <AnswerLayout>
      <Panel title="Stock market">
        <ul className="trickle divide-y divide-line">{ROWS.map((s) => <Share key={s} symbol={s} className={row} />)}</ul>
      </Panel>
      <Panel title="Crypto">
        {crypto.data ? (
          <ul className="trickle divide-y divide-line">
            {crypto.data.map((c) => (
              <li key={c.id}><button type="button" className={row} onClick={() => ask(`${coins.find((x) => x.id === c.id)?.name ?? c.name} price`)}><span className="font-medium">{c.name}</span><span className="flex items-baseline gap-3 text-sm"><span className="tabular-nums">{price(c.current_price, 'USD', LOCALE)}</span><span className="w-20 text-right"><Moved from={c.price_change_24h === null ? null : c.current_price - c.price_change_24h} to={c.current_price} /></span></span></button></li>
            ))}
          </ul>
        ) : <p role="status" className="py-4 text-sm text-muted">{crypto.error ?? 'Getting prices…'}</p>}
      </Panel>
      <p className="text-center text-xs text-muted">From Yahoo Finance and CoinGecko, up to 15 minutes behind. Type any company, like “Nike stock”.</p>
    </AnswerLayout>
  );
}
function Share({ symbol, className }: { symbol: string; className: string }) {
  const ask = useAsk();
  const name = shares.find((x) => x.symbol === symbol)!.name;
  const q = useRemote(`share:${symbol}:1D`, (s) => fetchShare({ symbol }, '1D', s), 0);
  const d = q.data;
  const plain = symbol.startsWith('^');
  return (
    <li><button type="button" className={className} onClick={() => ask(plain ? name : symbol.endsWith('=F') ? `${name} price` : `${name} stock`)}>
      <span className="font-medium">{name}</span>
      {d ? <span className="flex items-baseline gap-3 text-sm"><span className="tabular-nums">{plain ? d.price.toLocaleString(LOCALE, { maximumFractionDigits: 0 }) : price(d.price, d.currency, LOCALE)}</span><span className="w-20 text-right"><Moved from={d.before} to={d.price} /></span></span> : q.error ? <span className="text-sm text-muted">Not available</span> : <span aria-hidden className="shimmer h-4 w-32 self-center" />}
    </button></li>
  );
}
