import { uk } from '@/core/region';
import { findTeams } from '@/topics/sports/logic/sports';
import { readStocks } from '@/topics/stocks/logic/stocks';
import { coinSymbol } from '@/topics/stocks/tape/ask';

/** What was asked for, before anything's been looked up: a company's symbol, today's price, where a place is. */
export type Wanted =
  /** `symbol` is null for a company that has to be found by name. `way` is null for "hits": it depends on today's price. */
  | { kind: 'price'; symbol: string | null; name: string; way: 'above' | 'below' | null; at: number }
  | { kind: 'move'; symbol: string | null; name: string; way: 'up' | 'down' | 'either'; by: number }
  | { kind: 'game'; team: string; name: string; when: 'start' | 'end'; every: boolean }
  | { kind: 'sky'; place: string | null; what: 'rain' | 'snow' | 'hot' | 'cold'; at: number | null; f: boolean; tomorrow: boolean };
/** `list`: your alerts. `part`: asking to be told about something that isn't clear yet. */
export type AlertQuery = { kind: 'list' } | { kind: 'part'; text: string } | { kind: 'new'; wanted: Wanted };

const START = /^(?:please |can you |could you )?(?:(?:tell|alert|notify|message|ping|warn|text) me(?: know)?|let me know|(?:set |make |create |add )?(?:an? |new )?(?:price )?alert(?: me)?)(?: (?:when|whenever|if|once|as soon as|every time|for)\b)(.*)$/;
const LIST = /^(?:(?:my |show (?:me )?my |see my |all my |new |set (?:an? |up )?|make an? |create an? )?(?:price )?alerts?|(?:my |turn on |set up )?notifications)$/;

const number = (s: string) => Number(s.replace(/,/g, '').replace(/[km]$/, '')) * (s.endsWith('k') ? 1e3 : s.endsWith('m') ? 1e6 : 1);
function asset(text: string): { symbol: string | null; name: string } | null {
  const t = text.replace(/^(?:the )?(?:price of |value of )/, '').replace(/(?:'s)? (?:stock|shares?|price|stock price|share price)$/, '').replace(/^the /, '').trim();
  if (!t) return null;
  const r = readStocks(`${t} price`) ?? readStocks(`${t} stock`);
  if (r?.kind === 'coin') return { symbol: coinSymbol(r.symbol), name: r.name };
  if (r?.kind === 'share') return { symbol: r.symbol, name: r.name };
  const share = readStocks(`${t} stock`);
  return share?.kind === 'share' ? { symbol: share.symbol, name: share.name } : share?.kind === 'find' ? { symbol: null, name: share.text } : null;
}

export function readAlert(input: string, now = new Date()): AlertQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/’/g, "'").replace(/\s+/g, ' ');
  if (s.length > 120) return null;
  if (LIST.test(s)) return { kind: 'list' };
  const m = START.exec(s);
  if (!m) return null;
  const t = m[1].trim();
  const wanted = readWanted(t, /\b(?:every time|whenever)\b/.test(s), now);
  return wanted ? { kind: 'new', wanted } : { kind: 'part', text: t };
}

function readWanted(text: string, every: boolean, now: Date): Wanted | null {
  return sky(text) ?? price(text) ?? game(text, every, now);
}
function price(t: string): Wanted | null {
  let m = /^(.+?) (?:(hits?|reaches|gets to|is at|is)|((?:goes|gets|rises|climbs|jumps|is|moves) (?:above|over|past|up to|higher than)|passes|tops|beats)|((?:goes|gets|falls|drops|dips|is|sinks|moves) (?:below|under|down to|to|beneath|lower than))) (?:us)?[$£€]?(\d[\d,]*(?:\.\d+)?[km]?)(?: dollars| bucks| usd| pounds)?$/.exec(t);
  if (m) {
    const a = asset(m[1]);
    return a && { kind: 'price', ...a, way: m[3] ? 'above' : m[4] ? 'below' : null, at: number(m[5]) };
  }
  m = /^(.+?) (?:(moves|changes|swings)|(rises|jumps|climbs|gains|goes up|is up|gets up)|(falls|drops|dips|loses|goes down|is down|crashes))(?: by)?(?: more than| over)? (\d+(?:\.\d+)?) ?(?:%|percent)(?: (?:in a day|today))?$/.exec(t);
  const a = m && asset(m[1]);
  return m && a ? { kind: 'move', ...a, way: m[3] ? 'up' : m[4] ? 'down' : 'either', by: Number(m[5]) } : null;
}
function game(t: string, every: boolean, now: Date): Wanted | null {
  const m = /^(?:the )?(.+?)(?:'s?)?(?: next)?(?:(?: (?:game|match))?(?: is)? (starts?|starting|kicks? off|tips? off|begins?|on|is on|about to start|plays?|are (?:on|playing))|(?: (?:game|match))?(?: is)? (wins?|loses?|ends?|over|finish(?:es)?|score(?: is final)?|final score|results?|are done))(?: next)?$/.exec(t);
  if (!m) return null;
  const [team] = findTeams(m[1], now.getMonth());
  return team ? { kind: 'game', team: team.id, name: team.name, when: m[2] ? 'start' : 'end', every } : null;
}
function sky(t: string): Wanted | null {
  let tomorrow = false;
  let place: string | null = null;
  let s = t.replace(/ (?:tomorrow|today|tonight)\b/, (w) => ((tomorrow = w !== ' today' && w !== ' tonight'), ''));
  s = s.replace(/ (?:in|at) ([a-z][a-z .'-]{1,40})$/, (_, p: string) => ((place = p.trim()), ''));
  const base = { place, tomorrow, f: !uk };
  const it = "(?:it(?:'ll|'s| will| is|'s going to| is going to| looks like)?|there(?:'s| is|'ll be| will be)(?: going to be)?)";
  const m = new RegExp(`^(?:${it} )?(?:going to |likely to |be |be going to )*(rain|snow)(?:s|y|ing)?$`).exec(s);
  if (m) return { kind: 'sky', what: m[1] as 'rain' | 'snow', at: null, ...base };
  if (new RegExp(`^${it} (?:going to |be |get |gets |goes |drop |drops )*(?:below )?(?:freezing|freezes?)$`).test(s)) return { kind: 'sky', what: 'cold', at: 0, ...base };
  const d = new RegExp(`^(?:${it}|the temperature) (?:going to |be |get |gets |go |goes |fall |falls |drop |drops |hit |hits |reach |reaches |is )*(above|over|hotter than|warmer than|below|under|colder than|to)? ?(-?\\d{1,3})(?: ?(?:°|degrees))? ?(f|c|fahrenheit|celsius)?$`).exec(s);
  if (!d) return null;
  const f = d[3] ? d[3][0] === 'f' : !uk;
  const at = f ? ((Number(d[2]) - 32) * 5) / 9 : Number(d[2]);
  const cold = d[1] ? /below|under|colder/.test(d[1]) || (d[1] === 'to' && /drop|fall/.test(s)) : at < 10;
  return at > -90 && at < 70 ? { kind: 'sky', what: cold ? 'cold' : 'hot', at, ...base, f } : null;
}
