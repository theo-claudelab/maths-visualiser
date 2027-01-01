import { describe, expect, it } from 'vitest';
import { route } from '@/core/router';
import { added, continues } from '@/core/history';
import { topics } from '@/topics';
import { DEFAULT, moved } from '@/start/pins';
import { changes, faces, readClocks } from './clocks/logic/clocks';
import { ELEMENTS, elementQuestion, readElement } from './elements/logic/elements';
import { readGame } from './games/logic/games';
import { free, put, reply, turn, winner } from './games/logic/noughts';
import type { Board } from './games/logic/noughts';
import { daily, puzzle, seeded, solve } from './games/logic/numbers';
import { ANSWER_COUNT, isWord, keyMarks, mark, randomWord, wordOfTheDay } from './games/logic/wordle';
import { comingUp, holidaysOf, holidayQuestion, readHolidays } from './holidays/logic/holidays';
import { nextQuestion, open, seedsOf } from './practice/logic/bank';
import { MIXES, SKILLS, practiceQuestion, readPractice, secondGo } from './practice/logic/practice';
import type { Session } from './practice/logic/practice';
import { contents, qrQuestion, readQr } from './qr/logic/qr';
import { FACTS, checkFact, findFact } from './facts/logic/facts';
import type { FactSubject } from './facts/logic/facts';
import { fromRoman, readRoman, romanQuestion, toRoman } from './roman/logic/roman';
import { cleanName, readTimer, timerQuestion } from './timer/logic/timer';
import { count, readWords } from './words/logic/words';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const id = (q: string) => {
  const r = route(q, topics);
  return r.kind === 'match' ? r.module.id : r.kind;
};

describe('holidays', () => {
  // As published by the Office of Personnel Management, on the days they're observed
  it.each([
    [2026, '2026-01-01 2026-01-19 2026-02-16 2026-05-25 2026-06-19 2026-07-03 2026-09-07 2026-10-12 2026-11-11 2026-11-26 2026-12-25'],
    [2027, '2027-01-01 2027-01-18 2027-02-15 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-10-11 2027-11-11 2027-11-25 2027-12-24'],
  ] as const)('%s', (y, want) => expect(holidaysOf('us', y).map((h) => iso(h.observed)).join(' ')).toBe(want));
  // As published on GOV.UK
  it.each([
    [2026, 'england', '2026-01-01 2026-04-03 2026-04-06 2026-05-04 2026-05-25 2026-08-31 2026-12-25 2026-12-28'],
    [2027, 'scotland', '2027-01-01 2027-01-04 2027-03-26 2027-05-03 2027-05-31 2027-08-02 2027-11-30 2027-12-27 2027-12-28'],
  ] as const)('%s in %s', (y, where, want) => expect(holidaysOf(where, y).map((h) => iso(h.date)).join(' ')).toBe(want));
  it('knows what is next, over new year too', () => {
    expect(comingUp('us', new Date(2026, 11, 31, 15))[0]).toMatchObject({ name: "New Year's Day" });
    expect(iso(comingUp('us', new Date(2026, 11, 25, 15))[0].date)).toBe('2026-12-25');
  });
  it('reads back what its controls write', () => {
    for (const y of [null, 2026, 2031]) expect(readHolidays(holidayQuestion({ where: 'us', year: y }))).toEqual({ where: 'us', year: y });
    for (const q of ['when is the next holiday?', 'holidays', 'us holidays']) expect(readHolidays(q), q).toEqual({ where: 'us', year: null });
    for (const where of ['england', 'scotland', 'ni'] as const) expect(readHolidays(holidayQuestion({ where, year: 2027 }))).toEqual({ where, year: 2027 });
    expect(readHolidays('bank holidays')).toEqual({ where: 'england', year: null });
    for (const q of ['holiday', 'holidays in spain']) expect(readHolidays(q), q).toBeNull();
  });
});

describe('clocks changing', () => {
  it('finds the last Sundays of March and October', () => {
    const [a, b] = changes('Europe/London', new Date('2026-12-31T12:00Z'));
    expect([a.at.toISOString(), a.by, b.at.toISOString(), b.by]).toEqual(['2027-03-28T01:00:00.000Z', 60, '2027-10-31T01:00:00.000Z', -60]);
    expect(faces('Europe/London', a).map((s) => s.replace(/\s/g, ' '))).toEqual(['1:00 AM', '2:00 AM']);
    expect(changes('Asia/Tokyo', new Date())).toEqual([]);
  });
  it('reads the ways of asking', () => {
    expect(readClocks('when do the clocks go back')?.way).toBe('back');
    expect(readClocks('clocks change in New York')?.place.zone).toBe('America/New_York');
    expect(readClocks('clock')).toBeNull();
  });
});

