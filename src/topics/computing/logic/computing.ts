import { LOCALE } from '@/core/region';
import type { Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, unclear, words, wrong } from '@/core/worked';

export type Base = 2 | 10 | 16;
export interface ConvertProblem extends Worked {
  kind: 'convert';
  value: number;
  from: Base;
  to: Base;
}
export interface AddProblem extends Worked {
  kind: 'add';
  /** Right-aligned bits, longest first digit on the left, all the same length as the total. */
  a: string;
  b: string;
  sum: string;
  /** What was carried into each column. */
  carry: string;
}
export interface LogicProblem extends Worked {
  kind: 'logic';
  inputs: string[];
  /** Each part worked out in turn, the last being the whole thing. */
  columns: { name: string; values: boolean[] }[];
  rows: boolean[][];
}
export type ComputingProblem = ConvertProblem | AddProblem | LogicProblem;
export class ComputingError extends Error {}

const BASE_NAME: Record<Base, string> = { 2: 'binary', 10: 'decimal', 16: 'hex' };
const show = (n: number, base: Base) => n.toString(base).toUpperCase();
const sub = (s: string, base: Base) => `${words(s)}_{${base}}`;
const MOST = 1_048_575;

function convert(text: string, from: Base, to: Base): ConvertProblem {
  const value = parseInt(text, from);
  if (value > MOST) throw new ComputingError(`That's a long one. I can go up to ${MOST.toLocaleString(LOCALE)}.`);
  const [q, answer] = [show(value, from), show(value, to)];
  const steps: Step[] = [];
  const bits = show(value, 2);
  const places = (s: string, base: number) => [...s].map((d, i) => ({ d, n: parseInt(d, 16), place: base ** (s.length - 1 - i) }));
  if (to === 10) {
    const ps = places(q, from);
    steps.push({ title: 'Write the place values above the digits', latex: `\\begin{array}{${'c'.repeat(ps.length)}} ${ps.map((p) => p.place).join(' & ')} \\\\ \\hline ${ps.map((p) => words(p.d)).join(' & ')} \\end{array}`, explanation: from === 2 ? 'In binary, each place is worth **twice** the one to its right: 1, 2, 4, 8…' : 'In hex, each place is worth **16 times** the one to its right: 1, 16, 256… and A to F stand for 10 to 15.', hint: from === 2 ? 'Start with 1 on the right and keep doubling.' : 'Start with 1 on the right and keep multiplying by 16.' });
    const used = ps.filter((p) => p.n);
    steps.push({ title: from === 2 ? 'Add the places that have a 1' : 'Multiply each digit by its place, and add', latex: used.length ? `${used.map((p) => (from === 2 ? p.place : `${p.n} \\times ${p.place}`)).join(' + ')} = ${value}` : '0', explanation: from === 2 ? 'Skip the zeros.' : [...new Set(used.filter((p) => p.n > 9).map((p) => `${p.d} is ${p.n}`))].join(', ') + (used.some((p) => p.n > 9) ? '.' : ''), hint: from === 2 ? 'Which places are switched on?' : 'What number does each digit stand for?', tone: 'key' });
  } else if (from === 10) {
    const rows: [number, number, number][] = [];
    for (let n = value; n > 0 || !rows.length; n = Math.floor(n / to)) rows.push([n, Math.floor(n / to), n % to]);
    if (to === 2) {
      const on = places(bits, 2);
      let left = value;
      const lines = on.filter((p) => p.n).map((p) => { const was = left; left -= p.place; return `${was} - ${p.place} = ${left}`; });
      steps.push({ title: 'List the place values', latex: on.map((p) => p.place).join(',\\ '), explanation: `Start at 1 and keep doubling, stopping before you go past ${value}.`, hint: 'What is the biggest power of 2 that fits?' });
      steps.push({ title: 'Take away the biggest that fits, again and again', latex: `\\begin{array}{r} ${lines.join(' \\\\ ')} \\end{array}`, explanation: 'Every place you take away gets a **1**, and the ones you skip get a **0**.', hint: 'Start with the biggest place value.', tone: 'key' });
    } else {
      steps.push({ title: 'Keep dividing by 16', latex: `\\begin{array}{l} ${rows.map(([n, q2, r]) => `${n} \\div 16 = ${q2}${words(' remainder ')}${r}`).join(' \\\\ ')} \\end{array}`, explanation: 'Write down each remainder, until there is nothing left to divide.', hint: 'Divide by 16 and note the remainder.', tone: 'key' });
      steps.push({ title: 'Turn the remainders into hex digits', latex: rows.map(([, , r]) => `${r} \\to ${words(show(r, 16))}`).reverse().join(',\\; '), explanation: 'Read them from the **last** one back to the first. 10 to 15 are written A to F.', hint: 'Which way round do you read them?' });
    }
  } else {
    // Between binary and hex: four bits to a digit
    const hex = show(value, 16);
    const groups = [...hex].map((d) => parseInt(d, 16).toString(2).padStart(4, '0'));
    steps.push(
      from === 2 ? { title: 'Split it into fours, from the right', latex: groups.map(words).join('\\;\\; '), explanation: 'Add zeros at the front if the first group is short.', hint: 'One hex digit is exactly four bits.' } : { title: 'Take one digit at a time', latex: [...hex].map((d) => `${words(d)} = ${parseInt(d, 16)}`).join(',\\; '), explanation: 'One hex digit is exactly four bits. A to F are 10 to 15.', hint: 'What number is each digit?' },
      { title: from === 2 ? 'Turn each group into a hex digit' : 'Write each as four bits', latex: groups.map((g, i) => (from === 2 ? `${words(g)} = ${words(hex[i])}` : `${words(hex[i])} = ${words(g)}`)).join(',\\; '), explanation: 'Each group uses the places 8, 4, 2 and 1.', hint: 'Use 8, 4, 2, 1.', tone: 'key' },
    );
  }
  steps.push({ title: 'Answer', latex: `${sub(q, from)} = ${sub(answer, to)}`, explanation: from === 16 && to === 2 && show(value, 2).length % 4 ? 'You can leave off the zeros at the front.' : undefined, tone: 'result' });
  return {
    kind: 'convert', value, from, to, steps, start: [{ id: 'q', tex: sub(q, from) }], say: 'Write', like: { 2: '101101', 10: '45', 16: '2D' }[to],
    check(s) {
      const t = s.trim().toUpperCase().replace(/^(?:0X|0B|#)/, '').replace(/[\s,]/g, '');
      if (!(to === 2 ? /^[01]+$/ : to === 10 ? /^\d+$/ : /^[0-9A-F]+$/).test(t)) return unclear(to === 2 ? 'Binary only has 0s and 1s.' : to === 16 ? 'Hex uses 0 to 9 and A to F.' : 'Type a number.');
      if (parseInt(t, to) === value) return right();
      if (to === 2 && [...t].reverse().join('').replace(/^0+/, '') === answer) return nearly('Right digits, but the wrong way round.');
      return wrong(to === 10 ? 'Not quite. Write the place value above each digit.' : to === 2 ? 'Not quite. Start with the biggest place value that fits.' : 'Not quite. Remember 10 to 15 are A to F.');
    },
  };
}

function add(x: string, y: string): AddProblem {
  if (Math.max(x.length, y.length) > 16) throw new ComputingError('I can add up to 16 bits.');
  const total = (parseInt(x, 2) + parseInt(y, 2)).toString(2);
  const n = Math.max(total.length, x.length, y.length);
  const [a, b, sum] = [x, y, total].map((t) => t.padStart(n, '0'));
  let carry = '0';
  for (let i = n - 1; i > 0; i--) carry = (Number(a[i]) + Number(b[i]) + Number(carry[0]) > 1 ? '1' : '0') + carry;
  const over = total.length > Math.max(x.length, y.length);
  const carried = [...carry].filter((c) => c === '1').length;
  return {
    kind: 'add', a, b, sum, carry,
    steps: [
      { title: 'Line them up on the right', latex: `\\begin{array}{r} ${words(x)} \\\\ +\\; ${words(y)} \\\\ \\hline \\end{array}`, explanation: 'Put zeros in front of the shorter one if it helps.', hint: 'Which columns go together?' },
      { title: 'Add each column, starting from the right', latex: '0+1=1,\\quad 1+1=10,\\quad 1+1+1=11', explanation: `In binary, 1 + 1 is **10**: write 0 and carry 1. ${carried ? `Here you carry ${carried === 1 ? 'once' : `${carried} times`}.` : 'Here nothing is carried.'}`, hint: 'What is 1 + 1 in binary?', tone: 'key' },
      { title: 'Answer', latex: `${words(x)} + ${words(y)} = ${words(total)}`, explanation: `Check in decimal: $${parseInt(x, 2)} + ${parseInt(y, 2)} = ${parseInt(total, 2)}$.${over ? ` The answer needs one more bit than you started with. In a computer with only ${Math.max(x.length, y.length)} bits, that's an **overflow**.` : ''}`, tone: 'result' },
    ],
    start: [{ id: 'q', tex: `${words(x)} + ${words(y)}` }], say: 'Add', like: '10001',
    check(s) {
      const t = s.replace(/\s/g, '');
      if (!/^[01]+$/.test(t)) return unclear('Binary only has 0s and 1s.');
      return parseInt(t, 2) === parseInt(total, 2) ? right() : wrong('Not quite. Check your carries: 1 + 1 is 10.');
    },
  };
}

// ─── Logic ──────────────────────────────────────────────────────────────────

type Gate = { op: 'not'; of: Expr } | { op: 'and' | 'or' | 'xor' | 'nand' | 'nor'; a: Expr; b: Expr };
type Expr = string | Gate;
const value = (e: Expr, at: Record<string, boolean>): boolean => {
  if (typeof e === 'string') return at[e];
  if (e.op === 'not') return !value(e.of, at);
  const [a, b] = [value(e.a, at), value(e.b, at)];
  return { and: a && b, or: a || b, xor: a !== b, nand: !(a && b), nor: !(a || b) }[e.op];
};
const name = (e: Expr, top = true): string => {
  if (typeof e === 'string') return e;
  const s = e.op === 'not' ? `NOT ${name(e.of, false)}` : `${name(e.a, false)} ${e.op.toUpperCase()} ${name(e.b, false)}`;
  return top || e.op === 'not' ? s : `(${s})`;
};
function parseLogic(text: string): Expr {
  const s = text.replace(/[¬!~]/g, ' not ').replace(/[∧&·.]+/g, ' and ').replace(/[∨|+]+/g, ' or ').replace(/⊕/g, ' xor ').replace(/([()])/g, ' $1 ').toLowerCase().trim().split(/\s+/);
  let i = 0;
  const bad = () => new ComputingError('Use letters with AND, OR, NOT, XOR, NAND or NOR, like "truth table for (A or B) and not C".');
  const one = (): Expr => {
    const t = s[i++];
    if (t === 'not') return { op: 'not', of: one() };
    if (t === '(') {
      const e = any();
      if (s[i++] !== ')') throw new ComputingError('Missing a closing parenthesis ")".');
      return e;
    }
    if (!t || !/^[a-z]$/.test(t)) throw bad();
    return t.toUpperCase();
  };
  const level = (ops: string[], next: () => Expr) => () => { let e = next(); while (ops.includes(s[i])) e = { op: s[i++] as 'and', a: e, b: next() }; return e; };
  const any: () => Expr = level(['or', 'nor', 'xor'], level(['and', 'nand'], one));
  const e = any();
  if (i < s.length) throw bad();
  return e;
}
const GATE = { not: 'NOT swaps 0 and 1.', and: 'AND is 1 only when **both** are 1.', or: 'OR is 1 when **at least one** is 1.', xor: 'XOR is 1 when they are **different**.', nand: 'NAND is the opposite of AND: 0 only when both are 1.', nor: 'NOR is the opposite of OR: 1 only when both are 0.' };

function logic(text: string): LogicProblem {
  const e = parseLogic(text);
  const letters = new Set<string>();
  const parts: Gate[] = [];
  const walk = (x: Expr) => {
    if (typeof x === 'string') return void letters.add(x);
    if (x.op === 'not') walk(x.of);
    else walk(x.a), walk(x.b);
    if (!parts.some((p) => name(p) === name(x))) parts.push(x);
  };
  walk(e);
  if (!parts.length) throw new ComputingError('Join some letters with AND, OR or NOT.');
  const inputs = [...letters].sort();
  if (inputs.length > 4) throw new ComputingError('I can do up to four letters.');
  const rows = Array.from({ length: 2 ** inputs.length }, (_, r) => inputs.map((_, i) => ((r >> (inputs.length - 1 - i)) & 1) === 1));
  const columns = parts.map((p) => ({ name: name(p), values: rows.map((r) => value(p, Object.fromEntries(inputs.map((l, i) => [l, r[i]])))) }));
  const out = columns[columns.length - 1].values.map(Number);
  return {
    kind: 'logic', inputs, rows, columns,
    steps: [
      { title: `List every way of setting ${inputs.join(', ')}`, latex: `2^{${inputs.length}} = ${rows.length} \\text{ rows}`, explanation: 'Count up in binary so you never miss one: 0 is off (false) and 1 is on (true).', hint: 'How many different combinations are there?' },
      ...columns.map((c, i): Step => ({ title: `Work out ${c.name}`, latex: c.values.map(Number).join('\\;\\;'), explanation: GATE[parts[i].op], hint: GATE[parts[i].op].replace(/\*\*/g, ''), tone: i === columns.length - 1 ? 'key' : undefined })),
      { title: 'Answer', latex: `${words(name(e))} = ${out.join('\\;\\;')}`, explanation: out.every(Boolean) ? "It's always 1." : !out.some(Boolean) ? "It's never 1." : `It's 1 in ${out.filter(Boolean).length} of the ${rows.length} rows.`, tone: 'result' },
    ],
    start: [{ id: 'q', tex: words(name(e)) }], say: `Write the output for each row, counting up from ${'0'.repeat(inputs.length)}`, like: '0 0 1 0',
    check(s) {
      const t = s.replace(/true|t/gi, '1').replace(/false|f/gi, '0').replace(/[^01]/g, '');
      if (t.length !== out.length) return unclear(`Type ${out.length} outputs, 0 or 1, one for each row.`);
      const same = [...t].filter((c, i) => c === String(out[i])).length;
      return same === out.length ? right() : same > out.length / 2 ? nearly(`${same} out of ${out.length} rows are right.`) : wrong('Not quite. Do the part in parentheses first, and NOT before AND before OR.');
    },
  };
}

const NAMED: [RegExp, Base][] = [[/^(?:binary|base ?2)$/, 2], [/^(?:decimal|denary|base ?10)$/, 10], [/^(?:hex|hexadecimal|base ?16)$/, 16]];
const baseOf = (s: string | undefined) => NAMED.find(([re]) => s && re.test(s))?.[1];
const B = '(binary|decimal|denary|hex|hexadecimal|base ?(?:2|10|16))';

export function readComputing(input: string): ComputingProblem | null {
  const s = input.trim().replace(/[?.!]+$/, '').replace(/\s+/g, ' ').toLowerCase();
  let m = /^(?:(?:draw |make )?(?:a |the )?truth table|logic table)(?: (?:for|of))? ?:? (.+)$/.exec(s);
  if (m) return logic(m[1]);
  m = /^(?:add )?([01]{2,}) ?(?:\+|plus|and) ?([01]{1,})(?: in)? binary$/.exec(s) ?? /^binary (?:addition |add |sum )?([01]+) ?(?:\+|plus|and) ?([01]+)$/.exec(s) ?? /^add ([01]{2,}) and ([01]{2,}) in binary$/.exec(s);
  if (m) return add(m[1].replace(/^0+(?=.)/, ''), m[2].replace(/^0+(?=.)/, ''));
  m = new RegExp(`^(?:convert |change |what is |write )?(?:the )?(?:${B} (?:number )?)?(0x|0b|#)?([0-9a-f]+)(?: ?(?:in|from) ${B}| ${B})? (?:to|in|into|as) ${B}$`).exec(s);
  if (!m) return null;
  const to = baseOf(m[6])!;
  const digits = m[3];
  let from = baseOf(m[1] ?? m[4] ?? m[5]) ?? (m[2] === '0x' || m[2] === '#' ? 16 : m[2] === '0b' ? 2 : undefined);
  if (!from) {
    if (/[a-f]/.test(digits)) from = 16;
    // "1011 in decimal" can only be a question about binary
    else if (to === 10) from = /^[01]{2,}$/.test(digits) ? 2 : 16;
    else from = to === 16 && /^[01]{4,}$/.test(digits) ? 2 : 10;
  }
  // "a in binary", "add to hex": words, not numbers
  if (/^[a-f]+$/.test(digits) && !m[1] && !m[2] && !m[4] && !m[5] && digits.length !== 2 && !/^(.)\1+$/.test(digits.slice(0, digits.length > 1 ? undefined : 0))) return null;
  if (from === to) throw new ComputingError(`That's already in ${BASE_NAME[to]}.`);
  if (from === 2 && /[^01]/.test(digits)) throw new ComputingError('Binary only has 0s and 1s.');
  if (from === 10 && /\D/.test(digits)) throw new ComputingError('Decimal only uses 0 to 9.');
  return convert(digits, from, to);
}

export function similarComputing(p: ComputingProblem, rand: () => number): string {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  if (p.kind === 'add') return `${n(5, 15).toString(2)} + ${n(3, 15).toString(2)} in binary`;
  if (p.kind === 'logic') return `truth table for ${pickFrom(['A and not B', 'not A or B', 'not (A and B)', 'not (A or B)', 'A xor B', '(A or B) and not A', 'A nand B', '(A or B) and C', 'not A and not B', 'A nor B', 'A and (B or C)'], rand)}`;
  const v = n(17, 255);
  // Said in full where it could be read two ways
  return `${p.from === 10 ? '' : `${BASE_NAME[p.from]} `}${show(v, p.from)} in ${BASE_NAME[p.to]}`;
}
