import { describe, expect, it } from 'vitest';
import { check, localTime, nextDate, readAlertData } from './logic/check';
import type { Alert, Day, Match, Price, Seen, Watch } from './logic/check';
import { readAlert } from './logic/read';

const NOW = Date.UTC(2027, 0, 1, 18); // 1 pm in New York
const MIN = 60_000;
const alert = (watch: Watch, more: Partial<Alert> = {}): Alert => ({ id: 'a', watch, made: NOW - 1000, ...more });
const seen = (s: { price?: Price; next?: Match[]; match?: Match; days?: Day[] }): Seen => ({ price: () => s.price ?? null, next: () => s.next ?? null, match: () => s.match ?? null, days: () => s.days ?? null });
const at = (price: number, before = 100): Price => ({ price, before, at: NOW / 1000, currency: 'USD' });

describe('prices', () => {
  const w: Watch = { kind: 'price', symbol: 'AAPL', name: 'Apple', way: 'above', at: 250 };
  it('goes off once, when it gets there', () => {
    expect(check(alert(w), seen({ price: at(249.99) }), NOW)).toBeNull();
    const r = check(alert(w), seen({ price: at(250) }), NOW)!;
    expect(r.send?.title).toBe('Apple is at $250.00');
    expect(check(r.alert, seen({ price: at(300) }), NOW)).toBeNull();
  });
  it('works downwards, and waits when there is no price', () => {
    expect(check(alert({ ...w, way: 'below' }), seen({ price: at(249) }), NOW)?.send).toBeTruthy();
    expect(check(alert(w), seen({}), NOW)).toBeNull();
  });
  it('a move has to be big enough, the right way, and since the alert was made', () => {
    const m: Watch = { kind: 'move', symbol: 'AAPL', name: 'Apple', way: 'down', by: 5 };
    expect(check(alert(m), seen({ price: at(94) }), NOW)?.send?.title).toBe('Apple is down 6.0% today');
    expect(check(alert(m), seen({ price: at(106) }), NOW)).toBeNull();
    expect(check(alert({ ...m, way: 'either' }), seen({ price: at(106) }), NOW)?.send).toBeTruthy();
    expect(check(alert(m, { made: NOW + MIN }), seen({ price: at(94) }), NOW)).toBeNull();
  });
});

describe('games', () => {
  const g = (inMins: number, more: Partial<Match> = {}): Match => ({ id: '7', home: { id: '1', name: 'Lakers', score: null }, away: { id: '2', name: 'Suns', score: null }, at: NOW + inMins * MIN, over: false, off: false, ...more });
  const start: Watch = { kind: 'game', team: '1', name: 'Lakers', when: 'start', every: true };
  it('says when one is about to start, once for each', () => {
    expect(check(alert(start), seen({ next: [g(45)] }), NOW)).toBeNull();
    const r = check(alert(start), seen({ next: [g(15)] }), NOW)!;
    expect(r.send?.title).toBe('Lakers play in 15 minutes');
    expect(check(r.alert, seen({ next: [g(10)] }), NOW + 5 * MIN)).toBeNull();
    expect(r.alert.over).toBe(false);
    expect(check(alert({ ...start, every: false }), seen({ next: [g(0)] }), NOW)?.alert.over).toBe(true);
  });
  it('gives the final score', () => {
    const end: Watch = { ...start, when: 'end' };
    const waiting = check(alert(end), seen({ next: [g(10)] }), NOW)!;
    expect(waiting.send).toBeNull();
    expect(check(waiting.alert, seen({ match: g(10) }), NOW + 60 * MIN)).toBeNull();
    const score = g(10, { over: true, home: { id: '1', name: 'Lakers', score: 101 }, away: { id: '2', name: 'Suns', score: 99 } });
    const r = check(waiting.alert, seen({ match: score }), NOW + 170 * MIN)!;
    expect(r.send).toMatchObject({ title: 'Lakers won 101–99', body: 'Suns 99, Lakers 101. Final.' });
    // and doesn't go back to the same one
    expect(check(r.alert, seen({ next: [g(10)] }), NOW + 175 * MIN)).toBeNull();
  });
});

