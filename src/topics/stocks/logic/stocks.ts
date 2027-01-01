import { asksTape } from '../tape/ask';
import { RemoteError, getJson } from '@/core/live/useRemote';

export type Range = '1D' | '1W' | '1M' | '1Y' | '5Y' | 'MAX';
export type StockQuery =
  | { kind: 'share'; symbol: string; name: string; count: number | null }
  /** A company whose symbol still has to be looked up. */
  | { kind: 'find'; text: string; count: number | null }
  | { kind: 'coin'; id: string; symbol: string; name: string; count: number | null }
  /** `mine`: starting with your own, out of TAPE. */
  | { kind: 'board'; mine?: true };

/** Symbol|name|other names. */
const SHARES = `AAPL|Apple
MSFT|Microsoft
NVDA|Nvidia
GOOGL|Alphabet|google,goog
AMZN|Amazon
META|Meta|facebook,meta platforms
TSLA|Tesla
BRK-B|Berkshire Hathaway|berkshire
NFLX|Netflix
AMD|AMD|advanced micro devices
INTC|Intel
AVGO|Broadcom
ORCL|Oracle
CRM|Salesforce
ADBE|Adobe
QCOM|Qualcomm
IBM|IBM
CSCO|Cisco
PLTR|Palantir
UBER|Uber
LYFT|Lyft
ABNB|Airbnb
SHOP|Shopify
SPOT|Spotify
SNAP|Snap|snapchat
PINS|Pinterest
RBLX|Roblox
RDDT|Reddit
COIN|Coinbase
HOOD|Robinhood
PYPL|PayPal
SQ|Block|square
V|Visa
MA|Mastercard
JPM|JPMorgan Chase|jpmorgan,jp morgan,chase
BAC|Bank of America
WFC|Wells Fargo
GS|Goldman Sachs
DIS|Disney|walt disney
WMT|Walmart
TGT|Target
COST|Costco
HD|Home Depot|the home depot
LOW|Lowe's|lowes
NKE|Nike
SBUX|Starbucks
MCD|McDonald's|mcdonalds
CMG|Chipotle
KO|Coca-Cola|coca cola,coke
PEP|PepsiCo|pepsi
PG|Procter & Gamble|procter and gamble
JNJ|Johnson & Johnson|johnson and johnson
PFE|Pfizer
MRNA|Moderna
LLY|Eli Lilly
UNH|UnitedHealth
CVS|CVS
XOM|ExxonMobil|exxon
CVX|Chevron
BA|Boeing
LMT|Lockheed Martin
CAT|Caterpillar
GE|GE Aerospace|general electric
F|Ford
GM|General Motors
RIVN|Rivian
DAL|Delta Air Lines|delta,delta airlines
AAL|American Airlines
UAL|United Airlines
GME|GameStop
AMC|AMC
NTDOY|Nintendo
SONY|Sony
TSM|TSMC
T|AT&T|at and t
VZ|Verizon
EA|Electronic Arts
^GSPC|S&P 500|s&p,sp500,s and p 500,sp 500
^DJI|Dow Jones|dow,djia,the dow,dow jones industrial average
^IXIC|Nasdaq|nasdaq composite
^RUT|Russell 2000|russell
^VIX|VIX|volatility index
^FTSE|FTSE 100|ftse
^N225|Nikkei 225|nikkei
GC=F|Gold
SI=F|Silver
CL=F|Crude oil|oil,wti
NG=F|Natural gas
SPY|SPDR S&P 500
VOO|Vanguard S&P 500
QQQ|Invesco QQQ
VTI|Vanguard Total Market`;
const COINS = `bitcoin|BTC|Bitcoin
ethereum|ETH|Ethereum
solana|SOL|Solana
ripple|XRP|XRP
dogecoin|DOGE|Dogecoin
cardano|ADA|Cardano
litecoin|LTC|Litecoin
binancecoin|BNB|BNB
polkadot|DOT|Polkadot
chainlink|LINK|Chainlink
shiba-inu|SHIB|Shiba Inu
avalanche-2|AVAX|Avalanche
monero|XMR|Monero
stellar|XLM|Stellar
tron|TRX|Tron
tether|USDT|Tether
usd-coin|USDC|USDC
pepe|PEPE|Pepe
sui|SUI|Sui
bitcoin-cash|BCH|Bitcoin Cash`;

