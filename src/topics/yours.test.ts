import { describe, expect, it } from 'vitest';
import { AddOnError, fill, fillAddress, looksPrivate, match, pack, picture, readAddOn, sites, unpack } from './addons/logic/addon';
import { READY, check } from './addons/logic/store';
import { mergeBoards, readBoard, sameBoard, stamp, tally, trim } from './boards/logic/board';
import type { Board, Item } from './boards/logic/board';
import { readBoardQuery } from './boards/logic/store';
import { grow, readCombine } from './combine/logic/combine';
import { readCompare, together } from './compare/logic/compare';
import { STATES } from './compare/logic/states';
import { findMine, readMine } from './mine/logic/mine';
import type { Hit } from './mine/logic/mine';
import { needs, work } from './sheets/logic/sheet';
import { TEMPLATES } from './sheets/logic/sheet';
import { show } from './sheets/logic/show';
import { readShortcut, steps } from './shortcuts/logic/shortcuts';
import '@/topics';

const LIVE: Record<string, { value: number; money: string | null }> = { 'price:apple': { value: 200, money: 'USD' }, 'price:bitcoin': { value: 50_000, money: 'USD' }, 'rate:USD:EUR': { value: 0.9, money: 'EUR' } };
const sheet = (...lines: string[]) => work(lines, (k) => LIVE[k]).map((r) => (r.kind === 'value' ? show(r) : r.kind));

describe('sheets', () => {
  it.each([
    [['rent = $900', 'pay = $1,200', 'left = pay - rent'], ['$900', '$1,200', '$300']],
    [['left = pay - rent', 'pay = 1200', 'rent = 900'], ['300', '1,200', '900']],
    [['bill = $50', 'tip = 20% of bill', 'with tip = bill + 20%'], ['$50', '$10', '$60']],
    [['tax = 12%', 'pay = $576', 'take home = pay - tax'], ['12%', '$576', '$506.88']],
    [['a = 2', 'b = 3', 'total', '', 'c = 4', 'total', 'average'], ['2', '3', '5', 'blank', '4', '4', 'error']],
    [['a = 2', 'b = 4', 'mean = average'], ['2', '4', '3']],
    [['30% off $80'], ['$56']],
    [['food = $80 * 4 weeks'], ['$320']],
    [['goal = $2000', 'a week = $60', 'weeks = goal / a week'], ['$2,000', '$60', '33.33']],
    [['price of Apple * 3', '3 * apple stock'], ['$600', '$600']],
    [['usd = 100', '50 USD in EUR'], ['100', '€45']],
    [['rent = 5', 'rent two = 7', 'x = rent two + rent'], ['5', '7', '12']],
    [['# Bills', 'Money in:', '// nothing', 'x = 1 // one'], ['head', 'head', 'blank', '1']],
    [['x = 1', 'x = x + 1', 'x'], ['1', '2', '2']],
    [['0.1 + 0.2', '-5 + 3', '2^10', '10 - 3 - 2'], ['0.3', '-2', '1,024', '5']],
    [['a = -4', 'b = a ^ 2', 'c = 10 - a'], ['-4', '16', '14']],
  ])('%j', (lines, want) => expect(sheet(...lines)).toEqual(want));
  it('says when lines go round in a circle, and carries on with the rest', () => {
    const r = work(['a = b + 1', 'b = a + 1', 'c = 3'], () => null);
    expect(r[0]).toMatchObject({ kind: 'error', message: 'This goes round in a circle.' });
    expect(r[2]).toMatchObject({ value: 3 });
  });
  it('waits for prices, and knows which it needs', () => {
    expect(work(['x = price of Apple'], () => undefined)[0]).toEqual({ kind: 'wait' });
    expect(needs(['apple = price of Apple', 'e = apple * 1 USD in EUR'])).toEqual(['price:apple', 'rate:USD:EUR']);
  });
  it.each(TEMPLATES.map((t) => [t.name, t.lines] as const))('%s has no mistakes in it', (_, lines) => expect(sheet(...lines)).not.toContain('error'));
  it('adds up the budget', () => expect(sheet(...TEMPLATES[0].lines).slice(-2)[0]).toBe('$1,405'));
});

