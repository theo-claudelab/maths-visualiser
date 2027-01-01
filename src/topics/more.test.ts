import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { topics } from '@/topics';
import { eventsOf, LEADERS } from './timelines/logic/timelines';
import { TIMELINES } from './timelines/logic/data';
import { bookOf } from './books/logic/data';
import { TITLES } from './books/logic/titles';
import { convert, readCode } from './codes/logic/codes';
import { sortFrames, searchFrames, SORTS } from './algorithms/logic/algorithms';
import type { SortId } from './algorithms/logic/algorithms';
import { countLine, pastOf, pluralOf, syllablesIn } from './grammar/logic/grammar';
import { PAIRS } from './grammar/logic/data';
import { numberIn, rowsOf } from './vocab/logic/vocab';
import { SETS } from './vocab/logic/data';
import type { Lang, SetId } from './vocab/logic/data';
import { gpaOf, letterOf, needed } from './grades/logic/grades';
import { convertKitchen, readKitchen } from './handy/logic/kitchen';
import { options, readSleep } from './handy/logic/sleep';
import { costOf, readTrip } from './handy/logic/trip';
import { DIAGRAMS } from './diagrams/logic/diagrams';
import { EGGS, readEgg, winkFor } from './eggs/logic/eggs';

const id = (q: string) => { const r = route(q, topics); return r.kind === 'match' ? r.module.id : r.kind; };

describe('where questions go', () => {
  it.each([
    ['hello in binary', 'codes'], ['255 in binary', 'computing'], ['morse code', 'codes'], ['plural of cactus', 'grammar'], ['syllables in banana', 'grammar'], ['define affect', 'define'],
    ['ser vs estar', 'vocab'], ['good morning in Spanish', 'translate'], ['numbers in French', 'vocab'], ['world war 1 timeline', 'timelines'], ['world war 1', 'us-history'], ['history of computers', 'timelines'], ['history of Rome', 'lookup'],
    ['16th president', 'timelines'], ['president lincoln', 'timelines'], ['macbeth', 'lookup'], ['macbeth summary', 'books'], ['summary of 1984', 'books'], ['heart diagram', 'diagrams'], ['what is a cell', 'lookup'],
    ['2 cups of flour in grams', 'kitchen'], ['2 cups in ml', 'units'], ['grade calculator', 'grades'], ['gpa', 'grades'], ['43/50', 'fractions'], ['wake up at 6:30 am', 'sleep'], ['sleep', 'lookup'],
    ['electron configuration of iron', 'atoms'], ['symbol for iron', 'elements'], ['ohms law', 'physics-terms'], ['flag of japan', 'countries'], ['capital of france', 'geography'], ['japan', 'countries'],
    ['do a barrel roll', 'eggs'], ['tell me a joke', 'eggs'], ['42', 'eggs'], ['singapore', 'weather'], ['party city', 'lookup'], ['alexander the great', 'lookup'],
  ])('%s → %s', (q, want) => expect(id(q)).toBe(want));
});

describe('codes', () => {
  const go = (q: string) => convert(readCode(q)!);
  it.each([['SOS in morse code', '... --- ...'], ['... --- ...', 'SOS'], ['caesar cipher 3 attack', 'dwwdfn'], ['decode caesar cipher 3 dwwdfn', 'attack'], ['hi in binary', '01101000 01101001'], ['01101000 01101001', 'hi'], ['vigenere key lemon attackatdawn', 'lxfopvefrnhr'], ['hello in pig latin', 'ellohay'], ['quick in pig latin', 'ickquay'], ['apple in pig latin', 'appleway'], ['abc in braille', '⠁⠃⠉'], ['atbash wizard', 'draziw'], ['ok in the phonetic alphabet', 'Oscar Kilo']])('%s', (q, want) => expect(go(q)).toBe(want));
});

