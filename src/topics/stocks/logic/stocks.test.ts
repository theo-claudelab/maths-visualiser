import { describe, expect, it } from 'vitest';
import { price, readStocks } from './stocks';

describe('reading', () => {
  it.each([
    ['Apple stock', 'AAPL'], ['aapl', 'AAPL'], ['$tsla', 'TSLA'], ['stock price of home depot', 'HD'], ['what is the price of google stock', 'GOOGL'], ['disney share price today', 'DIS'], ['S&P 500', '^GSPC'], ['the dow', '^DJI'], ['gold price', 'GC=F'], ['price of oil', 'CL=F'],
  ])('%s', (q, symbol) => expect(readStocks(q)).toMatchObject({ kind: 'share', symbol, count: null }));
  it('knows when yours are meant', () => {
    expect(readStocks('my stocks')).toEqual({ kind: 'board', mine: true });
    expect(readStocks('stocks')).toEqual({ kind: 'board' });
  });
  it('counts', () => {
    expect(readStocks('10 shares of Tesla')).toMatchObject({ symbol: 'TSLA', count: 10 });
    expect(readStocks('0.5 bitcoin')).toMatchObject({ id: 'bitcoin', count: 0.5 });
    expect(readStocks('how much is 2 eth worth')).toBeNull();
  });
  it.each([['bitcoin', 'bitcoin'], ['btc price', 'bitcoin'], ['price of dogecoin', 'dogecoin'], ['eth price', 'ethereum']])('%s', (q, id) => expect(readStocks(q)).toMatchObject({ kind: 'coin', id }));
  it('looks up the ones it does not know', () => expect(readStocks('crocs stock')).toEqual({ kind: 'find', text: 'crocs', count: null }));
  it.each(['gold', 'silver', 'apple', 'apple price', 'target', 'chicken stock', 'out of stock', 'link', 'dot', 'ford', 'stock definition', 'meta', '5 gold', 'block', '10% of 50', 'visa'])('leaves %s alone', (q) => expect(readStocks(q)).toBeNull());
});
it('writes prices', () => {
  expect(price(1234.5, 'USD', 'en-US')).toBe('$1,234.50');
  expect(price(0.00001234, 'USD', 'en-US')).toBe('$0.00001234');
  expect(price(1.25e12, 'USD', 'en-US')).toBe('$1.25T');
});