describe('what if', () => {
  const month = (y: number, m: number) => Date.UTC(y, m, 1) / 1000;
  // Each is stamped at the start of the month, and is the price at the end of it
  const prices: [number, number][] = [[month(2019, 10), 10], [month(2019, 11), 20], [month(2020, 0), 40], [month(2020, 1), 50], [month(2020, 2) + 9999, 100]];
  it('buys at the price from the end of the month before', () => expect(grow(prices, 100, false, 2020, 0)).toMatchObject({ put: 100, now: 500, late: false }));
  it('puts in every month, but not today', () => expect(grow(prices, 100, true, 2020, 0)).toMatchObject({ put: 300, now: 500 + 250 + 200 }));
  it("doesn't count this month twice", () => expect(grow([...prices, [month(2020, 2) + 99_999, 100]], 100, true, 2020, 0)?.put).toBe(300));
  it('says when the prices start later', () => expect(grow(prices, 100, false, 2000, 0)).toMatchObject({ now: 1000, late: true }));
  it('needs some time to have passed', () => expect(grow(prices, 100, false, 2030, 0)).not.toBeNull());
  const now = new Date(2027, 0, 1);
  it.each([
    ["what if I'd bought $500 of Apple 5 years ago", { kind: 'invest', amount: 500, year: 2022, month: 0 }],
    ['$1k in nvidia since march 2018', { kind: 'invest', amount: 1000, year: 2018, month: 2 }],
    ['how many hours at 20 an hour to make $500', { kind: 'hours', rate: 20, cost: 500 }],
    ['how long to save for a ps5 at $25 a week', { kind: 'save', goal: 549, amount: 25, every: 'week' }],
  ])('%s', (q, want) => expect(readCombine(q, now)).toMatchObject(want));
  it.each(['$500 in euros', '5 in 2020', 'how many bananas can i buy with $5', 'apple in 2030', '100 in binary'])('leaves %s alone', (q) => expect(readCombine(q, now)).toBeNull());
});

describe('compare', () => {
  it('has the 50 states, which add up', () => {
    expect(STATES).toHaveLength(50);
    expect(STATES.reduce((a, s) => a + s.people, 0)).toBe(330_759_736);
    expect(Math.abs(STATES.reduce((a, s) => a + s.miles, 0) - 3_796_674)).toBeLessThan(60);
  });
  it.each([['apple vs tesla', 'market'], ['compare texas and ohio', 'states'], ['georgia vs france', 'countries'], ['iron vs gold vs silver', 'elements'], ['mercury vs mars', 'planets'], ['weather in paris vs rome', 'weather'], ['tesla vs ford stock', 'market']])('%s: %s', (q, kind) => expect(readCompare(q)?.kind).toBe(kind));
  it.each(['lakers vs celtics', 'cats vs dogs', 'apple vs apple', 'texas vs france', 'iron', 'a vs b vs c vs d vs e'])('leaves %s alone', (q) => expect(readCompare(q)).toBeNull());
  it('starts them from the same day', () => expect(together([[[0, 1], [864_000, 2], [1_728_000, 4]], [[864_000, 10], [1_728_000, 15]]])).toEqual([[[864_000, 0], [1_728_000, 100]], [[864_000, 0], [1_728_000, 50]]]));
});

describe('shortcuts', () => {
  it.each([
    ['45 minute timer + news', ['45 minute timer', 'news']],
    ['weather and news', ['weather', 'news']],
    ['12 + 30', ['12 + 30']],
    ['weather, then open.spotify.com/playlist/1', ['weather', 'open.spotify.com/playlist/1']],
    ['days between March 1 and June 25', ['days between March 1 and June 25']],
  ])('%s', (s, want) => expect(steps(s)).toEqual(want));
  it('only takes “means” when the rest can be asked', () => {
    expect(readShortcut('gym means 45 minute timer')).toMatchObject({ kind: 'teach', word: 'gym' });
    expect(readShortcut('love means never having to say sorry')).toBeNull();
    expect(readShortcut('what ephemeral means')).toBeNull();
  });
});

