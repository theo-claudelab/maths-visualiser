import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../../../api/tape';
import { KEYS } from '@/core/sync/merge';
import { asksTape, coinSymbol } from './ask';
import { readTapeCode } from './link';
import { ratesFor, readKept, sums } from './portfolio';
import type { Price } from './portfolio';

const at = (price: number, before: number, currency = 'USD'): Price => ({ name: 'X', currency, price, before, at: 1, market: 'OPEN' });
const pf = (id: string, ...holdings: [string, number, number | null][]) => ({ id, name: id, holdings: holdings.map(([symbol, shares, cost]) => ({ symbol, shares, cost })) });

it('knows when yours are being asked about', () => {
  for (const s of ['tape', 'TAPE', 'my stocks', 'my portfolio', 'How are my stocks doing?', 'my watchlist', 'open tape', "how's my portfolio"]) expect(asksTape(s), s).toBe(true);
  for (const s of ['tape measure', 'stocks', 'my', 'apple stock', 'duct tape', 'red tape', 'stock market']) expect(asksTape(s), s).toBe(false);
  expect(coinSymbol('btc')).toBe('BTC-USD');
  expect(coinSymbol('PEPE')).toBeNull();
});

it('takes a code however it was copied', () => {
  const code = '0123456789ABCDEFGHJK';
  for (const s of [code, '0123-4567-89AB-CDEF-GHJK', ' o123 4567 89ab cdef ghjk ', 'https://tape-sigma.vercel.app/#sync=0123-4567-89AB-CDEF-GHJK']) expect(readTapeCode(s)).toBe(code);
  for (const s of ['', '0123', `${code}X`]) expect(readTapeCode(s)).toBeNull();
});

it('leaves out anything odd in what was saved', () => {
  expect(readKept(null)).toEqual({ portfolios: [], watch: [] });
  expect(readKept({ portfolios: [{ id: 'a', name: 'Main', holdings: [{ symbol: 'aapl', shares: 2, cost: 'x' }, { symbol: '<b>', shares: 1 }, { symbol: 'X', shares: 0 }, null] }], watch: ['nvda', 'NVDA', 5] })).toEqual({ portfolios: [{ id: 'a', name: 'Main', holdings: [{ symbol: 'AAPL', shares: 2, cost: null }] }], watch: ['NVDA'] });
});

describe('sums', () => {
  it('adds up the same share in two portfolios', () => {
    const s = sums([pf('a', ['AAPL', 2, 80]), pf('b', ['AAPL', 1, 110], ['KO', 1, null])], { AAPL: at(100, 90), KO: at(50, 50) });
    expect(s.rows.map((r) => [r.symbol, r.shares, r.value])).toEqual([['AAPL', 3, 300], ['KO', 1, 50]]);
    expect(s.value).toBe(350);
    expect(s.day).toBeCloseTo(30);
    expect(s.moved).toBeCloseTo((30 / 320) * 100);
    // Only what it's known was paid for counts
    expect(s.gain).toBeCloseTo(30);
    expect(s.gained).toBeCloseTo((30 / 270) * 100);
  });
  it('turns pennies and other currencies into dollars', () => {
    const prices = { 'VOD.L': at(200, 100, 'GBp'), SAP: at(10, 10, 'EUR') };
    expect(ratesFor(prices)).toEqual(['GBPUSD=X', 'EURUSD=X']);
    const s = sums([pf('a', ['VOD.L', 10, 1], ['SAP', 1, null])], { ...prices, 'GBPUSD=X': at(1.25, 1.25), 'EURUSD=X': at(2, 2) });
    expect(s.rows.map((r) => r.value)).toEqual([25, 20]);
    expect(s.gain).toBeCloseTo(12.5);
  });
  it('says so when there is no price, or nothing at all', () => {
    expect(sums([pf('a', ['GONE', 1, 5])], {})).toMatchObject({ value: 0, moved: 0, gain: null, missing: 1 });
    expect(sums([], {})).toMatchObject({ rows: [], value: 0, moved: 0 });
  });
});

it('keeps the link on this device', () => expect(KEYS).not.toContain('tape-link'));

describe('what the function passes on', () => {
  afterEach(() => vi.unstubAllGlobals());
  const send = (body: unknown) => POST(new Request('https://x/api/tape', { method: 'POST', body: JSON.stringify(body) }));
  const auth = { space_id: 's', device_id: 'd', token: 't' };
  it('never anything that changes what is saved', async () => {
    const out = vi.fn();
    vi.stubGlobal('fetch', out);
    for (const op of ['push', 'remove', 'rotate', 'create', 'constructor', 7]) expect((await send({ op, ...auth, blob: 'AAAA', target: 'x' })).status).toBe(400);
    expect((await send(null)).status).toBe(400);
    expect((await send({ op: 'quotes', symbols: ['a b'] })).status).toBe(400);
    expect(out).not.toHaveBeenCalled();
  });
  it('only the parts that are needed', async () => {
    const out = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(Response.json({ error: 'removed' }, { status: 401 })));
    vi.stubGlobal('fetch', out);
    expect((await send({ op: 'pull', ...auth, blob: 'AAAA' })).status).toBe(401);
    expect(JSON.parse(out.mock.calls[0][1].body as string)).toEqual({ op: 'pull', ...auth });
  });
});
