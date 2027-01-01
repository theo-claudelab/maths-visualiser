import type { Worked } from '@/core/worked';
import { numberTex, pickFrom, threeFigures, words } from '@/core/worked';
import { LabError, checkNumber } from './shared';

const three = (v: number) => numberTex(threeFigures(v).value);

// ─── Half-life ──────────────────────────────────────────────────────────────

export interface HalfLifeProblem extends Worked {
  kind: 'halflife';
  start0: number;
  half: number;
  time: number;
  unit: string;
  left: number;
  amount: string;
}
const KNOWN: Record<string, [number, string]> = { 'carbon-14': [5730, 'years'], 'uranium-238': [4.47e9, 'years'], 'uranium-235': [7.04e8, 'years'], 'iodine-131': [8, 'days'], 'cobalt-60': [5.27, 'years'], 'radon-222': [3.8, 'days'], 'technetium-99m': [6, 'hours'], 'cesium-137': [30, 'years'], 'caesium-137': [30, 'years'], tritium: [12.3, 'years'], 'strontium-90': [29, 'years'], caffeine: [5, 'hours'] };
const SECONDS: Record<string, number> = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 };
const UNIT = '(seconds?|minutes?|hours?|days?|weeks?|months?|years?)';
const one = (u: string) => u.toLowerCase().replace(/s$/, '');
const N = '(\\d[\\d,]*(?:\\.\\d+)?)';
const n = (s: string) => Number(s.replace(/,/g, ''));
export function readHalfLife(input: string): HalfLifeProblem | null {
  const s = input.trim().replace(/[?.]+$/, '').replace(/\s+/g, ' ');
  if (!/half[- ]li(?:fe|ves)|\bdecay/i.test(s) && !Object.keys(KNOWN).some((k) => s.toLowerCase().includes(k) && /\bafter\b/i.test(s))) return null;
  const given = new RegExp(`half[- ]life(?: of| is| =|:)? ${N} ?${UNIT}`, 'i').exec(s) ?? new RegExp(`${N}[- ]${UNIT} half[- ]life`, 'i').exec(s);
  const known = Object.entries(KNOWN).find(([k]) => s.toLowerCase().includes(k));
  const [half, unit] = given ? [n(given[1]), `${one(given[2])}s`] : known ? known[1] : [0, ''];
  if (!half) return null;
  const rest = given ? s.replace(given[0], ' ') : s;
  const after = new RegExp(`(?:after|for|in|over) ${N} ?${UNIT}`, 'i').exec(rest);
  const sample = /(\d[\d,]*(?:\.\d+)?) ?(mg|kg|g|grams?|Bq|kBq|MBq|atoms|nuclei|counts|%)(?![a-z])/i.exec(after ? rest.replace(after[0], ' ') : rest);
  if (!after) return null;
  const factor = SECONDS[one(after[2])] / SECONDS[one(unit)];
  const time = one(after[2]) === one(unit) ? n(after[1]) : Number((n(after[1]) * factor).toPrecision(6));
  const start0 = sample ? n(sample[1]) : 100;
  const amount = sample ? sample[2].replace(/^grams?$/i, 'g') : '%';
  const lives = time / half;
  const left = start0 * 0.5 ** lives;
  const u = amount === '%' ? '\\%' : words(` ${amount}`);
  const whole = Math.abs(lives - Math.round(lives)) < 1e-9 && lives <= 8;
  return {
    kind: 'halflife', start0, half, time, unit, left, amount,
    start: [{ id: 'q', tex: `${numberTex(start0)}${u},\\ t_{1/2} = ${numberTex(half)}${words(` ${unit}`)}` }], say: 'How much is left?', like: `12.5${amount === '%' ? '%' : ` ${amount}`}`,
    check: checkNumber(left, 'Not quite. Halve it once for every half-life that passes.'),
    steps: [
      { title: 'Count the half-lives', latex: `${numberTex(time)} \\div ${numberTex(half)} = ${three(lives)}`, explanation: `${factor !== 1 && one(after[2]) !== one(unit) ? `First put both times in ${unit}: ${after[1]} ${after[2]} is ${numberTex(time).replace(/\{,\}/g, ',')}. ` : ''}${!given && known ? `${known[0][0].toUpperCase()}${known[0].slice(1)}'s half-life is ${half.toLocaleString('en-US')} ${unit}. ` : ''}Divide the time by one half-life.`, hint: 'How many half-lives fit into the time?' },
      whole
        ? { title: `Halve it ${lives === 1 ? 'once' : `${lives} times`}`, latex: Array.from({ length: lives + 1 }, (_, i) => three(start0 / 2 ** i)).join(' \\to '), explanation: 'Each half-life leaves half of what was there.', hint: 'Halve it, then halve that.', tone: 'key' }
        : { title: 'Use the decay equation', latex: `${numberTex(start0)} \\times \\left(\\tfrac12\\right)^{${three(lives)}} = ${three(left)}`, explanation: "It isn't a whole number of half-lives, so raise ½ to that power.", hint: 'Multiply by ½ to the power of the number of half-lives.', tone: 'key' },
      { title: 'Answer', latex: `${three(left)}${u}`, explanation: `${Number(((1 - 0.5 ** lives) * 100).toPrecision(3))}% of it has decayed. It never quite reaches zero.`, tone: 'result' },
    ],
  };
}
export const similarHalfLife = (_: unknown, rand: () => number) => {
  const [half, lives, unit] = [2 + Math.floor(rand() * 12), 1 + Math.floor(rand() * 5), pickFrom(['days', 'hours', 'years'], rand)];
  return `half-life ${half} ${unit}, ${pickFrom([40, 80, 120, 160, 200, 320, 640], rand)} g, after ${half * lives} ${unit}`;
};

// ─── Resistors ──────────────────────────────────────────────────────────────

export interface ResistorProblem extends Worked {
  kind: 'resistors';
  way: 'series' | 'parallel';
  each: number[];
  total: number;
  volts: number | null;
}
export function readResistors(input: string): ResistorProblem | null {
  const s = input.trim().replace(/[?.]+$/, '').toLowerCase();
  const way = /\bparallel\b/.test(s) ? 'parallel' : /\bseries\b/.test(s) ? 'series' : null;
  if (!way || !/resist|ohm|ω|Ω/i.test(input)) return null;
  const v = /(\d+(?:\.\d+)?) ?(?:v|volts?)\b/.exec(s);
  const each = [...(v ? s.replace(v[0], ' ') : s).matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  if (each.length < 2) return null;
  if (each.length > 6) throw new LabError('I can do up to 6 resistors.');
  if (each.some((r) => !r)) throw new LabError('Each resistor needs to be more than 0 Ω.');
  const total = way === 'series' ? each.reduce((a, b) => a + b) : 1 / each.reduce((a, b) => a + 1 / b, 0);
  const ohm = '\\ \\Omega';
  const volts = v ? Number(v[1]) : null;
  return {
    kind: 'resistors', way, each, total, volts, like: '12',
    start: [{ id: 'q', tex: `${each.map((r) => `${r}${ohm}`).join(',\\ ')}${words(` in ${way}`)}` }], say: 'Find the total resistance of',
    check: checkNumber(total, way === 'series' ? 'Not quite. In series, just add them.' : 'Not quite. Add 1 over each, then turn it upside down.'),
    steps: [
      { title: 'Pick the rule', latex: way === 'series' ? 'R = R_1 + R_2 + \\dots' : '\\frac{1}{R} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots', explanation: way === 'series' ? 'The current goes through one after another, so they add up.' : 'The current has more than one way to go, so the total is **smaller** than any of them.', hint: way === 'series' ? 'One path: does it get harder or easier?' : 'More paths: does it get harder or easier?', tone: 'key' },
      { title: 'Put the numbers in', latex: way === 'series' ? `R = ${each.join(' + ')}` : `\\frac{1}{R} = ${each.map((r) => `\\frac{1}{${r}}`).join(' + ')} = ${three(1 / total)}`, hint: 'Swap each letter for its number.' },
      ...(way === 'parallel' ? [{ title: 'Turn it upside down', latex: `R = \\frac{1}{${three(1 / total)}} = ${three(total)}`, explanation: 'This is the step everyone forgets.', hint: "That's 1 over R. What is R?" }] : []),
      { title: 'Answer', latex: `R = ${three(total)}${ohm}`, explanation: volts ? undefined : 'Add a voltage, like "with 12 V", to get the current too.', tone: 'result' },
      ...(volts ? [{ title: 'The current', latex: `I = \\frac{V}{R} = \\frac{${volts}}{${three(total)}} = ${three(volts / total)}${words(' A')}`, explanation: way === 'series' ? `The same everywhere. The voltage is shared: ${each.map((r) => `${threeFigures((volts * r) / total).value} V`).join(', ')}.` : `Each gets the full ${volts} V, and the current is shared: ${each.map((r) => `${threeFigures(volts / r).value} A`).join(', ')}.`, hint: "Use Ohm's law.", tone: 'result' as const }] : []),
    ],
  };
}
export const similarResistors = (p: ResistorProblem, rand: () => number) => `${p.each.map(() => pickFrom([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30], rand)).join(', ')} ohm resistors in ${p.way}`.replace(/, (\d+) ohm/, ' and $1 ohm') + (p.volts ? ` with ${pickFrom([6, 9, 12, 24], rand)} V` : '');

// ─── Projectiles ────────────────────────────────────────────────────────────

export interface ProjectileProblem extends Worked {
  kind: 'projectile';
  speed: number;
  angle: number;
  from: number;
  time: number;
  range: number;
  top: number;
}
export const G = 9.8;
export function readProjectile(input: string): ProjectileProblem | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!/\b(?:projectile|launched|thrown|kicked|fired|trajectory|cannon(?:ball)?)\b/.test(s)) return null;
  const v = /(\d+(?:\.\d+)?) ?m\/s/.exec(s);
  const a = /(\d+(?:\.\d+)?) ?(?:°|degrees?|deg\b)/.exec(s);
  const flat = /\bhorizontally\b/.test(s);
  if (!v || (!a && !flat)) return null;
  const from = Number(/(?:from|height(?: of)?|off)(?: an?)? ?(\d+(?:\.\d+)?) ?m(?!\/)/.exec(s)?.[1] ?? /(\d+(?:\.\d+)?) ?m (?:high|tall|cliff|up)/.exec(s)?.[1] ?? 0);
  const [speed, angle] = [Number(v[1]), flat ? 0 : Number(a![1])];
  if (angle > 90) throw new LabError('Use an angle from 0° to 90°.');
  if (!speed || (!angle && !from)) throw new LabError(speed ? 'Thrown flat along the ground, it lands right away. Say how high it starts, like "from 20 m".' : 'It needs some speed to go anywhere.');
  const r = (angle * Math.PI) / 180;
  const [vx, vy] = [angle === 90 ? 0 : speed * Math.cos(r), speed * Math.sin(r)];
  const time = (vy + Math.sqrt(vy * vy + 2 * G * from)) / G;
  const range = vx * time;
  const top = from + (vy * vy) / (2 * G);
  return {
    kind: 'projectile', speed, angle, from, time, range, top, like: '35.3 m',
    start: [{ id: 'q', tex: `${speed}${words(' m/s')}${words(' at ')}${angle}^\\circ${from ? words(` from ${from} m up`) : ''}` }], say: 'Find how far it goes:',
    check: checkNumber(range, 'Not quite. Time in the air comes from the upward speed, and distance from the sideways speed.'),
    steps: [
      { title: 'Split the speed in two', latex: `\\begin{array}{l} v_x = ${speed}\\cos ${angle}^\\circ = ${three(vx)} \\\\ v_y = ${speed}\\sin ${angle}^\\circ = ${three(vy)} \\end{array}`, explanation: 'Sideways and upward motion have nothing to do with each other, apart from sharing the same time.', hint: 'Use sin and cos to split it into across and up.', tone: 'key' },
      { title: 'Time in the air', latex: from ? `t = \\frac{v_y + \\sqrt{v_y^2 + 2gh}}{g} = ${three(time)}${words(' s')}` : `t = \\frac{2v_y}{g} = \\frac{2 \\times ${three(vy)}}{9.8} = ${three(time)}${words(' s')}`, explanation: from ? 'It has to come down further than it went up.' : `Gravity takes ${G} m/s off its upward speed every second, and it takes as long to fall as to rise.`, hint: 'Only the upward speed matters here.' },
      { title: 'How high it gets', latex: `h = ${from ? `${from} + ` : ''}\\frac{v_y^2}{2g} = ${three(top)}${words(' m')}`, explanation: 'At the top its upward speed is 0.', hint: 'What is its upward speed at the very top?' },
      { title: 'How far it goes', latex: `x = v_x t = ${three(vx)} \\times ${three(time)} = ${three(range)}${words(' m')}`, explanation: `Nothing slows it sideways (ignoring air).${!from && angle !== 45 && angle !== 90 ? ` 45° would go furthest, and ${90 - angle}° lands in the same place.` : ''}`, tone: 'result' },
    ],
  };
}
export const similarProjectile = (p: ProjectileProblem, rand: () => number) => `projectile ${5 + Math.floor(rand() * 36)} m/s at ${pickFrom([20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70], rand)} degrees${p.from ? ` from ${5 + Math.floor(rand() * 30)} m` : ''}`;
