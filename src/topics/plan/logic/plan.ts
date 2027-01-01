import { dayOf } from '@/core/log';
import { storedList } from '@/core/stored';
import { readDate } from '@/topics/dates/logic/dates';
import { SKILLS, nameOf } from '@/topics/practice/logic/practice';
import type { Finished } from '@/topics/practice/logic/practice';

/** One sitting: a round on a topic, going over mistakes, a mix, or something to do away from the screen. */
export type Task = { kind: 'topic'; id: string } | { kind: 'mistakes' } | { kind: 'mix' } | { kind: 'do'; text: string };
export interface Plan {
  id: string;
  subject: string;
  /** What it's for: "test", "final"… */
  what: string;
  /** Days since 1970. */
  test: number;
  made: number;
  topics: string[];
  tasks: Task[];
  /** Tasks ticked by hand, and the day. */
  ticked: Record<number, number>;
}
export const plans = storedList<Plan>('study-plans', []);

/** What a test on each subject covers, in the order it's usually learned. */
const COVERS: [RegExp, string[]][] = [
  [/^(?:algebra(?: ?1| i)?|pre-?algebra)$/, ['algebra', 'linear', 'rearranging', 'lines', 'simultaneous', 'quadratics']],
  [/^(?:algebra ?2|algebra ii|college algebra)$/, ['quadratics', 'polynomials', 'surds', 'logs', 'sequences', 'simultaneous']],
  [/^geometry$/, ['area', 'pythagoras', 'trigonometry', 'lines', 'ratio']],
  [/^(?:math|maths|mathematics|sat math|act math|sat|act|psat|gcse maths?)$/, ['algebra', 'linear', 'percentages', 'ratio', 'lines', 'quadratics', 'area', 'averages']],
  [/^(?:pre-?calc(?:ulus)?)$/, ['trigonometry', 'logs', 'polynomials', 'sequences', 'limits']],
  [/^(?:(?:ap )?calc(?:ulus)?(?: (?:ab|bc|1|2|i|ii))?)$/, ['limits', 'derivatives', 'integrals', 'logs']],
  [/^(?:(?:ap )?stat(?:s|istics)?)$/, ['averages', 'statistics']],
  [/^(?:(?:ap )?chem(?:istry)?)$/, ['atoms', 'chemistry', 'chemistry-sums', 'acids', 'empirical', 'chemistry-terms']],
  [/^(?:(?:ap )?physics(?: 1| 2)?)$/, ['physics', 'projectiles', 'circuits', 'half-life', 'physics-terms']],
  [/^(?:(?:ap )?bio(?:logy)?)$/, ['biology', 'genetics', 'populations', 'biology-sums']],
  [/^(?:science|physical science)$/, ['physics', 'chemistry', 'biology', 'physics-terms', 'chemistry-terms']],
  [/^(?:(?:ap )?(?:comp(?:uter)? ?sci(?:ence)?|cs|computing))$/, ['computing', 'file-sizes', 'computer-science']],
  [/^(?:(?:ap )?(?:us |american )?history|apush|social studies)$/, ['us-history', 'government', 'geography']],
  [/^(?:(?:ap )?(?:us )?(?:gov(?:ernment)?|civics))$/, ['government', 'us-history']],
  [/^(?:(?:ap )?econ(?:omics)?|macro|micro)$/, ['economics', 'economics-sums', 'markets']],
  [/^(?:(?:ap )?psych(?:ology)?)$/, ['psychology']],
  [/^(?:english|ela|(?:ap )?lit(?:erature)?)$/, ['english']],
];
/** The practice topics a subject covers. Empty when there's nothing here to practice for it. */
export function covers(subject: string): string[] {
  const s = subject.toLowerCase().trim();
  const group = COVERS.find(([re]) => re.test(s));
  if (group) return group[1];
  const one = SKILLS.find((k) => [k.name.toLowerCase(), nameOf(k.id).toLowerCase(), k.id, ...(k.also?.split(',') ?? [])].includes(s) || `${s}s` === k.name.toLowerCase());
  return one ? [one.id] : [];
}

export type PlanQuery =
  | { kind: 'all' }
  | { kind: 'saved'; subject: string }
  /** date is null until one is given. */
  | { kind: 'new'; subject: string; what: string; date: number | null };

