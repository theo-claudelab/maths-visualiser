import type { Region } from '@/core/region';
import { by, region } from '@/core/region';
import type { CheckResult } from '@/core/steps/types';
import { nearly, pickFrom, right, unclear, wrong } from '@/core/worked';
import { ALSO, AMERICAN_HISTORY, BIOLOGY, BRITISH_HISTORY, COUNTRIES, ENGLISH, GEOGRAPHY, HISTORY, MORE_ENGLISH, NATIONS, STATES, WORLD_HISTORY } from './data';
import { AUTHORS, LITERARY, MORE_DATES, MORE_GEOGRAPHY, PEOPLE } from './humanities';
import { CHEMISTRY, COMPUTING, MORE_BIOLOGY, PHYSICS } from './science';
import { ARTS, ECONOMICS, GOVERNMENT, PSYCHOLOGY } from './society';

export type FactSubject = 'english' | 'us-history' | 'geography' | 'biology' | 'physics-terms' | 'chemistry-terms' | 'computer-science' | 'economics' | 'government' | 'psychology' | 'arts';
export interface Fact {
  ask: string;
  answer: string;
  names: string[];
  more: string;
  /** What kind it is, so practice swaps like for like: a capital for a capital. */
  set: 'term' | 'date' | 'state' | 'country' | 'person';
  /** Mostly taught in one of the two, so the other's practice leaves it out. */
  only?: Region;
}
export interface FactProblem {
  subject: FactSubject;
  fact: Fact;
  /** Others to go to next: the ones either side in time, or from the same list. */
  near: Fact[];
  check: (answer: string) => CheckResult;
  like: string;
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/[?!"“”]/g, '').replace(/[.,]+(?=\s|$)/g, '').replace(/\s+/g, ' ').trim();
const read = (s: string, set: Fact['set']): Fact[] => s.trim().split('\n').map((r) => { const [ask, answer, names, more] = r.split('|'); return { ask, answer, names: names ? names.split(',') : [], more, set }; });
const capitals = (s: string, set: 'state' | 'country'): Fact[] =>
  s.split(',').map((r) => {
    const [place, city] = r.split(':');
    return { ask: `What is the capital of ${place}${set === 'state' && ['Georgia', 'Washington', 'New York'].includes(place) ? ' (the state)' : ''}?`, answer: city, names: [`capital of ${place}`, `${place} capital`], more: place === 'Georgia' ? 'Georgia is also a country, and its capital is **Tbilisi**.' : place === 'New York' ? 'New York City is the biggest city, but not the capital.' : place === 'Washington' ? "For the country's capital, that's **Washington, D.C.**" : '', set };
  });

const taught = (only: Region, facts: Fact[]) => facts.map((f) => ({ ...f, only }));
// The first forty of these are American, apart from the ones that mattered everywhere
const EVERYWHERE = /Declaration of Independence|D-Day|World War II end|Cuban Missile|land on the moon|September 11|Kennedy/;
const general = read(HISTORY, 'date').map((f, i): Fact => (i < 40 && !EVERYWHERE.test(f.ask) ? { ...f, only: 'us' } : f));
const [british, american, world] = [taught('uk', read(BRITISH_HISTORY, 'date')), taught('us', read(AMERICAN_HISTORY, 'date')), read(WORLD_HISTORY, 'date')];
export const FACTS: Record<FactSubject, Fact[]> = {
  english: [...read(ENGLISH, 'term'), ...read(MORE_ENGLISH, 'term'), ...read(LITERARY, 'term'), ...read(AUTHORS, 'person')],
  // Your own come first, so "the civil war" is the one you'd mean
  'us-history': [...by([...general, ...american, ...world, ...british], [...british, ...general, ...world, ...american]), ...read(MORE_DATES, 'date'), ...read(PEOPLE, 'person')],
  biology: [...read(BIOLOGY, 'term'), ...read(MORE_BIOLOGY, 'term')],
  'physics-terms': read(PHYSICS, 'term'),
  'chemistry-terms': read(CHEMISTRY, 'term'),
  'computer-science': read(COMPUTING, 'term'),
  economics: read(ECONOMICS, 'term'),
  government: read(GOVERNMENT, 'term'),
  psychology: read(PSYCHOLOGY, 'term'),
  arts: read(ARTS, 'term').map((f) => (f.ask.startsWith('Who') ? { ...f, set: 'person' as const } : f)),
  geography: [...taught('us', capitals(STATES, 'state')), ...taught('uk', capitals(NATIONS, 'country')), ...capitals(COUNTRIES, 'country'), ...read(GEOGRAPHY, 'term'), ...read(MORE_GEOGRAPHY, 'term')],
};
/** Words that mean plenty of other things, so they need "what is a …" or more in front. */
const COMMON = new Set(['tone', 'mood', 'satire', 'paradox', 'motif', 'analogy', 'resolution', 'conjunction', 'preposition', 'crusades', 'nato', 'eu', 'castro', 'rwanda', 'prohibition', 'restoration', 'suez', 'somme', 'dunkirk', 'titanic', 'european union', 'queen victoria', 'elizabeth i', 'elizabeth ii', 'henry viii', 'charles i', 'charles ii', 'margaret thatcher', 'john brown', 'guy fawkes', 'crystal palace', 'wright brothers', 'theme', 'symbol', 'meter', 'metre', 'climax', 'thesis', 'producer', 'climate', 'columbus', 'constitution', 'reformation', 'waterloo', 'pilgrims', 'plymouth', 'respiration', 'golgi', 'delta', 'verb', 'noun', 'migration', 'nucleus',
  'conflict', 'foil', 'syntax', 'fragment', 'clause', 'colon', 'apostrophe', 'epic', 'translation', 'weight', 'species', 'evolution', 'tissue', 'niche', 'insulin', 'glucose', 'veins', 'reflex', 'desert', 'crust', 'mantle', 'stack', 'glacier', 'nile', 'everest', 'mount everest', 'russia', 'sahara', 'pacific', 'vatican city', 'iphone', 'salem', 'hiroshima', 'nagasaki', 'pompeii', 'napoleon', 'marco polo', 'magellan', 'charlemagne', 'amelia earhart', 'yuri gagarin', 'penicillin', 'covid', 'gutenberg', 'vesuvius', 'kinetic energy', 'potential energy', 'world wide web', 'mona lisa', 'guernica', 'crimean war', 'swan lake', 'the nutcracker']);
/** Subjects whose words nearly all mean something else as well ("supply", "function", "current"): one on its own isn't a question. */
const ASKED_ONLY = new Set<FactSubject>(['physics-terms', 'chemistry-terms', 'computer-science', 'economics', 'government', 'psychology', 'arts']);

const INDEX = new Map<FactSubject, Map<string, Fact>>();
function indexOf(subject: FactSubject) {
  let m = INDEX.get(subject);
  if (m) return m;
  m = new Map();
  for (const f of FACTS[subject]) {
    m.set(plain(f.ask), f);
    // "When was Caesar assassinated" as well as "Caesar assassination"
    if (f.set === 'date') {
      const k = plain(f.ask).replace(/^in what year (?:was|were|did) /, '').replace(/\b(of )?the /g, (_, o) => o ?? '');
      if (!m.has(k)) m.set(k, f);
    }
    for (const n of [...(f.set === 'term' ? [f.answer] : []), ...f.names]) {
      const k = plain(n).replace(/\b(?:of )?the /g, (x) => (x.startsWith('of') ? 'of ' : ''));
      if (!m.has(k)) m.set(k, f);
    }
  }
  INDEX.set(subject, m);
  return m;
}

export function findFact(input: string, subject: FactSubject): Fact | null {
  const index = indexOf(subject);
  const s = plain(input);
  const whole = index.get(s);
  const bare = ASKED_ONLY.has(subject) && !/ /.test(s);
  if (whole && !COMMON.has(s) && !bare) return whole;
  // "Who composed Swan Lake", "who discovered penicillin"
  const who = /^who (?:was |were |is )?(?:the )?(?:(?:wrote|painted|composed|invented|discovered|sculpted|designed|built|made|created|directed|founded|led) )?(?:the )?(.+)$/.exec(s);
  const person = who && (index.get(who[1]) ?? index.get(who[1].replace(/\bthe /g, '')));
  if (person?.set === 'person') return person;
  let asked = false;
  let t = s;
  const cut = (re: RegExp) => { const u = t.replace(re, ''); if (u !== t) asked = true; t = u; };
  if (subject === 'us-history') {
    // "when did the civil war start" and "what year was the boston tea party", but "who won…" isn't a date
    cut(/^(?:when|(?:in |on )?what (?:year|date)) (?:was|were|did|is|happened (?:to )?)\s*/);
    if (asked) t = t.replace(/ (?:happen|occur|take place|start|begin|began|started|signed|sealed|adopted|written|ratified|founded|issued|passed)$/, '').replace(/ (?:ended|finish|finished)$/, ' end');
    else cut(/^(?:date|year) of /);
  } else cut(/^(?:what(?:'s| is| are| was)|define|meaning of|definition of) (?:an? |the )?/);
  t = t.replace(/\b(of )?the /g, (_, o) => o ?? '').replace(/^(?:an? )/, '');
  if (subject === 'geography') {
    const m = /^(?:capital(?: city)? of |capital )(.+)$/.exec(t) ?? /^(.+?)'?s? capital(?: city)?$/.exec(t);
    if (m) t = `capital of ${ALSO[m[1]] ?? m[1]}`;
  }
  // "Define supply" is for the dictionary
  if (ASKED_ONLY.has(subject) && !/ /.test(t) && (!asked || /^(?:define|definition|meaning)\b/.test(s))) return null;
  if (!asked && COMMON.has(t)) return null;
  return index.get(t) ?? (t.endsWith(' end') ? index.get(`end of ${t.slice(0, -4)}`) : undefined) ?? null;
}

/** How far apart two words are, in letters changed: for forgiving spelling. */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function checkFact(f: Fact, typed: string): CheckResult {
  const s = plain(typed).replace(/^(?:it(?:'s| is) )?(?:an? |the )?/, '');
  if (!s) return unclear('Type an answer.');
  if (f.set === 'date') {
    const old = Number(f.answer) < 0;
    const n = Number(/\d{2,4}/.exec(s)?.[0]);
    if (!n) return unclear('Type a year, like 1776.');
    if (old && !/b\.?\s*c|^-/i.test(s)) return n === -Number(f.answer) ? nearly('Right number, but which side of year 1? Add BC.') : wrong('Much longer ago than that: this one is BC.');
    const y = old ? -n : n;
    const off = Math.abs(y - Number(f.answer));
    if (!off) return right();
    return off <= 3 ? nearly(`Very close: ${off} year${off > 1 ? 's' : ''} ${y > Number(f.answer) ? 'too late' : 'too early'}.`) : wrong(y > Number(f.answer) ? 'Earlier than that.' : 'Later than that.');
  }
  const loose = (x: string) => plain(x).replace(/[^a-z0-9]/g, '').replace(/^st(?=paul)/, 'saint');
  const ok = [f.answer, f.answer.replace(/^(?:an?|the) /i, ''), ...(f.set === 'term' ? f.names : [])].map(loose);
  if (f.answer.startsWith('Washington D')) ok.push('washington');
  const got = loose(s);
  // A surname is enough for a person
  if (f.set === 'person' && !f.answer.includes(' and ')) ok.push(...[f.answer.replace(/ (?:Jr\.|the Great)$/, '').split(' ').at(-1)!, f.answer.replace(/^(?:\w+\.? )+(?=(?:van|da|de) )/, '')].map(loose));
  if (ok.includes(got)) return right();
  const close = Math.min(...ok.map((x) => apart(x, got)));
  if (got.length > 4 && close <= Math.max(1, Math.floor(f.answer.length / 6))) return nearly('Right idea: check the spelling.');
  return wrong('Not that one.');
}

export function solveFact(input: string, subject: FactSubject): FactProblem | null {
  const fact = findFact(input, subject);
  if (!fact) return null;
  const all = FACTS[subject].filter((f) => f.set === fact.set && (f === fact || !f.only || f.only === (fact.only ?? region)));
  if (fact.set === 'date') all.sort((a, b) => Number(a.answer) - Number(b.answer));
  const at = all.indexOf(fact);
  const from = Math.max(0, Math.min(at - 2, all.length - 5));
  return { subject, fact, near: all.slice(from, from + 5), check: (s) => checkFact(fact, s), like: fact.set === 'date' ? (Number(fact.answer) < 0 ? 'a year, like 500 BC' : 'a year') : fact.set === 'term' ? 'one word or two' : fact.set === 'person' ? 'a name' : 'a city' };
}
export const similarFact = (p: FactProblem, rand: () => number) => pickFrom(FACTS[p.subject].filter((f) => (!f.only || f.only === region) && f.set === p.fact.set && f !== p.fact), rand).ask;
/** "44 BC" for -44. */
export const answerOf = (f: Fact) => (f.set === 'date' && Number(f.answer) < 0 ? `${-Number(f.answer)} BC` : f.answer);
const PAST: Record<string, string> = { die: 'died', unite: 'united', set: 'set', destroy: 'destroyed', conquer: 'conquered', start: 'started', publish: 'published', climb: 'climbed', go: 'went', take: 'took', disappear: 'disappeared', hit: 'hit', begin: 'began', end: 'ended', become: 'became', fall: 'fell', reach: 'reached', break: 'broke', win: 'won', enter: 'entered', resign: 'resigned', post: 'posted', land: 'landed', leave: 'left', open: 'opened', sink: 'sank', get: 'got', ban: 'banned', arrive: 'arrived', make: 'made', join: 'joined', vote: 'voted' };
/** "In what year did India become independent?" as "India became independent", for the timeline. */
export function eventOf(f: Fact): string {
  const m = f.ask.match(/^In what year (was|were|did) (.+)\?$/);
  if (!m) return f.answer;
  const s = m[1] === 'did' ? m[2].replace(new RegExp(`\\b(${Object.keys(PAST).join('|')})\\b`), (v) => PAST[v]) : m[2].replace(/ (founded|adopted|written|ratified|issued|abolished|finished|assassinated|signed|sealed|passed|defeated|executed|restored|called|announced|sent|launched|won|built|formed)\b/, ` ${m[1]} $1`);
  return s[0].toUpperCase() + s.slice(1);
}
/** A short way to type it, for chips. */
export const nameOfFact = (f: Fact) => (f.set === 'term' ? (f.names.length && /^\d+$/.test(f.answer) ? f.names[0] : f.answer) : f.set === 'person' ? f.ask.replace(/\?$/, '') : f.set === 'date' ? f.ask.replace(/^In what year (?:was|were|did) /, '').replace(/\?$/, '') : f.ask.replace(/^What is the capital of /, '').replace(/\?$/, ''));