export const shares = SHARES.split('\n').map((l) => { const [symbol, name, also] = l.split('|'); return { symbol, name, also: also?.split(',') ?? [] }; });
export const coins = COINS.split('\n').map((l) => { const [id, symbol, name] = l.split('|'); return { id, symbol, name }; });
const INDEX = /^\^|=F$/;
/** Coins whose names mean other things, so they need "price" or "crypto" with them. */
const VAGUE = /^(?:dot|link|ada|sol|sui|pepe|tether|stellar|avalanche|tron|tron|chainlink|polkadot|eth|ripple|usdc?)$/;
/** Symbols nobody types for another reason. */
const PLAIN = /^(?:aapl|msft|nvda|googl?|amzn|tsla|nflx|amd|intc|avgo|pltr|rblx|rddt|pypl|sbux|jpm|qqq|voo|vti|djia|sp500|s&p 500|s&p500|dow jones|nasdaq|gme|nikkei|ftse 100)$/;
const NOT = /\b(?:chicken|beef|vegetable|veggie|fish|bone|turkey|in|out of|of|laughing|rolling|live|photo|soup|penny|common|preferred|lock|the|my|best|a|what|what's|how|why|buy|buying)$|\b(?:definition|meaning|recipe)\b/i;

export function readStocks(input: string): StockQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/[’]/g, "'").replace(/\s+/g, ' ');
  if (!s || s.length > 60) return null;
  if (/^(?:the )?(?:stocks?|stock market|crypto|cryptocurrenc(?:y|ies)|crypto prices|stock prices|markets? today|how(?:'s| is| are) the (?:stock )?markets?(?: doing)?(?: today)?|(?:stock )?market today)$/.test(s)) return { kind: 'board' };
  if (asksTape(s)) return { kind: 'board', mine: true };
  let asked = false;
  let t = s.replace(/^(?:what(?:'s| is)|how much (?:is|are)|show(?: me)?|check)(?: the)? /, () => ((asked = true), ''));
  let count: number | null = null;
  const n = /^(\d+(?:,\d{3})*(?:\.\d+)?|\.\d+) (?:(shares?|stocks?) (?:of |in )?)?(.+)$/.exec(t);
  let about = false;
  if (n) {
    count = Number(n[1].replace(/,/g, ''));
    about = !!n[2];
    t = n[3];
  }
  const worth = / (?:worth|in usd|in dollars|to usd|to dollars)$/;
  if (count !== null && worth.test(t)) t = t.replace(worth, '');
  // "price of bitcoin", "stock price of tesla", "tesla share price today"
  const plain = t
    .replace(/^(?:current |live )?((?:stock|share|market|crypto|coin)? ?(?:price|value|quote)|shares?|stock) (?:of|for) /, () => ((about = true), ''))
    .replace(/ (?:stock|shares?|crypto|coin|token)?(?: ?(?:price|value|quote|chart|ticker|symbol|stock|shares))?(?: (?:today|now|right now|live))?$/, (w) => (/stock|share|price|quote|ticker|chart|crypto|coin|token|value|symbol/.test(w) ? ((about = true), '') : w))
    .replace(/^(?:stock|ticker|shares?) /, () => ((about = true), ''))
    .replace(/^\$(?=[a-z]{1,5}$)/, () => ((about = true), ''))
    .replace(/^the /, '')
    .trim();
  if (!plain) return null;
  const coin = coins.find((c) => [c.name.toLowerCase(), c.symbol.toLowerCase(), c.id].includes(plain) || (count !== null && `${c.name.toLowerCase()}s` === plain));
  if (coin && (about || (count !== null && !VAGUE.test(plain)) || !VAGUE.test(plain))) return { kind: 'coin', ...coin, count };
  const share = shares.find((x) => x.symbol.toLowerCase() === plain || x.name.toLowerCase() === plain || x.also.includes(plain));
  const shareSaid = /stock|share|ticker|quote|^\$/.test(s);
  if (share) {
    if (INDEX.test(share.symbol)) {
      // "gold" is an element and a color until its price is asked for
      if (!about && !PLAIN.test(plain)) return asked || count !== null ? null : /^(?:dow|djia|the dow|s&p|vix|nikkei 225|russell 2000)$/.test(plain) ? { kind: 'share', symbol: share.symbol, name: share.name, count: null } : null;
      return count === null ? { kind: 'share', symbol: share.symbol, name: share.name, count } : null;
    }
    // "Apple price" could be the fruit: it has to say stock or share, or use the symbol
    if (shareSaid || PLAIN.test(plain) || (about && /^[a-z-]{3,5}$/.test(plain) && share.symbol.toLowerCase() === plain)) return { kind: 'share', symbol: share.symbol, name: share.name, count };
    return null;
  }
  if (shareSaid && about && plain.length >= 2 && /^[\w&.' -]+$/.test(plain) && !/^\d/.test(plain) && !NOT.test(plain) && !/\bstock\b.*\bstock\b/.test(s)) return { kind: 'find', text: plain, count };
  return null;
}

export interface Quote {
  name: string;
  symbol: string;
  currency: string;
  price: number;
  /** Where the change is measured from. */
  before: number | null;
  since: string;
  /** Unix seconds. */
  at: number;
  zone?: string | null;
  facts: [string, number | null, ('money' | 'count')?][];
  points: [number, number][];
}
type Market = { symbol: string; name: string; currency: string; exchange: string | null; zone: string | null; price: number; at: number; before: number | null; high: number | null; low: number | null; yearHigh: number | null; yearLow: number | null; volume: number | null; closes: number | null; points: [number, number][] };

export async function fetchShare(q: { symbol?: string; text?: string }, range: Range, signal: AbortSignal): Promise<Quote> {
  const r = await fetch(`/api/market?r=${range}&${q.symbol ? `s=${encodeURIComponent(q.symbol)}` : `q=${encodeURIComponent(q.text!)}`}`, { signal });
  if (r.status === 404) throw new RemoteError(`I can't find a company called “${q.text ?? q.symbol}” on the stock market.`);
  if (!r.ok) throw new RemoteError("Share prices aren't available right now. Try again in a minute.");
  const m = (await r.json()) as Market;
  const open = m.closes !== null && Date.now() / 1000 < m.closes && Date.now() / 1000 - m.at < 1800;
  return { ...m, since: open ? 'today' : 'on the last day of trading', facts: [['Day high', m.high], ['Day low', m.low], ['52-week high', m.yearHigh], ['52-week low', m.yearLow], ['Shares traded', m.volume, 'count'], ['Day before', range === '1D' ? m.before : null]], points: m.points };
}

const DAYS: Record<Range, number> = { '1D': 1, '1W': 7, '1M': 30, '1Y': 365, '5Y': 365, MAX: 365 };
type Coin = { id: string; name: string; symbol: string; current_price: number; market_cap: number; market_cap_rank: number; high_24h: number | null; low_24h: number | null; price_change_24h: number | null; total_volume: number; ath: number; last_updated: string };
const GECKO = 'https://api.coingecko.com/api/v3';
export const fetchCoins = (ids: string[], signal: AbortSignal) => getJson<Coin[]>(`${GECKO}/coins/markets?vs_currency=usd&ids=${ids.join(',')}`, signal);
export async function fetchCoin(id: string, signal: AbortSignal): Promise<Quote> {
  const [c] = await fetchCoins([id], signal);
  if (!c) throw new RemoteError("That coin isn't listed.");
  return { name: c.name, symbol: c.symbol.toUpperCase(), currency: 'USD', price: c.current_price, before: c.price_change_24h === null ? null : c.current_price - c.price_change_24h, since: 'in the last 24 hours', at: Date.parse(c.last_updated) / 1000, facts: [['24-hour high', c.high_24h], ['24-hour low', c.low_24h], ['Highest ever', c.ath], ['All of it is worth', c.market_cap, 'money'], ['Traded in a day', c.total_volume, 'money'], ['Rank by size', c.market_cap_rank, 'count']], points: [] };
}
export async function fetchCoinHistory(id: string, range: Range, signal: AbortSignal): Promise<[number, number][]> {
  const r = await getJson<{ prices: [number, number][] }>(`${GECKO}/coins/${id}/market_chart?vs_currency=usd&days=${DAYS[range]}`, signal);
  const every = Math.max(1, Math.ceil(r.prices.length / 200));
  return r.prices.filter((_, i) => i % every === 0 || i === r.prices.length - 1).map(([t, v]) => [t / 1000, v]);
}

/** "$1,234.50", "$0.0000123", "$1.2T" when it's huge. */
export function price(v: number, currency: string, locale: string): string {
  if (currency === 'GBp') return `${v.toLocaleString(locale, { maximumFractionDigits: 2 })}p`;
  if (!/^[A-Z]{3}$/.test(currency)) return v.toLocaleString(locale, { maximumFractionDigits: 2 });
  const o: Intl.NumberFormatOptions = { style: 'currency', currency };
  if (Math.abs(v) >= 1e7) return v.toLocaleString(locale, { ...o, notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 });
  return v.toLocaleString(locale, { ...o, ...(Math.abs(v) < 1 && Math.round(v * 100) / 100 !== v && { maximumSignificantDigits: 4 }) });
}