const WHAT = '(tests?|exams?|quiz(?:zes)?|finals?|mid-?terms?|assessment|unit test|final exam|mid-?term exam)';
export function readPlan(input: string, now = new Date()): PlanQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (/^(?:(?:show |see |open )?(?:me )?my )?(?:study|revision) (?:plans?|schedule)$|^(?:make|create|start) (?:me )?a (?:study|revision) plan$/.test(s)) return { kind: 'all' };
  let m = /^my (.+?) (?:study |revision )?plan$/.exec(s);
  if (m) return { kind: 'saved', subject: m[1] };
  // Everything around it: "I have a", "study plan for my", "help me study for the"
  const asked = /\b(?:study|stud(?:y|ying) for|revise|revision|plan|prep(?:are)?)\b/.test(s);
  const body = s.replace(/^(?:(?:i(?:'ve| have)?(?: got)?|we have|there's|help me|make me|make|create|give me|can you|please) )*(?:(?:an? )?(?:study|revision) plan (?:for )?)?(?:(?:study(?:ing)?|revise|prep(?:are)?|plan) (?:for )?)?(?:(?:my|an?|the|our) )?/, '');
  m = new RegExp(`^(.+?) ${WHAT}(?: (?:is |coming up )?(?:on |in |by |at )?(.+))?$`).exec(body);
  if (!m) return null;
  const [, subject, what, when] = m;
  if (subject.split(' ').length > 4 || !/^[a-z][a-z0-9 &'-]+$/.test(subject)) return null;
  let date: number | null = null;
  if (when) {
    const inDays = /^(?:(\d+|an?|one|two|three|four|five|six) )(day|week)s?(?: from now| time)?$/.exec(when);
    if (inDays) {
      const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }[inDays[1]] ?? Number(inDays[1]);
      date = dayOf(now) + n * (inDays[2] === 'week' ? 7 : 1);
    } else {
      const d = readDate(when, now)?.date;
      if (!d) return null;
      date = dayOf(d);
    }
    if (date < dayOf(now) || date > dayOf(now) + 366) return null;
  }
  // "Driving test" is only for here if it's asked about like something to study for
  if (!covers(subject).length && !(asked && date !== null)) return null;
  return { kind: 'new', subject, what: what.replace(/(?<!z)s$|zes$/, '').replace(/^mid-?term.*/, 'midterm').replace(/^final exam$/, 'final'), date };
}

/**
 * The sessions, weakest topic first. Each topic comes round again after a gap, since that's what makes it stick,
 * with time for mistakes along the way and a mix the day before.
 */
export function tasksFor(topics: string[], days: number, weakness: (id: string) => number = () => 0.5): Task[] {
  const n = Math.max(1, Math.min(days, 28));
  if (!topics.length) {
    const steps = ['Gather your notes and list what the test covers', 'Read over your notes and mark what you are unsure of', 'Make flashcards for the key facts', 'Go through your flashcards', 'Go over the parts you marked', 'Do a practice test without notes', 'Go over what you missed'];
    return Array.from({ length: n }, (_, i): Task => ({ kind: 'do', text: i < steps.length ? steps[i] : i % 2 ? 'Go through your flashcards' : 'Do another practice test without notes' }));
  }
  const order = [...topics].sort((a, b) => weakness(a) - weakness(b));
  if (n === 1) return order.length > 1 ? [{ kind: 'topic', id: order[0] }, { kind: 'mix' }] : [{ kind: 'topic', id: order[0] }];
  const out: Task[] = [];
  let next = 0;
  for (let i = 0; i < n - 1; i++) {
    if (i > 0 && i % 4 === 3) out.push({ kind: 'mistakes' });
    else out.push({ kind: 'topic', id: order[next++ % order.length] });
  }
  // With more topics than days, double up rather than leave some out
  for (; next < order.length && out.length < n * 2; next++) out.push({ kind: 'topic', id: order[next] });
  out.push({ kind: 'mix' });
  return out;
}

export const roundFor = (t: Task, p: Pick<Plan, 'topics'>): string | null => (t.kind === 'topic' ? t.id : t.kind === 'mistakes' ? 'mistakes' : t.kind === 'mix' ? (p.topics.length === 1 ? p.topics[0] : mixOf(p.topics)) : null);
const mixOf = (topics: string[]) => {
  const subjects = new Set(topics.map((t) => SKILLS.find((k) => k.id === t)?.subject));
  const only = subjects.size === 1 ? [...subjects][0] : null;
  return only === 'Math' ? 'mixed' : only === 'Advanced math' ? 'mixed-advanced' : only === 'Science' ? 'mixed-science' : 'weakest';
};
export const taskName = (t: Task): string => (t.kind === 'topic' ? nameOf(t.id) : t.kind === 'mistakes' ? 'Go over your mistakes' : t.kind === 'mix' ? 'A mix of everything' : t.text);

export interface Sitting { i: number; task: Task; day: number; done: boolean }
/** When each session falls. Finished ones stay on the day they were done; whatever's left is spread over the days that are left. */
export function schedule(p: Plan, rounds: Finished[], today: number): Sitting[] {
  const unused = rounds.filter((r) => r.day >= p.made).sort((a, b) => a.day - b.day);
  const doneOn = p.tasks.map((t, i): number | null => {
    const k = unused.findIndex((r) => r.topic === roundFor(t, p));
    if (k >= 0) return unused.splice(k, 1)[0].day;
    return p.ticked[i] ?? null;
  });
  const left = doneOn.flatMap((d, i) => (d === null ? [i] : []));
  // Something already done today? Then the rest starts tomorrow, unless the test is then
  const from = doneOn.includes(today) && p.test - today > 1 ? today + 1 : today;
  const days = Math.max(1, p.test - from);
  const at = new Map(left.map((i, k) => [i, from + Math.min(days - 1, left.length <= days ? k : Math.floor((k * days) / left.length))]));
  return p.tasks.map((task, i) => ({ i, task, day: doneOn[i] ?? at.get(i)!, done: doneOn[i] !== null })).sort((a, b) => a.day - b.day || a.i - b.i);
}
export const planQuestion = (p: Pick<Plan, 'subject'>) => `my ${p.subject} plan`;
export function makePlan(q: { subject: string; what: string; date: number }, today: number, weakness?: (id: string) => number): Plan {
  const topics = covers(q.subject);
  return { id: q.subject, subject: q.subject, what: q.what, test: q.date, made: today, topics, tasks: tasksFor(topics, q.date - today, weakness), ticked: {} };
}
/** "algebra" → "Algebra", "ap biology" → "AP biology". */
export const title = (s: string) => s.replace(/\b(?:ap|sat|act|us|cs|apush|ela|psat|gcse)\b/g, (w) => w.toUpperCase()).replace(/^[a-z]/, (c) => c.toUpperCase());
