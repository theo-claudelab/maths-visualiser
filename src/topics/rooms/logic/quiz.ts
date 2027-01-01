import { by, region } from '@/core/region';
import { COUNTRIES } from '@/topics/countries/logic/data';
import { FACTS, answerOf } from '@/topics/facts/logic/facts';
import type { Fact, FactSubject } from '@/topics/facts/logic/facts';
import type { Deck } from '@/topics/flashcards/logic/flashcards';
import { LANGS, SETS } from '@/topics/vocab/logic/data';
import type { Lang, SetId } from '@/topics/vocab/logic/data';
import { rowsOf } from '@/topics/vocab/logic/vocab';

/** One question, with what's right among the four answers. */
export interface Question { q: string; options: string[]; right: number }
export const SECONDS = 20;
/** Half for being right, and up to half again for being quick. */
export const pointsFor = (right: boolean, ms: number) => (right ? 500 + Math.round(500 * (1 - Math.min(1, Math.max(0, ms) / (SECONDS * 1000)))) : 0);

const SUBJECTS: [FactSubject, string][] = [['us-history', by('US and world history', 'History')], ['biology', 'Biology'], ['chemistry-terms', 'Chemistry'], ['physics-terms', 'Physics'], ['english', 'English'], ['computer-science', 'Computer science'], ['government', 'Government'], ['economics', 'Economics'], ['psychology', 'Psychology'], ['arts', 'Music and art']];
export interface Source { id: string; name: string }
/** Everything a quiz can be about, with your own flashcards first. They need enough different answers to choose from. */
export const sources = (decks: Deck[]): Source[] => [
  ...decks.filter((d) => new Set(d.cards.map((c) => c.back)).size >= 4).map((d) => ({ id: `deck:${d.id}`, name: d.name })),
  { id: 'mixed', name: 'A bit of everything' }, { id: 'capitals', name: 'Capitals' }, { id: 'sums', name: 'Quick math' },
  ...SUBJECTS.map(([id, name]) => ({ id, name })),
  ...(Object.keys(LANGS) as Lang[]).map((l) => ({ id: `lang:${l}`, name: `${LANGS[l].name} words` })),
];

