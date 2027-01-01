import { CalcError, calculate } from '@/topics/calculator/logic/calculate';

/**
 * An add-on is a small description of some answers, written as JSON. It's only ever read, never run: it can fill in
 * words, do sums, show what another site's data says, link to a page, or show a page in a closed-off frame.
 */
export interface AddOn {
  name: string;
  icon: string;
  about: string;
  by?: string;
  examples: string[];
  answers: Answer[];
}
export interface Answer {
  /** What to type, with {blanks}: "dog age {years:number}". */
  when: string[];
  /** Where to get data from, which then fills in {data.…}. */
  ask?: string;
  title?: string;
  value?: string;
  note?: string;
  facts?: [string, string][];
  image?: string;
  /** A page to offer a button for, or to show inside the answer. */
  open?: string;
  button?: string;
  page?: string;
}
export type Values = Record<string, string>;
export class AddOnError extends Error {}

const no = (m: string): never => { throw new AddOnError(m); };
function text(x: unknown, what: string, most: number, need = false): string | undefined {
  if (x === undefined || x === null || x === '') return need ? no(`It needs ${what}.`) : undefined;
  return typeof x === 'string' && x.length <= most ? x.trim() : no(`There's something wrong with ${what}.`);
}
/** An https address whose site is fixed: blanks can only come after it, so what you type can't choose where it goes. */
function address(x: unknown, what: string): string | undefined {
  const s = text(x, what, 600);
  if (!s) return undefined;
  const m = /^https:\/\/([^/?#{}\s]+)(?:[/?#]|$)/.exec(s);
  if (!m || /[@\\]/.test(m[1])) return no(`${what[0].toUpperCase()}${what.slice(1)} has to start with https:// and the name of a site.`);
  return s;
}
export const siteOf = (url: string) => /^https:\/\/([^/?#]+)/.exec(url)?.[1] ?? '';
const BLANK = /\{([a-z][a-z0-9_]{0,19})(?::(number|word))?\}/gi;

export function readAddOn(x: unknown): AddOn {
  const a = x as Record<string, unknown> | null;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return no("That isn't an add-on.");
  const answers = Array.isArray(a.answers) && a.answers.length > 0 && a.answers.length <= 12 ? a.answers : no('It needs between 1 and 12 answers.');
  const out: AddOn = {
    name: text(a.name, 'a name', 40, true)!,
    icon: [...(text(a.icon, 'the icon', 16) ?? '🧩')].slice(0, 4).join(''),
    about: text(a.about, 'what it does', 160) ?? '',
    by: text(a.by, 'who made it', 40),
    examples: [],
    answers: (answers as Record<string, unknown>[]).map((r) => {
      const when = (Array.isArray(r?.when) ? r.when : [r?.when]).map((w) => text(w, 'what to type', 80, true)!);
      if (!when.length || when.length > 10) no('Each answer needs between 1 and 10 things to type.');
      for (const w of when) {
        const words = w.replace(BLANK, ' ');
        if (/[{}]/.test(words)) no(`I can't read the blanks in “${w}”.`);
        // Otherwise it would answer everything, and see everything that's typed
        if (!/[\p{L}\p{N}]{3,}/u.test(words)) no(`“${w}” needs a word of its own, at least 3 letters long.`);
      }
      const facts = r.facts === undefined ? undefined : Array.isArray(r.facts) && r.facts.length <= 12 ? r.facts.map((f): [string, string] => (Array.isArray(f) && f.length === 2 ? [text(f[0], 'a fact', 60, true)!, text(f[1], 'a fact', 300, true)!] : no("I can't read the facts."))) : no("I can't read the facts.");
      const answer: Answer = {
        when, facts,
        ask: address(r.ask, 'the address for data'),
        title: text(r.title, 'the title', 200), value: text(r.value, 'the answer', 400), note: text(r.note, 'the note', 600),
        image: text(r.image, 'the picture', 600), open: address(r.open, 'the link'), button: text(r.button, 'the button', 40), page: address(r.page, 'the page'),
      };
      if (!answer.value && !answer.facts && !answer.image && !answer.open && !answer.page) no('Each answer needs something to show.');
      return JSON.parse(JSON.stringify(answer)) as Answer;
    }),
  };
  const examples = (Array.isArray(a.examples) ? a.examples : []).slice(0, 6).map((e) => text(e, 'an example', 80, true)!);
  out.examples = examples.filter((e) => match(out, e));
  return out;
}

const made = new Map<string, { re: RegExp; names: string[] }>();
function pattern(when: string) {
  let p = made.get(when);
  if (!p) {
    const names: string[] = [];
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    let [re, at] = ['', 0];
    for (const m of when.matchAll(BLANK)) {
      re += esc(when.slice(at, m.index)) + (m[2] === 'number' ? '\\$?(-?\\d[\\d,]*(?:\\.\\d+)?)' : m[2] === 'word' ? '(\\S+)' : '(.+?)');
      names.push(m[1].toLowerCase());
      at = m.index + m[0].length;
    }
    p = { re: new RegExp(`^${re}${esc(when.slice(at))}[?!.]*$`, 'iu'), names };
    made.set(when, p);
  }
  return p;
}
export function match(a: AddOn, input: string): { answer: number; values: Values } | null {
  const s = input.trim().replace(/\s+/g, ' ');
  if (!s || s.length > 200) return null;
  for (const [answer, r] of a.answers.entries())
    for (const w of r.when) {
      const { re, names } = pattern(w);
      const m = re.exec(s);
      if (m) return { answer, values: Object.fromEntries(names.map((n, i) => [n, /^-?\d[\d,]*(?:\.\d+)?$/.test(m[i + 1]) ? m[i + 1].replace(/,/g, '') : m[i + 1]])) };
    }
  return null;
}

/** Something inside the data, like "items.0.name". Only its own parts, never what every object has. */
export function dig(data: unknown, path: string): unknown {
  let at: unknown = data;
  for (const k of path.split('.')) {
    if (at === null || typeof at !== 'object' || !Object.hasOwn(at, k)) return undefined;
    at = (at as Record<string, unknown>)[k];
  }
  return at;
}
const shown = (v: unknown): string => (v === undefined || v === null ? '' : typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 6, useGrouping: Math.abs(v) >= 10_000 }) : typeof v === 'object' ? (Array.isArray(v) ? v.filter((x) => typeof x !== 'object').slice(0, 20).join(', ') : '') : String(v));
/** Fills in {name}, {data.a.b} and {= sums}. */
export function fill(s: string, values: Values, data?: unknown, url = false): string {
  const look = (k: string) => (k === 'data' ? data : k.startsWith('data.') ? dig(data, k.slice(5)) : Object.hasOwn(values, k.toLowerCase()) ? values[k.toLowerCase()] : undefined);
  return s.replace(/\{([^{}]*)\}/g, (_, inner: string) => {
    let out: string;
    if (inner.startsWith('=')) {
      const sum = inner.slice(1).replace(/[a-z][\w.]*/gi, (w) => {
        const v = look(w);
        return v === undefined ? w : `(${Number(v)})`;
      });
      try {
        const v = /^\s*\(?-?[\d.]+\)?\s*$/.test(sum) ? Number(sum.replace(/[()]/g, '')) : calculate(sum)?.value;
        out = v === undefined || Number.isNaN(v) ? '?' : url ? String(v) : shown(Number(v.toPrecision(12)));
      } catch (e) {
        if (!(e instanceof CalcError)) throw e;
        out = '?';
      }
    } else out = url ? String(look(inner.trim()) ?? '') : shown(look(inner.trim()));
    return url ? encodeURIComponent(out) : out;
  });
}
/** A whole address, whether it's written out or comes from the data. Only https is ever used. */
export function fillAddress(s: string, values: Values, data?: unknown): string | null {
  const whole = /^\{(data(?:\.[\w-]+)+)\}$/.exec(s);
  const out = whole ? String(dig(data, whole[1].slice(5)) ?? '') : fill(s, values, data, true);
  return /^https:\/\/[^\s]+$/.test(out) ? out : null;
}
/** Every other site it gets in touch with, and why, for saying so before it's added. */
export function sites(a: AddOn): { data: string[]; pages: string[] } {
  const of = (k: 'ask' | 'page' | 'open' | 'image') => a.answers.flatMap((r) => (r[k] && siteOf(r[k]) ? [siteOf(r[k])] : []));
  return { data: [...new Set([...of('ask'), ...of('image')])], pages: [...new Set([...of('page'), ...of('open')])] };
}

const bytes = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const pack = (a: AddOn) => bytes(JSON.stringify(a));
export function unpack(s: string): AddOn {
  let x: unknown;
  try {
    x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
  } catch {
    return no("That link isn't complete. Ask for it again.");
  }
  return readAddOn(x);
}
