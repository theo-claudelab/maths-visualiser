import { getJson, RemoteError } from './useRemote';

/** Reading the fact boxes at the side of Wikipedia articles, which come as markup. */

/** The text from `at` up to the braces that close the ones it starts with. */
function braces(s: string, at: number): string {
  let depth = 0;
  for (let i = at; i < s.length - 1; i++) {
    if (s.startsWith('{{', i)) {
      depth++;
      i++;
    } else if (s.startsWith('}}', i)) {
      i++;
      if (--depth === 0) return s.slice(at, i + 1);
    }
  }
  return s.slice(at);
}
/** Split on |, but not the ones inside links and other templates. */
function parts(s: string): string[] {
  const out = [''];
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i, i + 2);
    if (two === '{{' || two === '[[') depth++;
    else if (two === '}}' || two === ']]') depth--;
    else {
      if (s[i] === '|' && depth === 0) out.push('');
      else out[out.length - 1] += s[i];
      continue;
    }
    out[out.length - 1] += two;
    i++;
  }
  return out;
}
const withoutNotes = (s: string) =>
  s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '');

/** What each line of the box says, still as markup. */
export function infobox(wikitext: string): Record<string, string> {
  const clean = withoutNotes(wikitext);
  const at = clean.search(/\{\{\s*infobox/i);
  if (at < 0) return {};
  const box: Record<string, string> = {};
  for (const p of parts(braces(clean, at).slice(2, -2)).slice(1)) {
    const eq = p.indexOf('=');
    if (eq > 0 && p.slice(eq + 1).trim()) box[p.slice(0, eq).trim().toLowerCase().replace(/\s+/g, '_')] = p.slice(eq + 1).trim();
  }
  return box;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A template as plain text: dates, lengths and lists are kept, footnotes and the rest go. */
function template(t: string): string {
  const [name, ...rest] = parts(t.slice(2, -2)).map((x) => x.trim());
  const n = name.toLowerCase();
  const isNamed = (x: string) => /^[\w ]+=/.test(x);
  const args = rest.filter((x) => !isNamed(x));
  const named = Object.fromEntries(rest.filter(isNamed).map((x) => [x.slice(0, x.indexOf('=')).trim(), x.slice(x.indexOf('=') + 1).trim()]));
  if (/^(?:film date|start date|release date|start date and age)$/.test(n)) {
    const [y, m, d] = args;
    return [m && MONTHS[Number(m) - 1], d && `${Number(d)},`, y].filter(Boolean).join(' ');
  }
  if (/^(?:duration|runtime)$/.test(n)) return Object.keys(named).length ? [named.h, named.m ?? '0', (named.s ?? '0').padStart(2, '0')].filter(Boolean).join(':') : args.join(':');
  if (/^(?:plain ?list|unbulleted list|ubl|ubli|hlist|flat ?list|cslist)$/.test(n)) return `\n${(args.length ? args : rest).join('\n')}\n`;
  if (/^(?:us\$|usd)$/.test(n)) return `$${args[0] ?? ''}`;
  if (n === 'lang') return args[1] ?? '';
  if (/^(?:nowrap|nobr|small|ill|interlanguage link|abbr)$/.test(n)) return args[0] ?? '';
  return '';
}
/** A value from the box as plain text, one entry for each thing in a list. */
export function values(markup: string | undefined): string[] {
  if (!markup) return [];
  let s = withoutNotes(markup);
  // From the inside out, since templates hold other templates
  for (let i = 0; i < 12 && s.includes('{{'); i++) s = s.replace(/\{\{[^{}]*\}\}/g, template);
  return s
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<br[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((x) => x.replace(/^[*•\s]+/, '').replace(/\s+/g, ' ').replace(/\s*\(\s*\)/g, '').trim())
    .filter((x) => /[\p{L}\d]/u.test(x));
}

export interface Boxed {
  title: string;
  about: string | null;
  text: string;
  image: string | null;
  url: string;
  box: Record<string, string>;
}
type Page = { index: number; title: string; description?: string; extract?: string; fullurl: string; thumbnail?: { source: string }; revisions?: { slots: { main: { content: string } } }[] };

/** Articles with a certain kind of fact box, the one with the exact name first. */
export async function fetchBoxed(text: string, kind: string, signal: AbortSignal): Promise<Boxed[]> {
  const q = encodeURIComponent(`${text.replace(/["\\]/g, ' ')} hastemplate:"Infobox ${kind}"`);
  const r = await getJson<{ query?: { pages?: Page[] } }>(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&generator=search&gsrlimit=6&gsrsearch=${q}&prop=extracts|pageimages|revisions|info|description&inprop=url&exintro=1&explaintext=1&exsentences=3&exlimit=6&piprop=thumbnail&pithumbsize=480&rvprop=content&rvslots=main&rvsection=0`,
    signal,
  );
  const found = sortBoxed(
    (r.query?.pages ?? []).map((p) => ({ index: p.index, title: p.title, about: p.description ?? null, text: p.extract?.trim() ?? '', image: p.thumbnail?.source ?? null, url: p.fullurl, box: infobox(p.revisions?.[0]?.slots.main.content ?? '') })),
    text,
  );
  if (!found.length) throw new RemoteError(`Nothing found for “${text}”.`);
  return found;
}
/** "The Dark Knight (film)" → "dark knight". */
export const bare = (title: string) =>
  title
    .toLowerCase()
    .replace(/ \([^)]*\)$/, '')
    .replace(/^the /, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();
export const sortBoxed = (list: (Boxed & { index: number })[], text: string): Boxed[] =>
  [...list].sort((a, b) => Number(bare(b.title) === bare(text)) - Number(bare(a.title) === bare(text)) || a.index - b.index).map(({ index: _, ...b }) => b);
