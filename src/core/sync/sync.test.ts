import { describe, expect, it } from 'vitest';
import { POST } from '../../../api/sync';
import { keysFor, lock, newSyncCode, readCode, spaced, unlock } from './code';
import { merge, same } from './merge';

const q = (s: string, at: number) => ({ q: s, at });
const card = (front: string, due = 0) => ({ front, back: 'x', box: 0, due });
const deck = (name: string, ...cards: object[]) => ({ id: 'd', name, cards });

describe('merging', () => {
  it('takes whichever side changed', () => {
    const was = { haiku: 'a', gpa: [1] };
    expect(merge({ haiku: 'b', gpa: [1] }, { haiku: 'a', gpa: [2] }, was)).toEqual({ haiku: 'b', gpa: [2] });
  });
  it('joins two histories, newest first', () => expect(merge({ history: [q('B', 5), q('a', 1)] }, { history: [q('b', 9), q('c', 3)] }, null).history).toEqual([q('b', 9), q('c', 3), q('a', 1)]));
  it('lets a deletion through', () => {
    const was = { pins: [{ q: 'time' }, { q: 'news' }] };
    expect(merge({ pins: [{ q: 'time' }] }, { pins: [...was.pins, { q: 'moon phase' }] }, was).pins).toEqual([{ q: 'time' }, { q: 'moon phase' }]);
  });
  it('clears everywhere, and keeps what came after', () => expect(merge({ history: [] }, { history: [q('new', 9), q('a', 1)] }, { history: [q('a', 1)] }).history).toEqual([q('new', 9)]));
  it('merges cards within a deck', () => {
    const was = { flashcards: [deck('Spanish', card('uno'), card('dos'))] };
    const out = merge({ flashcards: [deck('Spanish', card('uno', 5), card('dos'), card('tres'))] }, { flashcards: [deck('Español', card('uno'))] }, was);
    expect(out.flashcards).toEqual([deck('Español', card('uno', 5), card('tres'))]);
  });
  it('counts answers from both', () => {
    const t = (right: number) => [{ day: 1, topic: 'x', right, wrong: 0 }];
    expect(merge({ 'practice-log': t(5) }, { 'practice-log': t(7) }, { 'practice-log': t(4) })['practice-log']).toEqual(t(8));
    expect(merge({ 'practice-log': t(5) }, { 'practice-log': t(7) }, null)['practice-log']).toEqual(t(7));
  });
  it('keeps the best of each', () => expect(merge({ 'snake-best': { a: 5 }, 'mines-best': { easy: 30 } }, { 'snake-best': { a: 9, b: 1 }, 'mines-best': { easy: 40 } }, null)).toEqual({ 'snake-best': { a: 9, b: 1 }, 'mines-best': { easy: 30 } }));
  it('has a new device take on the saved one', () => expect(merge({ haiku: 'mine' }, { haiku: 'theirs' }, null)).toEqual({ haiku: 'theirs' }));
  it('passes on what it does not know', () => expect(merge({}, { later: [1] }, {})).toEqual({ later: [1] }));
  it('survives a broken save', () => expect(merge({ history: [null] }, { history: [q('a', 1)] }, null).history).toEqual([q('a', 1)]));
  it('settles', () => {
    const [a, b] = [{ history: [q('a', 1)], pins: [{ q: 'x' }] }, { history: [q('b', 2)], pins: [{ q: 'y' }] }];
    const first = merge(a, b, null);
    expect(same(merge(b, first, b), first)).toBe(true);
    expect(merge(first, first, first)).toEqual(first);
  });
});
describe('codes', () => {
  it('reads what it writes', () => { const c = newSyncCode(); expect(readCode(` ${spaced(c).toLowerCase()} `)).toBe(c); });
  it.each(['', 'ABC', 'O'.repeat(20), 'A'.repeat(21)])('turns down “%s”', (s) => expect(readCode(s)).toBeNull());
  it('locks and unlocks, for the right code only', async () => {
    const code = newSyncCode();
    const k = await keysFor(code);
    const box = await lock({ note: 'écoute 🎧' }, k);
    expect(atob(box)).not.toContain('note');
    expect(k.id).not.toContain(code.toLowerCase());
    expect(await unlock(box, await keysFor(code))).toEqual({ note: 'écoute 🎧' });
    await expect(unlock(box, await keysFor(newSyncCode()))).rejects.toThrow();
  });
});
describe('the function', () => {
  const send = async (b: unknown, from = '1') => { const r = await POST(new Request('http://x/api/sync', { method: 'POST', headers: { 'x-forwarded-for': from }, body: JSON.stringify(b) })); return { status: r.status, ...((await r.json()) as { data?: string; tag?: string }) }; };
  const id = 'ab'.repeat(16);
  it('never writes over a save it has not seen', async () => {
    expect(await send({ op: 'read', id })).toMatchObject({ status: 200, data: null });
    const { tag } = await send({ op: 'write', id, data: 'AAAA' });
    expect((await send({ op: 'write', id, data: 'BBBB' })).status).toBe(409);
    const next = await send({ op: 'write', id, data: 'CCCC', tag });
    expect(next.status).toBe(200);
    expect((await send({ op: 'write', id, data: 'DDDD', tag })).status).toBe(409);
    expect(await send({ op: 'read', id })).toMatchObject({ data: 'CCCC' });
    await send({ op: 'delete', id });
    expect(await send({ op: 'read', id })).toMatchObject({ data: null });
  });
  it('turns away nonsense', async () => {
    expect((await send({ op: 'read', id: '../x' })).status).toBe(400);
    expect((await send({ op: 'write', id, data: '<b>' })).status).toBe(400);
    expect((await send({ op: 'write', id, data: 'A'.repeat(700_000) })).status).toBe(413);
  });
  it('has a limit', async () => {
    let last = 200;
    for (let i = 0; i < 14; i++) last = (await send({ op: 'write', id: String(i).padStart(32, '0'), data: 'AAAA' }, '9')).status;
    expect(last).toBe(429);
  });
});
