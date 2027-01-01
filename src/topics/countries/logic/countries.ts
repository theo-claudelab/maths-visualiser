import { by } from '@/core/region';
import { CONTINENTS, COUNTRIES } from './data';
import type { Country } from './data';

export type CountryQuery = { kind: 'country'; country: Country; about?: 'people' | 'area' | 'money' | 'languages' | 'capital' | 'flag' } | { kind: 'list'; continent: string | null } | { kind: 'quiz'; of: 'flags' | 'capitals'; continent: string | null };

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036fʻ]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
const ALSO: Record<string, string> = { usa: 'US', 'united states of america': 'US', america: 'US', uk: 'GB', britain: 'GB', 'great britain': 'GB', holland: 'NL', uae: 'AE', emirates: 'AE', czechia: 'CZ', turkiye: 'TR', burma: 'MM', swaziland: 'SZ', 'cote divoire': 'CI', 'cabo verde': 'CV', 'east timor': 'TL', drc: 'CD', 'dr congo': 'CD', congo: 'CG', macedonia: 'MK', vatican: 'VA', 'st lucia': 'LC', korea: 'KR', bosnia: 'BA', trinidad: 'TT' };
const INDEX = new Map(COUNTRIES.map((c) => [plain(c.name), c]));
for (const [k, code] of Object.entries(ALSO)) INDEX.set(k, COUNTRIES.find((c) => c.code === code)!);
/** More often something else, so they need asking about: a bird, a boy, a US state, a river, a city with weather… */
const UNSURE = new Set(['turkey', 'chad', 'jordan', 'georgia', 'niger', 'singapore', 'monaco', 'luxembourg', 'djibouti', 'san marino', 'vatican city', 'vatican', 'guinea', 'panama', 'uk', 'america', 'dominica', 'trinidad', 'victoria', 'korea']);
const ABOUT: Record<string, NonNullable<Extract<CountryQuery, { kind: 'country' }>['about']>> = { population: 'people', people: 'people', area: 'area', size: 'area', currency: 'money', money: 'money', language: 'languages', languages: 'languages', 'official language': 'languages', capital: 'capital', 'capital city': 'capital', flag: 'flag' };

export const findCountry = (s: string) => INDEX.get(plain(s)) ?? null;
const continentOf = (s: string | undefined) => (s ? CONTINENTS.find((c) => c.toLowerCase() === s.trim()) ?? null : null);

export function readCountry(input: string): CountryQuery | null {
  const s = input.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');
  if (s.length < 2 || s.length > 70) return null;
  let m = /^(?:guess the )?(flags?|capitals?|capital cit(?:y|ies)|country|countries|geography)(?: of (.+?))? (?:quiz|game|test)$/.exec(s) ?? /^(flags?|capitals?)(?: of (.+?))? quiz$/.exec(s);
  const which = m ?? /^(?:quiz me on|guess the) (flags?|capitals?|countries)(?: (?:of|in) (.+))?$/.exec(s);
  if (which) {
    const at = continentOf(which[2]);
    return which[2] && !at ? null : { kind: 'quiz', of: /^cap/.test(which[1]) ? 'capitals' : 'flags', continent: at };
  }
  m = /^(?:list (?:of )?|all (?:the )?|what are the |flags of |how many )?(?:countries|countries are there|flags)(?: (?:are there )?(?:in|of) (.+))?$/.exec(s) ?? /^flags of ((?:north |south )?[a-z]+)$/.exec(s);
  if (m) {
    const where = m[1]?.replace(/^the world$/, '');
    const at = continentOf(where);
    if (!where || at) return { kind: 'list', continent: at };
  }
  // "Population of Japan", "Japan's population", "what language do they speak in Brazil"
  const q = s.replace(/^(?:what(?:'s| is| are)|show me|tell me about|facts about|how big is|where is) (?:the )?/, '').replace(/^the /, '');
  const asked = q !== s;
  const how = /^how many people (?:live in|are in|are there in) (.+)$/.exec(s) ?? /^what languages? do (?:they|people) speak in (.+)$/.exec(s);
  if (how) {
    const c = findCountry(how[1]);
    return c && { kind: 'country', country: c, about: /^how/.test(s) ? 'people' : 'languages' };
  }
  const key = Object.keys(ABOUT).sort((a, b) => b.length - a.length).join('|');
  const of = new RegExp(`^(${key})(?: of| in) (.+)$`).exec(q);
  const its = new RegExp(`^(.+?)(?:'s|s')? (${key})$`).exec(q);
  const c = of ? findCountry(of[2]) : its ? findCountry(its[1]) : null;
  if (c) return { kind: 'country', country: c, about: ABOUT[(of?.[1] ?? its?.[2])!] };
  const name = q.replace(/^country /, '');
  const alone = findCountry(name);
  if (!alone || (name === q && !asked && UNSURE.has(plain(name)))) return null;
  // "Where is Georgia" might be either, and "what is Turkey" is one to look up
  if (asked && /^what/.test(s)) return null;
  return { kind: 'country', country: alone, ...(/^how big/.test(s) && { about: 'area' as const }) };
}

const rank = (c: Country, by: 'people' | 'area') => COUNTRIES.filter((o) => o[by] > c[by]).length + 1;
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
export const rankText = (c: Country, what: 'people' | 'area') => (rank(c, what) === 1 ? 'the most of any country' : `${nth(rank(c, what))} of ${COUNTRIES.length}`);
export const short = (n: number) => (n >= 1e9 ? `${Number((n / 1e9).toPrecision(3))} billion` : n >= 1e6 ? `${Number((n / 1e6).toPrecision(3))} million` : n.toLocaleString(by('en-US', 'en-GB')));

/** A question with four to choose from, always from the same part of the world so it isn't too easy. */
export function quizQuestion(of: 'flags' | 'capitals', continent: string | null, used: string[], rand: () => number = Math.random) {
  const from = COUNTRIES.filter((c) => (!continent || c.continent === continent) && !c.capital.includes('(') && (of === 'flags' || !c.capital.startsWith(c.name)));
  const left = from.filter((c) => !used.includes(c.code));
  const pool = left.length ? left : from;
  const answer = pool[Math.floor(rand() * pool.length)];
  const near = from.filter((c) => c !== answer && c.continent === answer.continent).sort(() => rand() - 0.5).slice(0, 3);
  return { answer, choices: [answer, ...near].sort(() => rand() - 0.5) };
}
