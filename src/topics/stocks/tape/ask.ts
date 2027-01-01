const THING = '(?:stocks?|shares|portfolios?|holdings|investments|watch ?list)';
const ASKS = new RegExp(`^(?:(?:open |link |connect |show )?(?:my |the )?tape(?: app| portfolios?| stocks| watch ?list)?|(?:show |check |see )?my (?:stock )?${THING}(?: today| now| (?:on|in|from) tape)?|how(?:'s| is| are) my ${THING}(?: doing)?(?: today| now)?|portfolio|stock portfolio)$`);
/** "my stocks", "how's my portfolio doing?", "tape": the stocks page, starting with yours. */
export const asksTape = (input: string) => input.length < 60 && ASKS.test(input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' '));

export const TAPE = 'https://tape-sigma.vercel.app';
/** Opens TAPE on one share or coin. */
export const inTape = (symbol: string) => `${TAPE}/#sym=${encodeURIComponent(symbol)}`;
/** Coins that go by their usual letters there. */
const COINS = /^(?:BTC|ETH|SOL|XRP|DOGE|ADA|LTC|BNB|DOT|LINK|SHIB|AVAX|XMR|XLM|TRX|BCH)$/;
export const coinSymbol = (symbol: string) => (COINS.test(symbol.toUpperCase()) ? `${symbol.toUpperCase()}-USD` : null);
