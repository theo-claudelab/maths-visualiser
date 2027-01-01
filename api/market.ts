/** Share prices (/api/market?s=AAPL&r=1D, or ?q=home+depot to find the symbol first). Yahoo doesn't let browsers ask for these directly. */
const RANGES: Record<string, [string, string]> = { '1D': ['1d', '5m'], '1W': ['5d', '30m'], '1M': ['1mo', '1d'], '1Y': ['1y', '1d'], '5Y': ['5y', '1wk'], MAX: ['max', '1mo'] };
const HOST = 'https://query1.finance.yahoo.com';
const ask = async (path: string) => {
  const r = await fetch(HOST + path, { headers: { 'user-agent': 'Asyou/1.0' }, signal: AbortSignal.timeout(8000) });
  return r.ok || r.status === 404 ? ((await r.json()) as never) : null;
};
const say = (body: unknown, status: number, keep: number) => Response.json(body, { status, headers: { 'cache-control': keep ? `public, max-age=30, s-maxage=${keep}, stale-while-revalidate=300` : 'no-store' } });

export async function GET(request: Request): Promise<Response> {
  const p = new URL(request.url).searchParams;
  const range = RANGES[p.get('r') ?? '1D'];
  let symbol = (p.get('s') ?? '').toUpperCase();
  const q = (p.get('q') ?? '').trim().slice(0, 60);
  if (!range || (symbol ? !/^[A-Z0-9.^=-]{1,14}$/.test(symbol) : !q)) return say({ error: 'bad request' }, 400, 0);
  try {
    if (!symbol) {
      const found = (await ask(`/v1/finance/search?newsCount=0&quotesCount=6&q=${encodeURIComponent(q)}`)) as { quotes?: { symbol?: string; quoteType?: string }[] } | null;
      if (!found) return say({ error: 'busy' }, 502, 0);
      const hit = found.quotes?.find((x) => x.symbol && /^(EQUITY|ETF|INDEX|MUTUALFUND)$/.test(x.quoteType ?? ''));
      if (!hit?.symbol) return say({ error: 'not found' }, 404, 3600);
      symbol = hit.symbol;
    }
    type Chart = { chart?: { result?: { meta: Record<string, unknown>; timestamp?: number[]; indicators: { quote: { close?: (number | null)[] }[] } }[] | null } };
    // Asked for “max”, it gives a price every three months whatever's asked for, so that one goes by dates
    const when = range[0] === 'max' ? `period1=0&period2=${Math.ceil(Date.now() / 1000)}` : `range=${range[0]}`;
    const d = (await ask(`/v8/finance/chart/${encodeURIComponent(symbol)}?${when}&interval=${range[1]}`)) as Chart | null;
    if (!d) return say({ error: 'busy' }, 502, 0);
    const r = d.chart?.result?.[0];
    if (!r) return say({ error: 'not found' }, 404, 3600);
    const m = r.meta;
    const close = r.indicators.quote[0]?.close ?? [];
    const points = (r.timestamp ?? []).flatMap((t, i) => (typeof close[i] === 'number' ? [[t, Number(close[i]!.toPrecision(7))]] : []));
    return say(
      { symbol: m.symbol, name: m.longName ?? m.shortName ?? m.symbol, currency: m.currency ?? 'USD', exchange: m.fullExchangeName ?? null, zone: m.exchangeTimezoneName ?? null, price: m.regularMarketPrice, at: m.regularMarketTime, before: m.chartPreviousClose ?? null, high: m.regularMarketDayHigh ?? null, low: m.regularMarketDayLow ?? null, yearHigh: m.fiftyTwoWeekHigh ?? null, yearLow: m.fiftyTwoWeekLow ?? null, volume: m.regularMarketVolume ?? null, closes: (m.currentTradingPeriod as { regular?: { end?: number } } | undefined)?.regular?.end ?? null, points },
      200,
      60,
    );
  } catch {
    return say({ error: 'busy' }, 502, 0);
  }
}