describe('algorithms', () => {
  it('every sort sorts, and never loses anything', () => {
    for (const list of [[5, 2, 9, 1, 5, 6], [3, 2, 1], [1, 2, 3, 4], [7, 7, 7], [10, 1]])
      for (const way of Object.keys(SORTS) as SortId[]) {
        const frames = sortFrames(way, list);
        expect(frames.at(-1)!.list, way).toEqual([...list].sort((a, b) => a - b));
        for (const f of frames) expect([...f.list].sort()).toEqual([...list].sort());
      }
  });
  it('searches', () => {
    expect(searchFrames('binary', [1, 3, 5, 7, 9], 7).at(-1)!.say).toMatch(/^Found it, after 2/);
    expect(searchFrames('linear', [4, 2, 8], 9).at(-1)!.say).toMatch(/isn't/);
  });
});

describe('grammar', () => {
  it.each([['swim', 'swam'], ['stop', 'stopped'], ['play', 'played'], ['try', 'tried'], ['visit', 'visited'], ['open', 'opened'], ['love', 'loved'], ['prefer', 'preferred'], ['fix', 'fixed']])('past of %s', (v, want) => expect(pastOf(v).past).toBe(want));
  it.each([['octopus', 'octopuses'], ['party', 'parties'], ['box', 'boxes'], ['day', 'days'], ['mouse', 'mice']])('plural of %s', (v, want) => expect(pluralOf(v)[0]).toBe(want));
  it.each([['banana', 3], ['refrigerator', 5], ['make', 1], ['table', 2], ['walked', 1], ['wanted', 2], ['little', 2], ['science', 2], ['education', 4], ['happiness', 3], ['strengths', 1], ['boxes', 2], ['makes', 1], ['lion', 2], ['cat', 1], ['elephant', 3], ['water', 2], ['beautiful', 3], ['trees', 1], ['homework', 2], ['syllable', 3], ['sense', 1], ['easy', 2], ['cried', 1], ['studied', 2], ['yellow', 2], ['tiger', 2], ['quiet', 2], ['nation', 2], ['special', 2], ['radio', 3], ['dinosaur', 3]])('syllables in %s', (w, n) => expect(syllablesIn(w)).toBe(n));
  it('knows a haiku', () => expect(['An old silent pond', 'A frog jumps into the pond', 'Splash! Silence again'].map(countLine)).toEqual([5, 7, 5]));
  it('explains each word of each pair', () => { for (const p of PAIRS) expect([p.means.length, p.says.length], p.words.join()).toEqual([p.words.length, p.words.length]); });
});

describe('languages', () => {
  it.each<[Lang, number, string]>([['es', 21, 'veintiuno'], ['es', 1999, 'mil novecientos noventa y nueve'], ['es', 100, 'cien'], ['es', 21000, 'veintiún mil'], ['fr', 71, 'soixante et onze'], ['fr', 80, 'quatre-vingts'], ['fr', 81, 'quatre-vingt-un'], ['fr', 99, 'quatre-vingt-dix-neuf'], ['fr', 200, 'deux cents'], ['fr', 1999, 'mille neuf cent quatre-vingt-dix-neuf'], ['de', 21, 'einundzwanzig'], ['de', 1999, 'eintausendneunhundertneunundneunzig'], ['de', 101, 'einhunderteins'], ['it', 21, 'ventuno'], ['it', 23, 'ventitré'], ['it', 103, 'centotré'], ['it', 2028, 'duemilaventotto'], ['it', 3, 'tre']])('%s %i', (l, n, want) => expect(numberIn(l, n)).toBe(want));
  it('has every word in all four, and the lists agree with the numbers', () => {
    for (const s of Object.keys(SETS) as SetId[]) for (const r of SETS[s].rows.split('\n')) expect(r.split('|').filter(Boolean), r).toHaveLength(5);
    for (const l of ['es', 'fr', 'de', 'it'] as Lang[]) for (const [en, w] of rowsOf('numbers', l)) expect(numberIn(l, Number(en.replace(',', ''))).replace(/^ein(?=hundert$|tausend$)/, ''), en).toBe(w);
  });
});

describe('history and books', () => {
  it('timelines are in order, with something about everything', () => {
    for (const k of Object.keys(TIMELINES)) {
      const all = eventsOf(k);
      for (const [i, e] of all.entries()) { expect(e.more, e.what).toBeTruthy(); if (i) expect(e.from, e.what).toBeGreaterThanOrEqual(all[i - 1].from); }
    }
  });
  it('nobody is missing from the lists', () => {
    expect(LEADERS.presidents.map((l) => l.number)).toEqual(Array.from({ length: 47 }, (_, i) => i + 1));
    for (const [i, l] of LEADERS.presidents.entries()) if (i) expect(l.from, l.name).toBe(LEADERS.presidents[i - 1].to);
    expect(LEADERS.monarchs).toHaveLength(41);
    expect(route('who was president in 1863', topics)).toMatchObject({ problem: { who: { name: 'Abraham Lincoln' } } });
    expect(route('who was king in 1605', topics)).toMatchObject({ problem: { who: { name: 'James I' } } });
  });
  it('every book has all its parts', () => { for (const k of Object.keys(TITLES)) { const b = bookOf(k); for (const part of [b.themes, b.characters, b.quotes]) { expect(part.length, k).toBeGreaterThan(0); for (const x of part) expect(x, k).toHaveLength(2); } expect(b.summary.length).toBeGreaterThan(150); } });
  it('every diagram keeps its dots on the picture and apart', () => { for (const d of DIAGRAMS) for (const [i, p] of d.parts.entries()) { expect(p.at[0] > 10 && p.at[0] < 390 && p.at[1] > 10 && p.at[1] < 290, p.name).toBe(true); for (const q of d.parts.slice(i + 1)) expect(Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]), `${d.id} ${p.name} ${q.name}`).toBeGreaterThan(18); } });
});