describe('elements', () => {
  it('has all 118, each in its own place', () => {
    expect(ELEMENTS).toHaveLength(118);
    expect(new Set(ELEMENTS.map((e) => e.symbol)).size).toBe(118);
    const places = ELEMENTS.map((e) => (e.group ? `${e.period}/${e.group}` : `${e.period}+${e.number}`));
    expect(new Set(places).size).toBe(118);
    for (const e of ELEMENTS) expect(e.shells.reduce((a, b) => a + b), e.name).toBe(e.number);
  });
  it('reads back every one', () => {
    for (const e of ELEMENTS) expect(readElement(elementQuestion(e))?.element, e.name).toBe(e);
    expect(ELEMENTS[25]).toMatchObject({ name: 'Iron', group: 8, period: 4, shells: [2, 8, 14, 2] });
    expect(readElement('what element is Au')?.element?.name).toBe('Gold');
  });
});

describe('Roman numerals', () => {
  it('goes there and back for every number', () => {
    for (let v = 1; v <= 3999; v++) expect(fromRoman(toRoman(v))).toBe(v);
    expect(toRoman(1966)).toBe('MCMLXVI');
    expect([fromRoman('IIII'), fromRoman('IC'), fromRoman('')]).toEqual([null, null, null]);
  });
  it('reads back what its boxes write', () => {
    for (const v of [1, 4, 5, 499, 1000, 2027]) for (const from of ['number', 'numeral'] as const) expect(readRoman(romanQuestion(v, from))).toEqual({ value: v, from });
    expect(readRoman('5000 in roman numerals')).toBe('range');
  });
});

describe('word count', () => {
  it('counts', () => {
    expect(count("It's a well-known fact. Isn't it? Yes")).toMatchObject({ words: 7, sentences: 3, paragraphs: 1 });
    expect(count('')).toMatchObject({ words: 0, sentences: 0, characters: 0 });
    expect(count('One.\n\nTwo.')).toMatchObject({ words: 2, sentences: 2, paragraphs: 2 });
    expect(count('👍 ok').characters).toBe(4);
  });
  it('keeps the text as written', () => {
    expect(readWords('word count: To be, or Not')).toEqual({ text: 'To be, or Not', letters: false });
    expect(readWords('how many letters in banana')).toEqual({ text: 'banana', letters: true });
  });
});

describe('QR codes', () => {
  it('reads back anything typed into its box', () => {
    for (const t of ['bbc.co.uk', 'for sale', 'to Mum', 'Hello ', 'generator', 'a: b']) expect(readQr(qrQuestion(t))?.text, t).toBe(t);
    expect([contents('bbc.co.uk/news'), contents('hello there'), contents('https://a.com')]).toEqual(['https://bbc.co.uk/news', 'hello there', 'https://a.com']);
  });
});

describe('timers with names', () => {
  it.each([
    ['timer 10 minutes pasta', 600, 'pasta'], ['10 minute pasta timer', 600, 'pasta'], ['pasta timer 10 min', 600, 'pasta'], ['timer for eggs 6 min', 360, 'eggs'], ['timer 1 hour 30 min for the Roast', 5400, 'Roast'],
    ['set a timer for 5 minutes called tea', 300, 'tea'], ['timer 5:30 bread', 330, 'bread'], ['timer 1 hour and 30 min', 5400, ''], ['timer 5 minu', 300, ''],
  ])('%s', (q, seconds, name) => expect(readTimer(q)).toEqual({ kind: 'timer', seconds, name }));
  it('any name typed reads back the same', () => {
    for (const typed of ['for tea', 'my tea ', '5 min', 'timer', 'a', 'min', 'Bake: 2']) {
      const name = cleanName(typed);
      expect(readTimer(timerQuestion(300, name)), typed).toEqual({ kind: 'timer', seconds: 300, name });
    }
  });
});

