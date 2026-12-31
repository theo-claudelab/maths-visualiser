import { uk } from '@/core/region';
import { storedList } from '@/core/stored';

export type Style = 'mla' | 'apa' | 'chicago' | 'harvard';
export type Source = 'website' | 'book' | 'article';
export const STYLES: Record<Style, string> = { mla: 'MLA', apa: 'APA', chicago: 'Chicago', harvard: 'Harvard' };
export const SOURCES: Record<Source, string> = { website: 'Website', book: 'Book', article: 'Journal article' };
/** Every style, with the one your school most likely uses first. */
export const styleOrder: Style[] = uk ? ['harvard', 'apa', 'mla', 'chicago'] : ['mla', 'apa', 'chicago', 'harvard'];

export interface Details {
  source: Source;
  /** As typed: "Jane Doe; John Smith". */
  authors: string;
  /** The author is an organization, so its name stays in order. */
  group: boolean;
  title: string;
  /** The website or journal it's in. */
  within: string;
  publisher: string;
  edition: string;
  date: string;
  volume: string;
  issue: string;
  pages: string;
  url: string;
  /** The day you read it, as YYYY-MM-DD. */
  read: string;
}
export const BLANK: Details = { source: 'website', authors: '', group: false, title: '', within: '', publisher: '', edition: '', date: '', volume: '', issue: '', pages: '', url: '', read: '' };
export interface Saved extends Details { id: string }
export const sources = storedList<Saved>('citations', []);

export interface CitationQuery { style: Style | null; source: Source | null }
export function readCitation(input: string): CitationQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').replace(/^(?:how (?:do i|do you|to) |help me |make (?:me )?|write |create )/, '').replace(/^(?:a|an|my) /, '');
  const style = (Object.keys(STYLES) as Style[]).find((k) => new RegExp(`\\b${k}\\b`).test(s)) ?? null;
  const source: Source | null = /\b(?:web ?(?:site|page)|site)\b/.test(s) ? 'website' : /\bbook\b/.test(s) ? 'book' : /\b(?:article|journal|paper)\b/.test(s) ? 'article' : null;
  const rest = s.replace(/\b(?:mla|apa|chicago|harvard)\b/g, '').replace(/\s+/g, ' ').trim();
  if (rest === 'reference' && !style) return null;
  const thing = '(?:a |an |the )?(?:web ?(?:site|page)|site|book|(?:journal |news )?article|journal|paper|source)s?';
  const kind = '(?:(?:style|format) )?(?:citations?|references?|bibliography|works cited)(?: (?:generator|maker|page|list|format|style))?';
  if (new RegExp(`^(?:(?:cite|reference) ${thing}(?: in| using| for)?(?: (?:style|format))?|${kind}(?: (?:for|of) ${thing})?(?: in(?: (?:style|format))?)?|${thing} ${kind}(?: in)?)$`).test(rest)) return { style, source };
  // The style by itself could be anything, except these
  return style && (/^(?:style|format|referencing)$/.test(rest) || (!rest && (style === 'mla' || style === 'apa'))) ? { style, source } : null;
}

// ─── The pieces ─────────────────────────────────────────────────────────────