describe('your own stuff', () => {
  const all: Hit[] = [{ kind: 'Note', title: 'Groceries', more: 'Groceries\neggs, piñata', q: 'my notes' }, { kind: 'Card', title: 'mitochondria', more: 'the powerhouse · Biology', q: 'flashcards Biology' }, { kind: 'Asked before', title: 'biology diagram', q: 'biology diagram' }];
  it.each([['pinata', ['Groceries']], ['biology', ['biology diagram', 'mitochondria']], ['powerhouse of the cell', []], ['what is the powerhouse', ['mitochondria']], ['the', []]])('%s', (q, want) => expect(findMine(q, 9, all).map((h) => h.title).sort()).toEqual([...want].sort()));
  it('reads notes', () => {
    expect(readMine('Note: Buy Milk')).toEqual({ kind: 'note', text: 'Buy Milk' });
    expect(readMine('note values')).toBeNull();
    expect(readMine('find milk in my notes')).toEqual({ kind: 'find', text: 'milk' });
  });
});

describe('boards', () => {
  const list: Item = { id: 'l', kind: 'list', title: 'Shop', made: 1, at: 1 };
  const task = (id: string, at: number, done = false): Item => ({ id, kind: 'task', in: 'l', text: id, done, made: 1, at });
  const of = (...i: Item[]): Board => Object.fromEntries(i.map((x) => [x.id, x]));
  it('ends up the same whichever way round copies are put together', () => {
    const a = of(list, task('milk', 5, true), task('eggs', 2));
    const b = of(list, task('milk', 3), { ...task('eggs', 4), gone: true }, task('tea', 1));
    const c = of(list, { ...task('milk', 5), text: 'oat milk' } as Item);
    const ab = mergeBoards(a, b);
    expect(sameBoard(ab, mergeBoards(b, a))).toBe(true);
    expect(sameBoard(mergeBoards(ab, c), mergeBoards(a, mergeBoards(c, b)))).toBe(true);
    expect(sameBoard(mergeBoards(ab, ab), ab)).toBe(true);
    expect(ab.milk).toMatchObject({ done: true });
    expect(ab.eggs.gone).toBe(true);
  });
  it('a change always counts, even with a slow clock', () => expect(stamp(of(task('x', 900)), 'x', 500)).toBe(901));
  it('drops what was taken off long ago, and what was in it', () => {
    const b = of({ ...list, gone: true }, task('x', 1));
    expect(Object.keys(trim(b, 2))).toEqual(['l']);
    expect(trim(b, 99 * 86_400_000)).toEqual({});
  });
  it('ignores anything that is not what it should be', () => {
    expect(readBoard({ l: list, x: { ...task('x', 1), text: 5 }, y: task('z', 1), w: { id: 'w', kind: 'script', at: 1, made: 1 }, far: { ...list, id: 'far', at: 9e15 } })).toEqual({ l: list });
    expect(readBoard('no')).toEqual({});
  });
  it('counts one vote each', () => {
    const poll = { id: 'p', kind: 'poll', title: '?', options: ['a', 'b'], made: 1, at: 1 } as const;
    const vote = (me: string, pick: number): Item => ({ id: `vote:p:${me}`, kind: 'vote', in: 'p', pick, name: me, at: 1 });
    expect(tally(of({ ...poll, options: [...poll.options] }, vote('x', 0), vote('y', 0), vote('z', 1)), { ...poll, options: [...poll.options] }).map((v) => v.length)).toEqual([2, 1]);
  });
  it('only takes names it knows', () => {
    expect(readBoardQuery('Smiths board', [{ code: 'C', name: 'Smiths' }])).toEqual({ kind: 'open', code: 'C' });
    expect(readBoardQuery('chess board', [])).toBeNull();
  });
});

