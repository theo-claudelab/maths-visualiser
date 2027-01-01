import { describe, expect, it } from 'vitest';
import { POST } from '../../../../api/room';
import { LOBBY, drop, interleave, newCode, newest, playOf, readRoom, readState, table } from './room';
import type { Member, Stage } from './room';

describe('reading', () => {
  it.each([['room ABC234', 'ABC234'], ['join room abc-234', 'ABC234'], ['Room KLMNPQ', 'KLMNPQ']])('%s', (q, code) => expect(readRoom(q)).toEqual({ code }));
  it.each(['study room', 'play together', 'play with friends', 'live room', 'make a room', 'multiplayer', 'quiz race'])('%s', (q) => expect(readRoom(q)).toEqual({ code: null }));
  it.each(['room', 'room temperature', 'room length', 'living room', 'game room', 'roommate'])('leaves %s alone', (q) => expect(readRoom(q)).toBeNull());
  it('makes codes it can read', () => { const code = newCode(); expect(readRoom(`room ${code}`)).toEqual({ code }); });
});

const member = (pub: string, stage: Stage, moves?: number[]): Member => ({ pub, name: pub, since: 0, state: { stage, play: { v: stage.v, moves } } });
it('follows the newest stage, the same one for everybody', () => {
  const a: Stage = { v: 3, by: 'a', kind: 'solve', ask: { q: 'x', topic: 'linear' } };
  const b: Stage = { v: 3, by: 'b', kind: 'lobby' };
  expect(newest(LOBBY, [member('a', a), member('b', b)])).toBe(b);
  expect(newest(b, [member('a', a)])).toBe(b);
  expect(playOf(member('a', a), b)).toBeNull();
  expect(playOf(member('a', a), a)).toMatchObject({ v: 3 });
});
it('throws out what it cannot trust', () => {
  expect(readState(null)).toBeNull();
  expect(readState({ stage: { v: 1, by: 'a', kind: 'hack' }, play: {} })).toBeNull();
  expect(readState({ stage: { v: 1, by: 'a', kind: 'solve', ask: { q: 'x'.repeat(900), topic: 'linear' } } })).toBeNull();
  expect(readState({ stage: { v: 1, by: 'a', kind: 'lobby' }, play: { v: 1, moves: [0, 99, 'x'] }, wave: { e: 'rude', n: 1 } })).toMatchObject({ play: { moves: [0] } });
});
describe('boards', () => {
  it('takes turns', () => expect(interleave([0, 1], [4])).toEqual([{ at: 0, who: 0 }, { at: 4, who: 1 }, { at: 1, who: 0 }]));
  it('stops at a move out of turn', () => expect(interleave([0, 1, 2], []).length).toBe(1));
  it('sees three in a row', () => expect(table('noughts', [0, 1, 2], [3, 4])).toMatchObject({ won: { who: 0, line: [0, 1, 2] }, over: true }));
  it('sees four in a row', () => expect(table('four', [35, 36, 37, 38], [28, 29, 30]).won).toEqual({ who: 0, line: [35, 36, 37, 38] }));
  it('lets nothing float', () => expect(table('four', [0], []).cells.every((c) => c === null)).toBe(true));
  it('drops', () => { const t = table('four', [38], [31]); expect(drop(t.cells, 3)).toBe(24); });
});
describe('the function', () => {
  const send = async (b: unknown) => { const r = await POST(new Request('http://x/api/room', { method: 'POST', body: JSON.stringify(b) })); return { status: r.status, body: (await r.json()) as { me: string; members: { pub: string; name: string; state: unknown }[] } }; };
  const id = (n: number) => `visitor-number-${String(n).padStart(4, '0')}`;
  it('brings people together', async () => {
    const code = newCode();
    const a = await send({ code, id: id(1), name: 'Ann <b>', state: { n: 1 } });
    const b = await send({ code, id: id(2), name: '', state: { n: 2 } });
    expect(b.body.members.map((m) => [m.name, m.state])).toEqual([['Ann b', { n: 1 }], ['Guest', { n: 2 }]]);
    expect(JSON.stringify(b.body)).not.toContain(id(1));
    expect(a.body.me).not.toBe(b.body.me);
    await send({ code, id: id(1), leave: true });
    expect((await send({ code, id: id(2), state: null })).body.members).toHaveLength(1);
  });
  it('has a limit', async () => {
    const code = newCode();
    for (let i = 0; i < 8; i++) await send({ code, id: id(i) });
    expect((await send({ code, id: id(9) })).status).toBe(409);
  });
  it('turns away nonsense', async () => {
    expect((await send({ code: '../../x', id: id(1) })).status).toBe(400);
    expect((await send({ code: 'ABC234', id: id(1), state: 'x'.repeat(5000) })).status).toBe(413);
  });
});