interface Name { first: string; last: string }
const TAIL = /^(?:jr|sr|ii|iii|iv)\.?$/i;
const LEAD = /^(?:van|von|de|da|di|del|della|der|den|la|le|du|dos|bin|ibn|al|st\.?)$/i;
export function readNames(s: string): Name[] {
  // "Doe, Jane" has a comma of its own, so names are split on ; & "and" and new lines
  let parts = s.split(/\s*(?:;|\n|&|\band\b)\s*/i).map((k) => k.trim().replace(/,$/, '')).filter(Boolean);
  // "Jane Doe, John Smith" is two people; "Doe, Jane" is one
  parts = parts.flatMap((p) => { const c = p.split(/\s*,\s*/); return c.length > 1 && c.every((k) => /\s/.test(k)) ? c : [p]; });
  return parts.map((p) => {
    const [last, first] = p.split(/\s*,\s*/);
    if (first) return { first, last };
    const w = p.split(/\s+/);
    if (w.length === 1) return { first: '', last: p };
    let at = w.length - 1;
    const tail = TAIL.test(w[at]) && at > 1 ? ` ${w[at--]}` : '';
    while (at > 1 && LEAD.test(w[at - 1])) at--;
    return { first: w.slice(0, at).join(' '), last: w.slice(at, tail ? -1 : undefined).join(' ') + tail };
  });
}
const initials = (n: Name) => n.first.split(/[\s.]+/).filter(Boolean).map((w) => w.split('-').map((k) => `${k[0].toUpperCase()}.`).join('-')).join(' ');
const back = (n: Name) => (n.first ? `${n.last}, ${n.first}` : n.last);
const front = (n: Name) => (n.first ? `${n.first} ${n.last}` : n.last);
const short = (n: Name) => (n.first ? `${n.last}, ${initials(n)}` : n.last);
const all = (xs: string[], and: string, comma = true) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${xs.length > 2 || comma ? ',' : ''} ${and} ${xs[xs.length - 1]}`);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MLA_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
interface When { y: string; m: number | null; d: number | null }
/** "2024", "March 2024", "3 March 2024", "2024-03-03" or 3/3/2024 (month first in America). */
export function readDate(s: string): When | null {
  const t = s.trim();
  const y = /\b(\d{4})\b/.exec(t)?.[1];
  if (!y) return null;
  const good = (m: number, d: number | null): When => (m >= 1 && m <= 12 ? { y, m: m - 1, d: d && d <= 31 ? d : null } : { y, m: null, d: null });
  let m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(t);
  if (m) return good(Number(m[2]), m[3] ? Number(m[3]) : null);
  m = /^(\d{1,2})[/.](\d{1,2})[/.]\d{4}$/.exec(t);
  if (m) { const [a, b] = uk ? [m[2], m[1]] : [m[1], m[2]]; return good(Number(a), Number(b)); }
  const word = /[a-z]{3,}/i.exec(t)?.[0].toLowerCase();
  const at = word ? MONTHS.findIndex((k) => k.toLowerCase().startsWith(word.slice(0, 3))) : -1;
  if (at < 0) return { y, m: null, d: null };
  const d = /\b(\d{1,2})(?:st|nd|rd|th)?\b(?!\d)/.exec(t.replace(y, ''))?.[1];
  return { y, m: at, d: d ? Number(d) : null };
}
const dayFirst = (w: When, months = MONTHS) => [w.d, w.m !== null && months[w.m], w.y].filter(Boolean).join(' ');
const monthFirst = (w: When) => (w.m === null ? w.y : `${MONTHS[w.m]} ${w.d ? `${w.d}, ` : ''}${w.y}`);
const ordinal = (s: string) => { const n = /^\d+$/.exec(s.trim())?.[0]; return n ? `${n}${['th', 'st', 'nd', 'rd'][Number(n) % 100 > 10 && Number(n) % 100 < 14 ? 0 : Number(n) % 10] ?? 'th'}` : s.trim().replace(/\s*(?:edition|ed\.?|edn\.?)$/i, ''); };

/** Slanted parts are wrapped in these, which nobody types. */
const [ON, OFF] = ['\u0001', '\u0002'];
const it = (s: string) => (s ? ON + s + OFF : '');
export interface Piece { text: string; italic: boolean }
export const pieces = (s: string): Piece[] => s.split(/(\u0001[^\u0002]*\u0002)/).filter(Boolean).map((k) => (k[0] === ON ? { text: k.slice(1, -1), italic: true } : { text: k, italic: false }));
export const plain = (s: string) => s.replace(/[\u0001\u0002]/g, '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const html = (s: string) => pieces(s).map((p) => (p.italic ? `<i>${esc(p.text)}</i>` : esc(p.text))).join('');

/** Ends with a full stop, unless it already ends with something. */
const stop = (s: string) => (!s ? '' : /[.?!][\u0002”"'’]*$/.test(s) ? s : `${s}.`);
const quoted = (s: string, end: string) => (/[?!]$/.test(s) ? `“${s}”` : `“${s}${end}”`);
const join = (...xs: (string | false | null)[]) => xs.filter(Boolean).join(' ');
const link = (u: string) => { const t = u.trim(); return /^10\.\d{4,}\//.test(t) ? `https://doi.org/${t}` : t && !/^https?:\/\//i.test(t) ? `https://${t.replace(/^doi:\s*/i, 'doi.org/')}` : t; };
const range = (s: string) => s.trim().replace(/^pp?\.?\s*/i, '').replace(/\s*[-–—]\s*/g, '–');

