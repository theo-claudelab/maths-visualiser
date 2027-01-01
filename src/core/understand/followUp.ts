import { route } from '../router';
import type { TopicModule } from '../topic';
import { plain } from './words';

const LEAD = /^(?:(?:ok|okay|so|now|then|and|hm+|oh|alright)[, ]+)*(?:what about|how about|what if(?: it'?s| it is| it was| i use)?|how's about|same(?: thing)? (?:for|in|with|but|on)|(?:and|but)(?: for| in| on| with| at)?|now(?: for| in| do| with)|or)\s+(.+)$/i;
/** What a follow-up is about ("what about tomorrow?" → "tomorrow"), or null if it isn't one. */
export function followsOn(input: string): string | null {
  const m = LEAD.exec(input.trim().replace(/[?!.]+$/, ''));
  return m ? m[1].trim() : null;
}
/** Whether this could still turn into one, so the question before it is kept in mind. */
export const maybeFollowsOn = (input: string) => {
  const s = input.trim().toLowerCase();
  return !!followsOn(input) || ['what about ', 'how about ', 'what if ', 'and ', 'same for ', 'ok what about '].some((l) => l.startsWith(s) || s.startsWith(l));
};

const DAY = /\b(?:today|tonight|tomorrow|yesterday|this weekend|(?:next |last |this |on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:next|last|this) (?:week|month|year))\b/i;
const PREP = /^(in|for|of|to|at|until|on|near|from|by|into|with)\s+(.+)$/i;
const same = (a: unknown, b: unknown) => written(a) === written(b);
const written = (x: unknown) => JSON.stringify(x, (_, v: unknown) => (typeof v === 'bigint' ? `${v}n` : v));

/** The question before, with the new part put in where it belongs: "weather in Paris" + "tomorrow". */
function swaps(before: string, part: string): string[] {
  const out: string[] = [];
  const q = before.trim().replace(/[?!.]+$/, '');
  const prep = PREP.exec(part);
  const bare = prep ? prep[2] : part;
  if (DAY.test(part) && part.replace(DAY, '').trim().length < 4) {
    if (DAY.test(q)) out.push(q.replace(DAY, part));
    out.push(`${q} ${part}`);
  }
  // A number takes the place of one written the same way: a percentage for a percentage, money for money
  const number = /^([$£€])?(\d[\d,.]*)\s?(%|[a-z°]+)?(?: (.+))?$/i.exec(bare);
  if (number) {
    const [, sign, , unit] = number;
    const spots = [...q.matchAll(/([$£€])?(\d[\d,]*(?:\.\d+)?)(\s?%|\s?[a-z°]+)?/gi)];
    const like = spots.filter((m) => (unit === '%' ? m[3]?.trim() === '%' : sign ? m[1] : m[3]?.trim() !== '%'));
    for (const m of [...like, ...spots]) {
      const end = m.index + m[0].length;
      if (unit || !m[3]) out.push(q.slice(0, m.index) + bare + q.slice(end));
      // Just the number: what it was counting stays
      if (!unit) out.push(q.slice(0, m.index) + (sign ?? m[1] ?? '') + number[2] + (m[3] ?? '') + q.slice(end));
    }
  }
  // "in euros", after something that had an "in"
  const day = DAY.exec(q)?.[0];
  const tail = day && q.endsWith(day) ? ` ${day}` : '';
  const main = tail ? q.slice(0, -tail.length).trim() : q;
  if (prep) {
    const at = main.toLowerCase().lastIndexOf(` ${prep[1].toLowerCase()} `);
    if (at >= 0) out.push(`${main.slice(0, at)} ${part}${tail}`);
    out.push(`${main} ${part}${tail}`, `${main.replace(/ (?:in|to|into|as) .+$/i, '')} ${part}${tail}`);
  }
  // Otherwise it replaces what the question was about: whatever follows the last little word, then more and more of it
  const words = main.split(' ');
  for (let i = words.length - 1; i > 0; i--) if (/^(?:in|for|of|to|at|until|on|near|between|as|into|is|define|about|like)$/i.test(words[i - 1])) out.push([...words.slice(0, i), bare].join(' ') + tail);
  for (let i = words.length - 1; i > 0; i--) out.push([...words.slice(0, i), bare].join(' ') + tail);
  // "Paris weather" → "London weather"
  for (let i = 1; i < words.length; i++) out.push([bare, ...words.slice(i)].join(' ') + tail);
  return out;
}

/** A follow-up written out as a whole question, going by the one before it. Null if it doesn't make sense after that. */
export function followUp(part: string, before: string, topics: TopicModule[]): string | null {
  const was = route(before, topics);
  if (was.kind !== 'match') return null;
  // A whole question of its own ("and the moon phase"), rather than a new place or number for the last one
  const alone = part.includes(' ') ? route(plain(part), topics) : was;
  if (alone.kind === 'match' && alone.module !== was.module && alone.module.id !== 'lookup' && (alone.module.id !== 'weather' || /weather|forecast/i.test(part))) return null;
  for (const text of new Set([part, plain(part)]))
    for (const q of [...new Set(swaps(before, text))].slice(0, 40)) {
      const r = route(q, topics);
      if (r.kind === 'match' && r.module === was.module && !same(r.problem, was.problem)) return q;
    }
  return null;
}