describe('games', () => {
  it('hard never loses at noughts and crosses', () => {
    const play = (b: Board, me: 'X' | 'O'): void => {
      if (winner(b) || !free(b).length) return void expect(winner(b)?.mark).not.toBe(me === 'X' ? 'O' : 'X');
      if (turn(b) === me) return play(put(b, reply(b, 'hard', () => 0), me), me);
      for (const i of free(b)) play(put(b, i, turn(b)), me);
    };
    play(Array(9).fill(null), 'O');
    // Going first, from its opening move on
    play(put(Array(9).fill(null), 4, 'X'), 'X');
  });
  it('marks a word guess, using up each letter once', () => {
    const m = (g: string, a: string) => mark(g, a).map((x) => x[0]).join('');
    expect(m('crane', 'crane')).toBe('rrrrr');
    // One of the two Es is in the right place, so the other has nothing left
    expect(m('geese', 'crane')).toBe('nnnnr');
    // Two Ls guessed, one in the word
    expect(m('llama', 'blaze')).toBe('nrrnn');
    expect(keyMarks(['geese', 'stare'], 'crane')).toMatchObject({ g: 'no', e: 'right', a: 'right', r: 'near' });
  });
  it('has a word for every day, and they can all be typed', () => {
    expect(ANSWER_COUNT).toBeGreaterThan(1500);
    expect(Number.isInteger(ANSWER_COUNT)).toBe(true);
    expect(wordOfTheDay(new Date(2027, 0, 1, 9))).toBe(wordOfTheDay(new Date(2027, 0, 1, 23)));
    const seen = new Set(Array.from({ length: ANSWER_COUNT }, (_, i) => wordOfTheDay(new Date(2027, 0, 1 + i))));
    expect(seen.size).toBe(ANSWER_COUNT);
    expect([...seen].every((w) => /^[a-z]{5}$/.test(w) && isWord(w))).toBe(true);
    expect(isWord(randomWord())).toBe(true);
    expect(isWord('zzzzz')).toBe(false);
  });
  it('every daily puzzle can be done, and is the same all day', () => {
    for (let d = 0; d < 40; d++) {
      const p = daily(new Date(2027, 0, 1 + d, 9));
      expect(daily(new Date(2027, 0, 1 + d, 23))).toEqual(p);
      const lines = solve(p.numbers, p.target)!;
      expect(lines.at(-1)!.is).toBe(p.target);
      const have = [...p.numbers];
      for (const l of lines) {
        for (const n of [l.a, l.b]) (expect(have).toContain(n), have.splice(have.indexOf(n), 1));
        have.push(l.is);
      }
    }
    expect(puzzle(seeded(3)).numbers).toHaveLength(6);
  });
  it('knows its names', () => expect(['games', 'tic-tac-toe', 'play snake', "today's puzzle", 'wordle', 'daily word', 'snake plus'].map((q) => readGame(q)?.game)).toEqual(['menu', 'noughts', 'snake', 'numbers', 'wordle', 'wordle', 'snake']));
});