export interface Citation {
  /** For the list at the end. */
  full: string;
  /** For the sentence itself: a note in Chicago, parentheses in the rest. */
  inText: string;
  /** What the list is sorted by. */
  sort: string;
}
export function cite(d: Details, style: Style): Citation {
  const title = d.title.trim() || 'Title';
  const names = d.group && d.authors.trim() ? [{ first: '', last: d.authors.trim() }] : readNames(d.authors);
  const when = readDate(d.date);
  const read = readDate(d.read);
  const [within, publisher, url, pages] = [d.within.trim(), d.publisher.trim(), link(d.url), range(d.pages)];
  const edition = d.edition.trim() && !/^(?:1|1st|first)$/i.test(d.edition.trim()) ? ordinal(d.edition) : '';
  const [vol, no] = [d.volume.trim(), d.issue.trim()];
  const book = d.source === 'book';
  const paper = d.source === 'article';
  const last = names.map((n) => n.last);
  const sort = (names[0] ? back(names[0]) : title.replace(/^(?:the|an?) /i, '')).toLowerCase();
  const few = title.split(/\s+/).slice(0, 4).join(' ').replace(/[:,.;]$/, '');
  const page = pages.split('–')[0];

  if (style === 'mla') {
    const by = names.length > 2 ? `${back(names[0])}, et al.` : all([back(names[0] ?? { first: '', last: '' }), ...names.slice(1).map(front)], 'and');
    const site = url.replace(/^https?:\/\/(?!doi\.org)/, '');
    const parts = book
      ? [edition && `${edition} ed.`, publisher, when?.y]
      : paper
        ? [it(within), vol && `vol. ${vol}`, no && `no. ${no}`, when && dayFirst(when, MLA_MONTHS), pages && `${/–/.test(pages) ? 'pp.' : 'p.'} ${pages.replace('–', '-')}`, site]
        : [it(within), publisher !== within && publisher, when && dayFirst(when, MLA_MONTHS), site];
    const tail = parts.filter(Boolean).join(', ');
    return {
      full: join(names.length > 0 && stop(by), book ? stop(it(title)) : quoted(title, '.'), stop(tail), !book && read && `Accessed ${dayFirst(read, MLA_MONTHS)}.`),
      inText: `(${last.length > 2 ? `${last[0]} et al.` : last.length ? last.join(' and ') : book ? it(few) : `“${few}”`}${page && !book ? ` ${page}` : book ? ` ${page || '12'}` : ''})`,
      sort,
    };
  }
  if (style === 'apa' || style === 'harvard') {
    const apa = style === 'apa';
    const s = names.map(short);
    const by = apa ? (s.length > 20 ? `${s.slice(0, 19).join(', ')}, . . . ${s[s.length - 1]}` : all(s, '&')) : s.length > 3 ? `${s[0]} ${it('et al.')}` : all(s, 'and', false).replace(/,( and )/, '$1');
    const y = when?.y ?? (apa ? 'n.d.' : 'no date');
    const who = last.length > (apa ? 2 : 3) ? `${last[0]} ${apa ? 'et al.' : it('et al.')}` : all(last, apa ? '&' : 'and', false).replace(/,( and )/, '$1');
    const inText = `(${who || (d.source === 'website' && !apa ? it(few) : book || d.source === 'website' ? it(few) : apa ? `“${few}”` : `‘${few}’`)}, ${y})`;
    if (apa) {
      const date = `(${d.source === 'website' && when && when.m !== null ? `${when.y}, ${MONTHS[when.m]}${when.d ? ` ${when.d}` : ''}` : y}).`;
      const name = book ? stop(it(title) + (edition ? ` (${edition} ed.)` : '')) : paper ? stop(title) : stop(it(title));
      const rest = book ? join(stop(publisher), url) : paper ? join(stop([it(within), (vol || no) && `${it(vol)}${no ? `(${no})` : ''}`, pages].filter(Boolean).join(', ')), url) : join(within && within !== last[0] && stop(within), url);
      return { full: names.length ? join(stop(by), date, name, rest) : join(name, date, rest), inText, sort };
    }
    const seen = url && `Available at: ${url}${read && !/doi\.org/.test(url) ? ` (Accessed: ${dayFirst(read)})` : ''}`;
    const name = paper ? `‘${title}’` : it(title);
    const head = names.length ? `${by} (${y}) ${name}` : `${name} (${y})`;
    const rest = book ? join(stop(head), edition && `${edition} edn.`, stop(publisher), seen && stop(seen)) : paper ? join(stop([head, it(within), (vol || no) && `${vol}${no ? `(${no})` : ''}`, pages && `${/–/.test(pages) ? 'pp.' : 'p.'} ${pages}`].filter(Boolean).join(', ')), seen && stop(seen)) : join(stop(head), within && within !== last[0] && stop(within), seen && stop(seen));
    return { full: rest, inText, sort };
  }
  const by = names.length > 6 ? `${all([back(names[0]), ...names.slice(1, 3).map(front)], 'and').replace(/,? and /, ', ')}, et al.` : all([back(names[0] ?? { first: '', last: '' }), ...names.slice(1).map(front)], 'and');
  const noteBy = names.length > 2 ? `${front(names[0])} et al.` : names.map(front).join(' and ');
  const start = names.length > 0 && stop(by);
  const lead = noteBy ? `${noteBy}, ` : '';
  if (book) return { full: join(start, stop(it(title)), edition && `${edition} ed.`, stop([publisher, when?.y].filter(Boolean).join(', '))), inText: `${lead}${it(title)}${edition ? `, ${edition} ed.` : ''} (${[publisher, when?.y].filter(Boolean).join(', ')}), ${page || '12'}.`, sort };
  if (paper) {
    const where = `${it(within)}${vol ? ` ${vol}` : ''}${no ? `, no. ${no}` : ''}${when ? ` (${when.y})` : ''}`;
    return { full: join(start, quoted(title, '.'), stop(where + (pages ? `: ${pages}` : '')), url && stop(url)), inText: `${lead}${quoted(title, ',')} ${where}${page ? `: ${page}` : ''}${url ? `, ${url}` : ''}.`, sort };
  }
  const date = when ? monthFirst(when) : read ? `Accessed ${monthFirst(read)}` : '';
  return { full: join(start, quoted(title, '.'), stop(within), stop(date), url && stop(url)), inText: `${lead}${quoted(title, ',')} ${[within, when ? date : date.replace('Accessed', 'accessed'), url].filter(Boolean).join(', ')}.`, sort };
}
export const listName: Record<Style, string> = { mla: 'Works Cited', apa: 'References', chicago: 'Bibliography', harvard: 'Reference list' };
/** Reminders that depend on your title, which can't safely be changed for you. */
export const titleNote: Record<Style, string> = {
  mla: 'Capitalize the main words in titles, like “The Rise of the Novel”.',
  apa: 'APA titles only capitalize the first word, the first word after a colon, and names, like “The rise of the novel”. (Journal names keep their capitals.)',
  chicago: 'Capitalize the main words in titles. The note goes at the bottom of the page; the full entry goes in the bibliography.',
  harvard: "Harvard has no single official version. This follows Cite Them Right; check it against your school's guide.",
};
