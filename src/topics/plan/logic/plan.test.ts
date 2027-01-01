import { describe, expect, it } from 'vitest';
import { dayOf } from '@/core/log';
import { covers, makePlan, readPlan, schedule, tasksFor, title } from './plan';

const now = new Date(2027, 0, 4); // a Monday
const today = dayOf(now);

describe('reading', () => {
  it.each([
    ['algebra test Friday', 'algebra', 'test', 4],
    ['I have a chemistry final in 2 weeks', 'chemistry', 'final', 14],
    ['biology exam on January 20', 'biology', 'exam', 16],
    ['study plan for my spanish quiz tomorrow', 'spanish', 'quiz', 1],
    ['help me study for the driving exam next week', 'driving', 'exam', 7],
  ])('%s', (q, subject, what, days) => expect(readPlan(q, now)).toEqual({ kind: 'new', subject, what, date: today + days }));
  it('asks when, if it has to', () => expect(readPlan('geometry test', now)).toEqual({ kind: 'new', subject: 'geometry', what: 'test', date: null }));
  it.each(['covid test friday', 'test', 'algebra', 'weather friday', 'the final countdown'])('leaves %s alone', (q) => expect(readPlan(q, now)).toBeNull());
});

describe('planning', () => {
  it('starts with the weakest and ends with a mix', () => {
    const t = tasksFor(['a', 'b', 'c'], 5, (id) => ({ a: 0.9, b: 0.2, c: 0.5 })[id]!);
    expect(t).toEqual([{ kind: 'topic', id: 'b' }, { kind: 'topic', id: 'c' }, { kind: 'topic', id: 'a' }, { kind: 'mistakes' }, { kind: 'mix' }]);
  });
  it('fits everything in when time is short', () => {
    const t = tasksFor(covers('algebra'), 3);
    expect(t.filter((x) => x.kind === 'topic')).toHaveLength(6);
  });
  const p = makePlan({ subject: 'algebra', what: 'test', date: today + 4 }, today);
  it('has something every day before the test', () => expect(new Set(schedule(p, [], today).map((s) => s.day))).toEqual(new Set([today, today + 1, today + 2, today + 3])));
  it('ticks off a round and moves on', () => {
    const first = p.tasks[0] as { id: string };
    const s = schedule(p, [{ topic: first.id, day: today, right: 8, of: 10 }], today);
    expect(s[0]).toMatchObject({ i: 0, done: true, day: today });
    expect(s.filter((x) => !x.done).every((x) => x.day > today && x.day < p.test)).toBe(true);
  });
  it('spreads what was missed over the days left', () => {
    const s = schedule(p, [], today + 3);
    expect(s.every((x) => x.day === today + 3)).toBe(true);
  });
  it('names', () => expect(title('ap biology')).toBe('AP biology'));
});