describe('weather', () => {
  const day = (date: string, rain: number, more: Partial<Day> = {}): Day => ({ date, rain, snow: 0, max: 10, min: 2, ...more });
  const w: Watch = { kind: 'sky', place: 'Denver', lat: 1, lon: 1, zone: 'America/New_York', what: 'rain', at: null, f: true, date: '2027-01-02' };
  const evening = Date.UTC(2027, 0, 1, 23);
  it('looks the evening before, and gives up once the day comes', () => {
    expect(check(alert(w), seen({ days: [day('2027-01-02', 80)] }), NOW)).toBeNull();
    expect(check(alert(w), seen({ days: [day('2027-01-02', 80)] }), evening)?.send?.body).toBe('Rain is likely in Denver tomorrow: a 80% chance.');
    expect(check(alert(w), seen({ days: [day('2027-01-02', 20)] }), evening)).toBeNull();
    expect(check(alert(w), seen({}), Date.UTC(2027, 0, 2, 12))).toMatchObject({ alert: { over: true }, send: null });
  });
  it('or every morning, at most once a day', () => {
    const cold: Watch = { ...w, what: 'cold', at: 0, date: null };
    const morning = Date.UTC(2027, 0, 1, 13);
    const r = check(alert(cold), seen({ days: [day('2027-01-01', 0, { min: -5 })] }), morning)!;
    expect(r.send?.body).toBe('Denver will get down to 23° today.');
    expect(check(r.alert, seen({ days: [day('2027-01-01', 0, { min: -5 })] }), morning + MIN)).toBeNull();
    expect(check(r.alert, seen({ days: [day('2027-01-02', 0, { min: -5 })] }), morning + 24 * 60 * MIN)?.send).toBeTruthy();
  });
  it('knows what day it is elsewhere', () => {
    expect(localTime('Asia/Tokyo', NOW)).toEqual({ date: '2027-01-02', hour: 3 });
    expect(nextDate('2027-02-28')).toBe('2027-03-01');
  });
});

it('only keeps alerts that make sense', () => {
  const ok = alert({ kind: 'price', symbol: 'AAPL', name: 'Apple', way: 'above', at: 250 });
  expect(readAlertData({ ...ok, over: true, junk: 1 })).toEqual(ok);
  expect(readAlertData({ ...ok, watch: { ...ok.watch, symbol: '../../x' } })).toBeNull();
  expect(readAlertData({ ...ok, watch: { ...ok.watch, at: 'lots' } })).toBeNull();
  expect(readAlertData({ ...ok, watch: { kind: 'sky', place: 'X', lat: 1, lon: 1, zone: 'Nowhere/Land', what: 'rain', at: null, f: true, date: null } })).toBeNull();
  expect(readAlertData(null)).toBeNull();
});

it.each([
  ['tell me when Apple hits $250', { kind: 'price', symbol: 'AAPL', way: null, at: 250 }],
  ['Alert me if bitcoin falls below 50,000', { kind: 'price', symbol: 'BTC-USD', way: 'below', at: 50_000 }],
  ['let me know when tesla drops 5%', { kind: 'move', symbol: 'TSLA', way: 'down', by: 5 }],
  ['tell me every time the Celtics win', { kind: 'game', when: 'end', every: true }],
  ['notify me when the Lakers are on', { kind: 'game', when: 'start', every: false }],
  ["tell me if it's going to snow tomorrow in Boston", { kind: 'sky', what: 'snow', tomorrow: true, place: 'boston' }],
  ['tell me when it hits 100 degrees', { kind: 'sky', what: 'hot' }],
])('%s', (q, want) => expect(readAlert(q)).toMatchObject({ kind: 'new', wanted: want }));
it.each(['tell me a joke', 'tell me about Mars', 'alert', 'when is the Lakers game'])('%s is not an alert by mistake', (q) => expect(readAlert(q)?.kind === 'new').toBe(false));