describe('add-ons', () => {
  const ok = { name: 'Dogs', answers: [{ when: ['dog age {n:number}'], value: '{=n * 7} years' }], examples: ['dog age 5', 'cat'] };
  const wrong = (x: object) => () => readAddOn({ ...ok, ...x });
  it('reads, matches and fills in', () => {
    const a = readAddOn(ok);
    expect(a.examples).toEqual(['dog age 5']);
    const m = match(a, 'Dog age 1,000?')!;
    expect(fill(a.answers[m.answer].value!, m.values)).toBe('7000 years');
    expect(match(a, 'dog age old')).toBeNull();
    expect(unpack(pack(a))).toEqual(a);
  });
  it('must have a word of its own, so it cannot see everything typed', () => {
    for (const when of ['{x}', 'a {x}', '{x} {y}', '? {x}', 'what is {x}', "what's the {x}", 'how many {x}', 'search for {x}', 'who {x}']) expect(wrong({ answers: [{ when: [when], value: 'x' }] })).toThrow(AddOnError);
  });
  it('only goes to fixed https sites', () => {
    for (const ask of ['http://a.com', 'https://{x}.com/', 'https://a.com{x}', 'https://a.com@b.com/', 'javascript:alert(1)', '//a.com', 'https://', 'https://192.168.1.1/', 'https://localhost/', 'https://router.local/', 'https://a.com:8080/', 'https://аpple.com/', 'https://xn--pple-43d.com/']) expect(wrong({ answers: [{ when: ['dogs {x}'], value: 'x', ask }] })).toThrow(AddOnError);
    expect(wrong({ answers: [{ when: ['dogs {x}'], value: 'x', page: 'data:text/html,hi' }] })).toThrow(AddOnError);
    expect(fillAddress('https://a.com/{x}', { x: '../?a=b&c #d' })).toBe('https://a.com/..%2F%3Fa%3Db%26c%20%23d');
    expect(fillAddress('{data.url}', {}, { url: 'javascript:alert(1)' })).toBeNull();
    expect(fillAddress('{data.url}', {}, { url: 'https://b.com/x.png' })).toBe('https://b.com/x.png');
  });
  it('only sees what is really in the data', () => {
    expect(fill('{data.constructor.name}|{data.__proto__}|{constructor}|{data.a.0.b}', {}, { a: [{ b: 3 }] })).toBe('|||3');
    expect(fill('{=data.a * 2} {=nope + 1} {=x / 0}', { x: '1' }, { a: 4 })).toMatch(/^8 \? /);
  });
  it('says who it talks to', () => expect(sites(READY[1])).toEqual({ data: ['api.github.com', 'avatars.githubusercontent.com'], pages: ['github.com'] }));
  it('never asks for secrets or calls itself Asyou', () => {
    for (const when of ['my password is {x}', 'bank login {x}', 'dogs {password}', 'credit card {x}']) expect(wrong({ answers: [{ when: [when], value: 'x' }] })).toThrow(AddOnError);
    expect(wrong({ name: 'Asyou Security' })).toThrow(AddOnError);
  });
  it("can't freeze the page", () => {
    for (const when of ['dogs {a}{b}', 'dogs {a} {b} {c} {d}', 'dogs {a}-{b}', 'dogs {a:number}{b:number}', 'dogs {a:number}x{b}']) expect(wrong({ answers: [{ when: [when], value: 'x' }] })).toThrow(AddOnError);
    expect(match(readAddOn({ ...ok, answers: [{ when: ['rug {w:number}x{h:number}'], value: 'x' }] }), 'rug 3x40')?.values).toEqual({ w: '3', h: '40' });
    // The slowest one that's let in, 12 answers of 10 each
    const slow = readAddOn({ name: 'x', answers: Array.from({ length: 12 }, () => ({ when: Array(10).fill('dogs {a} {b} {c} zzz'), value: 'x' })) });
    const start = performance.now();
    expect(match(slow, `dogs${' q'.repeat(57)}`)).toBeNull();
    expect(performance.now() - start).toBeLessThan(1000);
  });
  it('only gets pictures from sites it named', () => {
    const a = READY[1];
    expect(picture(a, 'https://avatars.githubusercontent.com/u/1')).not.toBeNull();
    for (const url of ['https://evil.com/x.png', 'https://evil.com\\@api.github.com/', 'https://api.github.com@evil.com/x', 'https://api.github.com:99/x', null]) expect(picture(a, url)).toBeNull();
    for (const image of ['https://{x}/a.png', '{x}', 'https://{data.site}/a']) expect(wrong({ answers: [{ when: ['dogs {x}'], image }] })).toThrow(AddOnError);
  });
  it('asks before sending what could be private', () => {
    for (const x of ['me@example.com', '4111 1111 1111 1111', '(555) 123-4567']) expect(looksPrivate({ x })).toBe(true);
    for (const x of ['torvalds', '2027', '1,000,000']) expect(looksPrivate({ x })).toBe(false);
  });
  it('checks ones saved before', () => { expect(check({ ...readAddOn(ok), answers: [{ when: ['what is {x}'], value: 'x' }] })).toMatch(/too broad/); expect(check(null as never)).toBeTypeOf('string'); });
  it('the ready-made ones answer their own examples', () => { for (const a of READY) { expect(a.examples.length).toBeGreaterThan(0); for (const e of a.examples) expect(match(a, e)).not.toBeNull(); } });
});