describe('everyday', () => {
  it('grades', () => { expect(needed(85, 20, 87)).toBeCloseTo(95); expect(letterOf(89.5)[0]).toBe('A-'); expect(gpaOf([{ grade: 'A', credits: 3 }, { grade: 'B', credits: 3 }])).toBe(3.5); });
  it('kitchen', () => { expect(convertKitchen(readKitchen('2 cups of flour in grams')!)).toBe(240); expect(convertKitchen(readKitchen('1 1/2 cups sugar in grams')!)).toBe(300); expect(convertKitchen(readKitchen('½ cup butter in tbsp')!)).toBeCloseTo(8); expect(convertKitchen(readKitchen('how many grams in a cup of sugar')!)).toBe(200); });
  it('sleep', () => { expect(options(readSleep('wake up at 7:00')!, 0).map((o) => o.at)).toEqual([1305, 1395, 45, 135]); expect(readSleep('wake up at 25:00')).toBeNull(); });
  it('trips', () => expect(costOf(readTrip('gas cost for 300 miles at 30 mpg, $3', false)!, false).cost).toBeCloseTo(30));
});

describe('Easter eggs', () => {
  it('each can be found, under its own name only once', () => { expect(new Set(EGGS.map((e) => e.id)).size).toBe(EGGS.length); expect(EGGS).toHaveLength(42); /* of course */ for (const q of ['(╯°□°)╯︵ ┻━┻', '6 7', 'what is the meaning of life?', 'konami code', 'why is 6 afraid of 7?', 'over 9000', 'sing me a song']) expect(readEgg(q), q).toMatchObject({ kind: 'egg' }); });
  it('winks at the right answers, and not on the way to them', () => { expect(winkFor('calculator', '6 * 7', { sum: { value: 42 } })).toMatch(/life/); expect(winkFor('calculator', '6 * 8', { sum: { value: 48 } })).toBeNull(); });
});
