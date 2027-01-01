import { by } from '@/core/region';
import { MONARCHS, PRESIDENTS, TIMELINES } from './data';

export interface Moment { from: number; to: number | null; what: string; more: string }
export interface Leader { number: number; name: string; from: number; to: number | null; side: string; more: string }
export type TimelineQuery = { kind: 'timeline'; id: string } | { kind: 'leaders'; of: 'presidents' | 'monarchs'; who: Leader | null };

export const eventsOf = (id: string): Moment[] => TIMELINES[id].events.trim().split('\n').map((r) => { const [when, what, more] = r.split('|'); const m = /^(-?\d+)(?:-(\d+))?$/.exec(when)!; return { from: Number(m[1]), to: m[2] ? Number(m[2]) : null, what, more }; });
const read = (s: string): Leader[] => s.trim().split('\n').map((r) => { const [n, name, from, to, side, more] = r.split('|'); return { number: Number(n), name, from: Number(from), to: to ? Number(to) : null, side, more }; });
export const LEADERS = { presidents: read(PRESIDENTS), monarchs: read(MONARCHS) };
export const yearText = (y: number) => (y < 0 ? `${-y} BC` : String(y));

const plain = (s: string) => s.toLowerCase().replace(/[.']/g, '').replace(/\s+/g, ' ');
const WORDS = 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ');
export function readTimeline(input: string): TimelineQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!]+$/, '').replace(/\s+/g, ' ');
  // "Timeline of…" is what makes it one, since the names alone are things to look up
  const t = /^(?:timeline (?:of |for )?|history of |events (?:of|in) |key events (?:of|in) )(?:the )?(.+)$/.exec(s)?.[1] ?? /^(.+) timeline$/.exec(s)?.[1];
  if (t) {
    if (/^(?:us |american )?presidents?$/.test(t)) return { kind: 'leaders', of: 'presidents', who: null };
    if (/^(?:british |english )?(?:monarchs?|kings? and queens?)$/.test(t)) return { kind: 'leaders', of: 'monarchs', who: null };
    const id = Object.keys(TIMELINES).find((k) => TIMELINES[k].names.test(t) || (k === 'computers' && /^history of/.test(s) && TIMELINES[k].names.test(s)));
    if (id && !(/^history of/.test(s) && !['computers', 'space'].includes(id))) return { kind: 'timeline', id };
    return null;
  }
  if (/^(?:list of |all (?:the )?)?(?:us |american |united states )?presidents(?: of the (?:united states|us|usa))?(?: in order| list)?$/.test(s)) return { kind: 'leaders', of: 'presidents', who: null };
  if (/^(?:list of |all (?:the )?)?(?:(?:british|english|uk) )?(?:monarchs|kings and queens|royal family tree)(?: of (?:england|britain|the uk|great britain))?(?: in order| list)?$/.test(s)) return { kind: 'leaders', of: 'monarchs', who: null };
  const nth = /^(?:who (?:was|is) )?(?:the )?(\d+)(?:st|nd|rd|th) (?:us |american )?president(?: of the (?:united states|us|usa))?$/.exec(s) ?? new RegExp(`^(?:who (?:was|is) )?(?:the )?(${WORDS.slice(1).join('|')}) (?:us |american )?president(?: of the (?:united states|us|usa))?$`).exec(s);
  if (nth) {
    const n = Number(nth[1]) || WORDS.indexOf(nth[1]) + 1;
    const who = LEADERS.presidents[n - 1];
    return who ? { kind: 'leaders', of: 'presidents', who } : null;
  }
  const inYear = /^who was (?:the )?(?:us |american )?(president|king|queen|monarch)(?: of (?:england|britain|the us|the usa|the united states))? in (\d{4})$/.exec(s);
  if (inYear) {
    const of = inYear[1] === 'president' ? 'presidents' : 'monarchs';
    const who = LEADERS[of].filter((l) => l.from <= Number(inYear[2]) && (l.to ?? 9999) >= Number(inYear[2])).at(-1);
    return who ? { kind: 'leaders', of, who } : null;
  }
  const when = /^(?:when was|what years? was) (.+?) (president|king|queen)$/.exec(s) ?? /^(president|king|queen) (.+)$/.exec(s);
  if (when) {
    const title = /^(?:president|king|queen)$/.test(when[2]) ? when[2] : when[1];
    const name = plain(title === when[2] ? when[1] : when[2]);
    const all = LEADERS[title === 'president' ? 'presidents' : 'monarchs'];
    const who = all.find((l) => plain(l.name) === name) ?? all.find((l) => plain(l.name).split(' ').at(-1) === name);
    return who ? { kind: 'leaders', of: title === 'president' ? 'presidents' : 'monarchs', who } : null;
  }
  return null;
}
export const EXAMPLES = by(['world war 2 timeline', 'civil war timeline', 'list of presidents', '16th president', 'space race timeline', 'who was president in 1969', 'kings and queens of England'], ['world war 2 timeline', 'tudor timeline', 'kings and queens of England', 'who was king in 1605', 'space race timeline', 'industrial revolution timeline', 'list of presidents']);