describe('the other subjects', () => {
  const forms = (q: string) => (route(q, topics) as { problem: { forms: string[] } }).problem.forms.join(' ');
  it.each([
    ['conjugate dormir in the present', 'duermo duermes duerme dormimos dormís duermen'],
    ['conjugate dormir in the preterite', 'dormí dormiste durmió dormimos dormisteis durmieron'],
    ['conjugate jugar in the preterite', 'jugué jugaste jugó jugamos jugasteis jugaron'],
    ['conjugate almorzar in the present', 'almuerzo almuerzas almuerza almorzamos almorzáis almuerzan'],
    ['conjugate buscar in the preterite', 'busqué buscaste buscó buscamos buscasteis buscaron'],
    ['conjugate hacer in the conditional', 'haría harías haría haríamos haríais harían'],
    ['conjugate finir in the present', 'finis finis finit finissons finissez finissent'],
    ['conjugate manger in the present', 'mange manges mange mangeons mangez mangent'],
    ['conjugate commencer in the imparfait', 'commençais commençais commençait commencions commenciez commençaient'],
    ['conjugate vendre in the future in French', 'vendrai vendras vendra vendrons vendrez vendront'],
    ['conjugate prendre in the imparfait', 'prenais prenais prenait prenions preniez prenaient'],
    ['conjugate arbeiten in the present', 'arbeite arbeitest arbeitet arbeiten arbeitet arbeiten'],
    ['conjugate lesen in the present', 'lese liest liest lesen lest lesen'],
    ['conjugate tanzen in the present', 'tanze tanzt tanzt tanzen tanzt tanzen'],
  ])('%s', (q, want) => expect(forms(q)).toBe(want));
  it('says when only the accents are missing', () => expect(open('nosotros form of hablar in the imperfect', 'spanish')!.check('hablabamos')).toMatchObject({ status: 'partial' }));
  it.each([
    ['when did ww2 end', '1945'], ['when did the civil war start', '1861'], ['moon landing', '1969'], ['capital of the uk', 'London'], ['texas capital', 'Austin'], ['what is the powerhouse of the cell', 'mitochondria'], ['metaphor', 'metaphor'],
  ])('knows %s', (q, want) => expect(route(q, topics)).toMatchObject({ problem: { fact: { answer: want } } }));
  it('has a year, a term or a place for everything, with no two questions the same', () => {
    for (const fs of Object.values(FACTS)) {
      expect(new Set(fs.map((f) => f.ask)).size).toBe(fs.length);
      for (const f of fs) {
        expect(findFact(f.ask, Object.entries(FACTS).find(([, l]) => l === fs)![0] as FactSubject), f.ask).toBe(f);
        expect(checkFact(f, f.answer).status, f.ask).toBe('correct');
        if (f.set === 'date') expect(f.answer).toMatch(/^(?:-?\d{2,4})$/);
      }
    }
    expect(FACTS.geography.filter((f) => f.set === 'state')).toHaveLength(50);
  });
  it.each([['theme', 'lookup'], ['national parks', 'lookup'], ['power rangers', 'lookup'], ['ab x ab', 'algebra'], ['formula 1', 'lookup'], ['capital one', 'lookup'], ['image processing', 'lookup'], ['when is thanksgiving', 'dates'], ['dire wolf', 'lookup']])('leaves %s to %s', (q, want) => expect((route(q, topics) as { module?: { id: string } }).module?.id).toBe(want));
});