type Rand = () => number;
const pick = <T,>(a: T[], r: Rand) => a[Math.floor(r() * a.length)];
function shuffle<T>(a: T[], r: Rand): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** Puts the right answer in among three wrong ones, or null if there aren't three. */
function ask(q: string, right: string, others: string[], r: Rand): Question | null {
  const good = cut(right, 80);
  const wrong = [...new Set(others.map((o) => cut(o, 80)))].filter((o) => o.toLowerCase() !== good.toLowerCase()).slice(0, 3);
  if (wrong.length < 3) return null;
  const options = shuffle([good, ...wrong], r);
  return { q: cut(q, 200), options, right: options.indexOf(good) };
}
/** Pairs of a prompt and its answer, asked with each other's answers as the wrong ones. */
function pairs(list: { q: string; a: string }[], r: Rand): Question | null {
  const one = pick(list, r);
  return one && ask(one.q, one.a, shuffle(list.filter((x) => x.q !== one.q), r).map((x) => x.a), r);
}
function fact(subject: FactSubject, r: Rand): Question | null {
  const usable = FACTS[subject].filter((f) => (!f.only || f.only === region) && answerOf(f).length <= 60 && f.ask.length <= 200);
  const f = pick(usable, r);
  if (f.set === 'date') {
    // Wrong years a little way off, and never in the future
    const year = Number(f.answer);
    const near = shuffle([1, 2, 3, 5, 8, 10, 15, 20].flatMap((d) => [year - d, year + d]), r).filter((y) => y <= new Date().getFullYear());
    return Number.isFinite(year) ? ask(f.ask, answerOf(f), near.map((y) => answerOf({ ...f, answer: String(y) })), r) : null;
  }
  // The same sort of thing, and about as long, or the odd one out gives it away
  const like = shuffle(usable.filter((x) => x !== f && x.set === f.set && first(x) === first(f)), r);
  const rest = shuffle(usable.filter((x) => x !== f && x.set === f.set && first(x) !== first(f)), r);
  const number = (x: Fact) => /\d/.test(x.answer);
  const order = [...like, ...rest].filter((x) => number(x) === number(f)).slice(0, 14).sort((a, b) => Math.abs(a.answer.length - f.answer.length) - Math.abs(b.answer.length - f.answer.length));
  return ask(f.ask, answerOf(f), order.map(answerOf), r);
}
const first = (f: Fact) => f.ask.split(' ')[0];
function sum(r: Rand): Question {
  const n = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const [q, a] = pick<() => [string, number]>([
    () => { const [x, y] = [n(12, 89), n(12, 89)]; return [`${x} + ${y}`, x + y]; },
    () => { const [x, y] = [n(40, 99), n(11, 39)]; return [`${x} − ${y}`, x - y]; },
    () => { const [x, y] = [n(3, 12), n(6, 15)]; return [`${x} × ${y}`, x * y]; },
    () => { const [x, y] = [n(3, 12), n(4, 15)]; return [`${x * y} ÷ ${x}`, y]; },
    () => { const [x, y] = [pick([10, 20, 25, 50, 75], r), n(2, 20) * 4]; return [`${x}% of ${y}`, (x * y) / 100]; },
    () => { const x = n(4, 15); return [`${x}²`, x * x]; },
  ], r)();
  const tidy = (v: number) => String(Number(v.toFixed(2)));
  const off = shuffle([1, 2, 3, 10, a >= 30 ? 20 : 4], r).flatMap((d) => (r() < 0.5 ? [a + d, a - d] : [a - d, a + d])).filter((v) => v > 0);
  return ask(q, tidy(a), off.map(tidy), r)!;
}
function one(source: string, decks: Deck[], r: Rand): Question | null {
  if (source.startsWith('deck:')) return pairs((decks.find((d) => d.id === source.slice(5))?.cards ?? []).map((c) => ({ q: c.front, a: c.back })), r);
  if (source.startsWith('lang:')) {
    const lang = source.slice(5) as Lang;
    if (!LANGS[lang]) return null;
    const rows = rowsOf(pick(Object.keys(SETS) as SetId[], r), lang);
    return r() < 0.5 ? pairs(rows.map(([en, x]) => ({ q: `What is “${en}” in ${LANGS[lang].name}?`, a: x })), r) : pairs(rows.map(([en, x]) => ({ q: `What does “${x}” mean?`, a: en })), r);
  }
  if (source === 'capitals') {
    const c = pick(COUNTRIES, r);
    // From nearby, so it isn't obvious
    return ask(`What is the capital of ${c.name}?`, c.capital, shuffle(COUNTRIES.filter((x) => x.continent === c.continent), r).map((x) => x.capital), r);
  }
  if (source === 'sums') return sum(r);
  if (source === 'mixed') return one(pick(['capitals', 'sums', ...SUBJECTS.slice(0, 5).map(([id]) => id)], r), decks, r);
  return source in FACTS ? fact(source as FactSubject, r) : null;
}
/** As many different questions as asked for, or as many as there are. */
export function makeQuiz(source: string, count: number, decks: Deck[], r: Rand = Math.random): Question[] {
  const out: Question[] = [];
  for (let tries = 0; out.length < count && tries < count * 12; tries++) {
    const q = one(source, decks, r);
    if (q && !out.some((x) => x.q === q.q)) out.push(q);
  }
  return out;
}

/** "live quiz on Spanish food" → that set, or the subject nearest to it. */
export function findSource(text: string, decks: Deck[]): string | null {
  const t = text.trim().toLowerCase();
  const all = sources(decks);
  return (all.find((s) => s.name.toLowerCase() === t) ?? all.find((s) => t.length > 3 && s.name.toLowerCase().includes(t)) ?? all.find((s) => s.id === t) ?? (/^(?:math|maths|sums)$/.test(t) ? all.find((s) => s.id === 'sums') : /^geography|countries$/.test(t) ? all.find((s) => s.id === 'capitals') : undefined))?.id ?? null;
}
