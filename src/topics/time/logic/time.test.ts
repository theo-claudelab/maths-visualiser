import { describe, expect, it } from 'vitest';
import { dayWord, difference, momentAt, readTime, zoneOffset } from './time';

const winter = new Date('2026-01-15T12:00:00Z');
const summer = new Date('2026-07-15T12:00:00Z');

describe('time zones', () => {
  it('knows about clock changes', () => {
    expect(zoneOffset('Europe/London', winter)).toBe(0);
    expect(zoneOffset('Europe/London', summer)).toBe(60);
    expect(zoneOffset('Asia/Kolkata', winter)).toBe(330);
  });
  it('finds the moment a clock shows a time', () => {
    expect(momentAt('America/New_York', 15, 0, winter).toISOString()).toBe('2026-01-15T20:00:00.000Z');
    expect(momentAt('Europe/London', 15, 0, summer).toISOString()).toBe('2026-07-15T14:00:00.000Z');
  });
  it('says how far apart places are', () => {
    expect(difference('Europe/London', 'Asia/Tokyo', winter)).toBe('9 hours ahead');
    expect(difference('Asia/Kolkata', 'Europe/London', winter)).toBe('5 hours 30 minutes behind');
    expect(difference('Europe/Paris', 'Europe/Rome', winter)).toBe('the same time');
    expect(dayWord('America/Los_Angeles', 'Asia/Tokyo', winter)).toBe('same day');
    expect(dayWord('Europe/London', 'Asia/Tokyo', new Date('2026-01-15T20:00:00Z'))).toBe('the day after');
  });
});

describe('reading', () => {
  it('converts a time', () => {
    const q = readTime('3pm London in Tokyo', winter);
    expect(q).toMatchObject({ kind: 'convert', from: { zone: 'Europe/London' }, to: { zone: 'Asia/Tokyo' } });
    expect(q?.kind === 'convert' && q.at.toISOString()).toBe('2026-01-15T15:00:00.000Z');
    expect(readTime('12am London in Tokyo', winter)).toMatchObject({ at: new Date('2026-01-15T00:00:00Z') });
  });
  it('guesses unfinished places, but knows they are guesses', () => {
    expect(readTime('time in tok')).toMatchObject({ place: { known: { name: 'Tokyo' }, exact: false } });
    expect(readTime('what time is it in New York?')).toMatchObject({ place: { known: { zone: 'America/New_York' }, exact: true } });
    expect(readTime('time in Llanfair')).toMatchObject({ place: { known: null } });
  });
  it('manages without "in"', () => expect([readTime('time Tokyo')?.kind, readTime('tokyo time')?.kind, readTime('half time')]).toEqual(['place', 'place', null]));
  it.each(['25:00 London in Tokyo', '3:5', '13pm London in Paris', 'times 4'])('leaves %s alone', (s) => expect(readTime(s)).toBeNull());
});