describe('practice', () => {
  it('reads back every topic', () => {
    for (const k of [...SKILLS, ...MIXES]) expect(readPractice(practiceQuestion(k.id)), k.id).toEqual({ topic: k.id });
    expect(readPractice('practise')).toEqual({ topic: null });
    expect(readPractice('practise piano')).toBeNull();
    for (const k of SKILLS) expect(topics.some((t) => t.id === k.id), k.id).toBe(true);
  });

  // Marks a right answer right, and a wrong one wrong, for every kind of question it asks
  it.each<[string, string, string]>([
    ['2/3 + 1/4', '11/12', '3/7'], ['17/5 as a mixed number', '3 2/5', '2 3/5'], ['3/5 of 40', '24', '25'], ['3/8 as a decimal', '0.375', '0.38'],
    ['increase £80 by 15%', '£92', '95'], ['percentage change from 40 to 50', '25%', '20'], ['after a 20% increase it costs £60', '50', '48'], ['30 as a percentage of 120', '25', '30'],
    ['share £60 between Amy and Ben in the ratio 2:3', '24, 36', '30, 30'], ['simplify 12:18', '2:3', '3:2'], ['write 4:10 in the form 1:n', '1:2.5', '1:3'], ['3 pens cost £4.20, how much do 7 cost?', '9.80', '9'], ['4 workers take 6 days to build a wall. how long would 3 workers take?', '8', '4.5'], ['the ratio of boys to girls is 3:5. there are 24 boys. how many girls?', '40', '15'],
    ['prime factors of 360', '2^3 × 3^2 × 5', '2 × 180'], ['HCF of 84 and 120', '12', '6'], ['HCF and LCM of 24 and 36', 'hcf 12, lcm 72', 'hcf 6, lcm 72'], ['factors of 36', '1, 2, 3, 4, 6, 9, 12, 18, 36', '2, 3'], ['is 91 prime?', 'no', 'yes'],
    ['2.996 to 2 dp', '3.00', '2.99'], ['round 45678 to 3 significant figures', '45700', '45600'], ['estimate 4.87 × 21.3 ÷ 0.48', '200', '999'], ['error interval for 7.4 rounded to 1 dp', '7.35 ≤ x < 7.45', '7.3 ≤ x < 7.5'],
    ['45000 in standard form', '4.5 × 10^4', '45 × 10^3'], ['3.2 × 10⁻³ as an ordinary number', '0.0032', '0.032'], ['(6 × 10⁵) × (4 × 10³)', '2.4 × 10^9', '2.4 × 10^8'],
    ['simplify √72', '6√2', '3√2'], ['(2 + √3)(1 − √3)', '-1 - √3', '1 + √3'], ['rationalise 5/√2', '5√2/2', '5/2'],
    ['3a + 2b - a + 5b', '2a + 7b', '4a + 7b'], ['factorise 6x² - 9x', '3x(2x - 3)', '3(2x - 3)'], ['3a + 2b when a = 4 and b = -1', '10', '14'], ['rearrange v = u + at for t', 't = (v - u)/a', 't = v - u'],
    ['3x - 5 < 10', 'x < 5', 'x > 5'], ['-3 < 2x + 1 ≤ 7', '-2 < x ≤ 3', '-2 < x < 3'], ['3(x - 2) = x + 4', '5', '4'],
    ['x² + 5x + 6 = 0', 'x = -2 or x = -3', 'x = 2 or x = 3'], ['x² + 4x + 1 = 0', '-2 + √3, -2 - √3', '2, 3'], ['complete the square x² + 6x + 5', '(x + 3)² - 4', '(x + 3)² + 4'], ['turning point of y = x² - 2x - 8', '(1, -9)', '(-1, -9)'], ['(x + 3)(x - 2)', 'x² + x - 6', 'x² - 6'],
    ['x³ - 6x² + 11x - 6 = 0', '1, 2, 3', '1, 2, 4'], ['x³ = 27', '3', '9'],
    ['2x + 3y = 13, x - y = 4', 'x = 5, y = 1', 'x = 1, y = 5'], ['make x the subject of y = mx + c', 'x = (y - c)/m', 'x = y - c'],
    ['nth term of 3, 7, 11, 15', '4n - 1', '4n + 3'], ['next two terms of 3, 6, 12, 24', '48, 96', '30, 36'], ['20th term of 3, 7, 11, 15', '79', '80'], ['is 151 in the sequence 3, 7, 11, 15?', 'yes', 'no'], ['first 5 terms of n² + 3', '4, 7, 12, 19, 28', '3, 4, 7, 12, 19'],
    ['y = 2x + 1', 'm = 2, c = 1', 'm = 1, c = 2'], ['(1, 3) and (4, 9)', 'y = 2x + 1', 'y = 2x + 3'], ['perpendicular to y = 2x + 1 through (4, 1)', 'y = -1/2x + 3', 'y = 2x - 7'],
    ['shorter sides 5 and 7', '8.6', '12'], ['hypotenuse 13, side 5', '12', '8'], ['is 5, 12, 13 a right-angled triangle?', 'yes', 'no'],
    ['opposite 5, hypotenuse 10, find the angle', '30', '45'], ['a = 7, b = 8, C = 60, find c', '7.5', '7'], ['sin 30', '1/2', '√3/2'], ['sin x = 0.5', '30, 150', '30'],
    ['area of a circle with radius 5 cm', '78.5', '31.4'], ['volume of a sphere radius 6 in terms of π', '288π', '144π'],
    ['mean, median, mode and range of 4, 7, 7, 9, 12', 'mean 7.8, median 7, mode 7, range 8', 'mean 7, median 7, mode 7, range 8'], ['median of 12, 5, 9, 3', '7', '9'], ['mean of 6, 7, 9, 10 and x is 8', '8', '7'],
    ['mass 1200 kg, acceleration 3 m/s², find the force', '3600 N', '400 N'], ['speed 60 mph, time 2 h, find the distance', '120 miles', '30'], ['voltage 12 V, current 2 A, find the resistance', '6', '24'],
    ['balance CH4 + O2 -> CO2 + H2O', '1, 2, 1, 2', '1, 1, 1, 2'], ['balance Fe + O2 -> Fe2O3', '4Fe + 3O2 -> 2Fe2O3', '2Fe + 3O2 -> 2Fe2O3'], ['formula of aluminum sulfate', 'Al2(SO4)3', 'AlSO4'], ['molar mass of Ca(OH)2', '74 g/mol', '57'],
    ['moles in 22 g of CO2', '0.5 mol', '2'], ['mass of CO2 made from 25 g of CaCO3: CaCO3 -> CaO + CO2', '11 g', '25'], ['percentage by mass of N in NH4NO3', '35%', '17.5%'], ['mass 10 g, volume 250 mL, find the concentration', '40 g/L', '2.5'],
    ['Bb x Bb', '3:1', '1:1'], ['AaBb x AaBb', '9:3:3:1', '3:1'], ['Rr x Rr, chance of rr', '1/4', '50%'], ['complementary strand of ATGCCTA', 'TACGGAT', 'ATGCCTA'], ['mRNA from TACGGATTC', 'AUGCCUAAG', 'ATGCCTAAG'], ['amino acids for AUGGCUUAA', 'met ala', 'Ala, Met'],
    ['image size 40 mm, actual size 20 µm, find the magnification', '2000', '2'], ['45 in binary', '101101', '101110'], ['101101 in decimal', '45', '44'], ['200 in hex', 'c8', '8C'], ['1011 + 110 in binary', '10001', '1121'], ['truth table for A and not B', '0 0 1 0', '0 1 0 0'],
    ['yo form of tener in the present', 'yo tengo', 'teno'], ['conjugate hablar in the present', 'hablo, hablas, habla, hablamos, habláis, hablan', 'hablo, hablas, habla, hablamos, hablais, hablan'], ['tu form of avoir in the future', 'tu auras', 'as'], ['wir form of machen in the perfect', 'wir haben gemacht', 'haben macht'],
    ['In what year was the Boston Tea Party?', '1773', '1776'], ['What is the capital of Texas?', 'austin', 'Houston'], ['What do you call a comparison using "like" or "as"?', 'a simile', 'metaphor'], ['What kind of cell division makes two identical cells?', 'Mitosis', 'meiosis'],
  ])('marks %s', (q, right, wrong) => {
    const o = open(q, id(q))!;
    expect(o.check(right), right).toMatchObject({ status: 'correct' });
    expect(o.check(wrong).status, wrong).not.toBe('correct');
  });

  it('a round is ten different questions, all of which can be marked', () => {
    const rand = seeded(7);
    for (const k of [...SKILLS, ...MIXES]) {
      const s: Session = { topic: k.id, length: 10, asked: [] };
      for (let i = 0; i < 10; i++) {
        const a = nextQuestion(s, rand);
        const o = open(a.q, a.topic);
        expect(o, `${k.id}: ${a.q}`).not.toBeNull();
        expect(o!.check('zzz').status, a.q).not.toBe('correct');
        s.asked.push({ ...a, mark: i % 3 ? 'right' : 'wrong' });
      }
      expect(new Set(s.asked.map((a) => a.q)).size, k.id).toBe(10);
      // The second go is made from the ones that went wrong
      const again = secondGo(s);
      expect(again).toMatchObject({ length: 8, asked: [] });
      const next = nextQuestion(again, rand);
      expect(next.topic).toBe(s.asked[0].topic);
    }
  }, 60_000);
  it('has questions for every topic', () => {
    for (const k of SKILLS) expect(seedsOf(k.id).length, k.id).toBeGreaterThan(2);
  });
});

describe('history and tiles', () => {
  it('keeps the finished question, not each step on the way', () => {
    expect(continues('time in Tok', 'time in Tokyo')).toBe(true);
    expect(continues('time in Tokyo', 'weather in Leeds')).toBe(false);
    const all = added(added([], 'a', 1, false), 'b', 2, false);
    expect(added(all, 'A', 3, false).map((x) => x.q)).toEqual(['A', 'b']);
    expect(added(all, 'bc', 3, true).map((x) => x.q)).toEqual(['bc', 'a']);
  });
  it('moves tiles, but not off the ends', () => {
    expect(moved(DEFAULT, 0, 1).map((p) => p.q)).toEqual(['today', 'time', 'new year', 'moon phase']);
    expect(moved(DEFAULT, 0, -1)).toBe(DEFAULT);
  });
  it('every tile there is to start with has an answer', () => {
    for (const p of DEFAULT) expect(id(p.q)).not.toBe('error');
  });
});

describe('new topics leave the others alone', () => {
  it.each([
    ['history of rome', 'lookup'], ['games consoles', 'lookup'], ['snakes', 'lookup'], ['what is a qr code', 'lookup'], ['who invented the periodic table', 'error'], ['clock', 'time'], ['countdown to christmas', 'dates'], ['easter', 'dates'],
    ['word', 'error'], ['MCMLXVI', 'roman'], ['factors of 36', 'factors'], ['5 min', 'units'], ['gold', 'colour'],
  ])('%s → %s', (q, want) => expect(id(q)).toBe(want));
});
