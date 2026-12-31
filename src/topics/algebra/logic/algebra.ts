import type { Node, Statement } from '@/core/math/ast';
import { containsNode, variablesIn } from '@/core/math/ast';
import { push, simplify } from '@/core/algebra/simplify';
import { Workspace } from '@/core/algebra/workspace';
import type { TermItem } from '@/core/algebra/workspace';
import { Fraction, gcd } from '@/core/math/fraction';
import { nodeToLatex, statementToLatex } from '@/core/math/latex';
import { NonLinearError, evaluate } from '@/core/math/linear';
import type { MTerm, Mono } from '@/core/math/multi';
import { collectTerms, isConstMono, monoDegree, monoKey, mtermTex, mtermsTex, mtermsToNode, multiTerms } from '@/core/math/multi';
import { ParseError, parseExpression, parseStatement } from '@/core/math/parser';
import type { Line, Step } from '@/core/steps/types';
import { lineLatex } from '@/core/steps/types';
import { fractionSteps, needsFractions } from './fractions';
import type { RationalFn } from './fractions';

export class AlgebraError extends Error {
  name = 'AlgebraError';
}

export type AlgebraKind = 'simplify' | 'expand' | 'factorise' | 'substitute' | 'subject';

export interface AlgebraSolution {
  kind: AlgebraKind;
  question: string;
  start: Line;
  steps: Step[];
  answer: string;
  /** For checking: the simplified terms, the value, or the original equation and subject. */
  terms?: MTerm[];
  value?: Fraction;
  subject?: { letter: string; equation: Statement; squared: boolean };
  factor?: { hcf: MTerm; inner: MTerm[] };
  /** For algebraic fractions: the simplified answer and its letter. */
  fraction?: { fn: RationalFn; v: string };
}

const wrap = <T,>(f: () => T): T => {
  try {
    return f();
  } catch (e) {
    if (e instanceof ParseError || e instanceof NonLinearError) throw new AlgebraError(e.message);
    throw e;
  }
};

// ─── Reading the request ────────────────────────────────────────────────────

export type AlgebraRequest =
  | { kind: 'simplify' | 'expand' | 'factorise'; expr: string; explicit: boolean }
  | { kind: 'substitute'; expr: string; values: Record<string, Fraction> }
  | { kind: 'subject'; equation: string; letter: string };

/** Work out what is being asked, or null if this doesn't look like an algebra request. */
export function readRequest(input: string): AlgebraRequest | null {
  const text = input.trim().replace(/[−–]/g, '-');
  const subj = /^make\s+([a-z])\s+the\s+subject(?:\s+of)?(?:\s+the\s+formula)?\s*:?\s*(.+)$/i.exec(text) ?? null;
  if (subj) return { kind: 'subject', letter: subj[1], equation: subj[2] };
  const rearr = /^rearrange\s+(.+?)\s+(?:for|to make)\s+([a-z])(?:\s+the\s+subject)?\s*$/i.exec(text);
  if (rearr) return { kind: 'subject', letter: rearr[2], equation: rearr[1] };

  const sub = /^(?:(?:find|work out|calculate|evaluate)\s+(?:the value of\s+)?)?(.+?)\s*(?:\bwhen\b|\bwhere\b|\bif\b|,)\s*((?:[a-z]\s*=\s*-?[\d./]+\s*(?:,|\band\b)?\s*)+)$/i.exec(text);
  if (sub) {
    const values: Record<string, Fraction> = {};
    for (const m of sub[2].matchAll(/([a-z])\s*=\s*(-?[\d.]+(?:\/\d+)?)/gi)) values[m[1]] = Fraction.parse(m[2]);
    if (Object.keys(values).length) return { kind: 'substitute', expr: sub[1], values };
  }

  const cmd = /^(simplify|expand(?:\s+and\s+simplify)?|multiply out|factor(?:i[sz]e)?(?: fully| completely)?)\b\s*:?\s*(.+)$/i.exec(text);
  if (cmd) {
    const c = cmd[1].toLowerCase();
    const kind = c.startsWith('fact') ? 'factorise' : c.startsWith('simp') ? 'simplify' : 'expand';
    return { kind, expr: cmd[2], explicit: true };
  }
  // A bare expression (no = or inequality sign) means "simplify it"
  // (no word of 3+ letters, so "red 0.2" or "increase 80" are never read as algebra)
  if (/[a-z]/i.test(text) && !/[<>=≤≥,;%£$]/.test(text) && !/[a-z]{3,}/i.test(text)) {
    return { kind: 'simplify', expr: text, explicit: false };
  }
  return null;
}

export function solveAlgebra(req: AlgebraRequest): AlgebraSolution {
  return wrap(() => {
    switch (req.kind) {
      case 'simplify':
      case 'expand':
        return simplifyExpression(req.expr, req.kind);
      case 'factorise':
        return factoriseExpression(req.expr);
      case 'substitute':
        return substitute(req.expr, req.values);
      case 'subject':
        return changeSubject(req.equation, req.letter);
    }
  });
}

const exprStatement = (node: Node): Statement => ({ parts: [node], ops: [] });

// ─── Simplify / expand ──────────────────────────────────────────────────────

function simplifyExpression(text: string, kind: 'simplify' | 'expand'): AlgebraSolution {
  const node = parseExpression(text);
  const vars = variablesIn(node);
  if (!vars.size) throw new AlgebraError('There are no letters in that. Try something like 3a + 2b − a.');
  // A bracket on the bottom, or a negative power of a bracket: work with it as an algebraic fraction
  if (needsFractions(node)) {
    const v = [...vars][0];
    const { start, steps, answer, result } = fractionSteps(node, v);
    steps.push({
      title: steps.length ? 'Answer' : 'Already simplified',
      latex: answer,
      explanation: steps.length ? undefined : "The top and bottom have no factor in common, so it can't be cancelled.",
      tone: 'result',
    });
    return { kind: 'simplify', question: nodeToLatex(node), start, steps, answer, fraction: { fn: result, v } };
  }
  const ws = Workspace.fromStatement(exprStatement(node), [...vars].sort()[0]);
  const start = ws.line();
  const steps: Step[] = [];
  const hasBrackets = containsNode(node, (n) => n.type === 'group');
  // Powers being multiplied, divided or raised: the index laws
  const indexLaws = containsNode(node, (n) => (n.type === 'pow' && variablesIn(n.base).size > 0) || (n.type === 'div' && variablesIn(n.right).size > 0));
  const twoBrackets = /\\right\)\s*\\left\(/.test(nodeToLatex(node)) || containsNode(node, (n) => n.type === 'pow' && n.base.type === 'group');
  const expanded = ws.expand();
  if (expanded) {
    push(steps, expanded, {
      title: hasBrackets ? 'Expand the parentheses' : 'Multiply out',
      explanation: twoBrackets
        ? 'Multiply **each** term in the first parentheses by **each** term in the second.'
        : hasBrackets
          ? 'Multiply every term inside the parentheses by what is outside it. A minus outside changes every sign inside.'
          : indexLaws
            ? 'Use the index laws: multiplying **adds** the powers ($x^3 \\times x^4 = x^7$), dividing **subtracts** them ($x^5 \\div x^2 = x^3$), and a power of a power **multiplies** them ($(x^2)^3 = x^6$). Deal with the numbers separately.'
            : 'Multiply the numbers together, then write the letters together.',
      hint: hasBrackets ? 'Multiply out the parentheses first.' : indexLaws ? 'Add the powers when multiplying, subtract them when dividing.' : 'Multiply the numbers, then the letters.',
    });
  }
  const collected = ws.collect();
  if (collected) {
    push(steps, collected, {
      title: 'Collect like terms',
      explanation: 'Like terms have exactly the same letters and powers. Slide them together and add them up.',
      hint: 'Which terms have exactly the same letters?',
    });
  }
  const answer = ws.latex();
  steps.push({
    title: steps.length ? 'Answer' : 'Already simplified',
    latex: answer,
    explanation: steps.length
      ? negativePowerNote(collectTerms(multiTerms(node)))
      : 'There are no parentheses and no like terms to collect. To take out a common factor, type "factor" first.',
    tone: 'result',
  });
  return { kind: steps.length > 1 && hasBrackets ? 'expand' : kind, question: nodeToLatex(node), start, steps, answer, terms: collectTerms(multiTerms(node)) };
}

/** "x⁻³ means 1/x³", for answers with negative powers. */
function negativePowerNote(terms: MTerm[]): string | undefined {
  const t = terms.find((x) => Object.values(x.mono).some((p) => p < 0));
  if (!t) return undefined;
  const [v, p] = Object.entries(t.mono).find(([, q]) => q < 0)!;
  return `A negative power means one over: $${v}^{${p}} = \\dfrac{1}{${v}${p === -1 ? '' : `^{${-p}}`}}$. Either way of writing it is correct.`;
}

// ─── Factorise ──────────────────────────────────────────────────────────────

/** The highest common factor of some terms, e.g. 6x² and 9x → 3x. */
export function hcfOf(terms: MTerm[]): MTerm {
  const g = terms.reduce((acc, t) => gcd(acc, t.coef.n), 0n) || 1n;
  const mono: Record<string, number> = {};
  const [first, ...rest] = terms;
  for (const [v, p] of Object.entries(first.mono)) {
    const min = Math.min(p, ...rest.map((t) => t.mono[v] ?? 0));
    if (min > 0) mono[v] = min;
  }
  const negative = terms.every((t) => t.coef.isNegative());
  return { coef: Fraction.of(negative ? -g : g), mono };
}

const divideMono = (a: Mono, b: Mono): Mono => {
  const out: Record<string, number> = {};
  for (const [v, p] of Object.entries(a)) if (p - (b[v] ?? 0) > 0) out[v] = p - (b[v] ?? 0);
  return out;
};

function factoriseExpression(text: string): AlgebraSolution {
  const node = parseExpression(text);
  const vars = variablesIn(node);
  const ws = Workspace.fromStatement(exprStatement(node), [...vars].sort()[0] ?? 'x');
  const start = ws.line();
  const steps: Step[] = [];
  simplify(ws, steps);
  const terms = ws.terms(0);
  if (terms.some((t) => !t.coef.isInteger())) throw new AlgebraError('Factoring only works with whole-number coefficients for now.');
  if (terms.length < 2) throw new AlgebraError('There is only one term, so there is nothing to factor.');
  const hcf = hcfOf(terms);
  const hcfTex = mtermTex(hcf.coef, hcf.mono, true);
  const inner = terms.map((t) => ({ coef: t.coef.div(hcf.coef), mono: divideMono(t.mono, hcf.mono) }));
  const before = ws.line();

  if (hcf.coef.eq(1) && isConstMono(hcf.mono)) {
    steps.push({
      title: "There's no common factor",
      latex: lineLatex(before),
      explanation: 'No number (other than 1) or letter goes into every term, so it does not factor this way.',
      tone: 'warning',
    });
    return { kind: 'factorise', question: nodeToLatex(node), start, steps, answer: lineLatex(before) };
  }

  // Show every term as HCF × something, with the HCF coloured
  const split: Line = terms.map((t, i) => {
    const rest = mtermTex(inner[i].coef.abs(), inner[i].mono, true);
    const sign = i === 0 ? (inner[i].coef.isNegative() !== hcf.coef.isNegative() ? '-' : '') : inner[i].coef.isNegative() !== hcf.coef.isNegative() ? '- ' : '+ ';
    return { id: t.id, tex: `${sign}\\htmlClass{text-accent}{${mtermTex(hcf.coef.abs(), hcf.mono, true)}} \\times ${rest}`, tone: 'focus' as const };
  });
  const coefPart = hcf.coef.abs().eq(1) ? '' : `$${hcf.coef.abs()}$ is the biggest number that divides ${terms.map((t) => `$${t.coef.abs()}$`).join(' and ')}`;
  const letterPart = monoDegree(hcf.mono) ? `$${mtermTex(Fraction.ONE, hcf.mono, true)}$ is in every term` : '';
  steps.push({
    title: `The greatest common factor is $${hcfTex}$`,
    frames: [split],
    latex: lineLatex(split),
    explanation: [coefPart, letterPart].filter(Boolean).join(', and ') + '.',
    hint: 'What is the biggest number, and which letters, go into every term?',
    tone: 'key',
  });
  const answer = `${hcfTex === '1' ? '' : hcfTex === '-1' ? '-' : hcfTex}\\left(${mtermsTex(inner)}\\right)`;
  const final: Line = [{ id: terms[0].id, tex: answer, tone: 'new' }];
  steps.push({
    title: 'Take it outside the parentheses',
    frames: [final],
    latex: answer,
    explanation: `Write $${hcfTex}$ outside, and what's left of each term inside. Expand it to check you get back to the start.`,
    hint: 'Divide each term by the common factor; those go inside the parentheses.',
  });
  steps.push({ title: 'Answer', latex: answer, tone: 'result' });
  return { kind: 'factorise', question: nodeToLatex(node), start, steps, answer, terms: collectTerms(multiTerms(node)), factor: { hcf, inner } };
}

// ─── Substitution ───────────────────────────────────────────────────────────

/** Replace letters with numbers, writing every multiplication with ×. */
function substituteNode(node: Node, env: Record<string, Fraction>): Node {
  const rec = (n: Node): Node => {
    switch (n.type) {
      case 'var': {
        const v = env[n.name];
        const mag = v.abs();
        const num: Node = mag.isTerminating()
          ? { type: 'num', value: mag, raw: mag.toDecimalString() }
          : { type: 'div', left: { type: 'num', value: Fraction.of(mag.n), raw: `${mag.n}` }, right: { type: 'num', value: Fraction.of(mag.d), raw: `${mag.d}` } };
        return v.isNegative() ? { type: 'group', inner: { type: 'neg', arg: num } } : num;
      }
      case 'num':
        return n;
      case 'neg':
        return { type: 'neg', arg: rec(n.arg) };
      case 'group':
        return { type: 'group', inner: rec(n.inner) };
      case 'pow':
        return { type: 'pow', base: rec(n.base), exp: rec(n.exp) };
      case 'mul':
        return { type: 'mul', left: rec(n.left), right: rec(n.right), implicit: false };
      default:
        return { ...n, left: rec(n.left), right: rec(n.right) };
    }
  };
  return rec(node);
}

function substitute(text: string, values: Record<string, Fraction>): AlgebraSolution {
  let lhs: string | null = null;
  let exprText = text;
  const formula = /^\s*([a-z])\s*=\s*(.+)$/i.exec(text);
  if (formula) {
    lhs = formula[1];
    exprText = formula[2];
  }
  const node = parseExpression(exprText);
  const needed = [...variablesIn(node)].sort();
  const missing = needed.filter((v) => !values[v]);
  if (missing.length) throw new AlgebraError(`I need a value for ${missing.join(' and ')}.`);
  const decimals = Object.values(values).some((v) => !v.isInteger()) || /\d\.\d/.test(exprText);
  const opt = { decimals };
  const ws = Workspace.fromStatement(exprStatement(node), needed[0] ?? 'x');
  const items = ws.parts[0];
  const prefix: Line = lhs ? [{ id: 'lhs', tex: `${lhs} =` }] : [];
  const start = [...prefix, ...ws.line()];
  const nodeOf = (item: (typeof items)[number]): { sign: 1 | -1; node: Node } =>
    item.kind === 'raw' ? { sign: item.sign, node: item.node } : { sign: item.coef.isNegative() ? -1 : 1, node: mtermsToNode([{ coef: item.coef.abs(), mono: item.mono }]) };
  const signed = (tex: string, sign: number, first: boolean) => (first ? (sign < 0 ? '-' : '') + tex : (sign < 0 ? '- ' : '+ ') + tex);

  const subbed: Line = items.map((item, i) => {
    const { sign, node: n } = nodeOf(item);
    let tex = nodeToLatex(substituteNode(n, values), opt);
    if (sign < 0 && (n.type === 'add' || n.type === 'sub')) tex = `\\left(${tex}\\right)`;
    return { id: item.id, tex: signed(tex, sign, i === 0), tone: 'new' };
  });
  const values_ = items.map((item) => {
    const { sign, node: n } = nodeOf(item);
    const v = evaluate(n, values);
    return sign < 0 ? v.neg() : v;
  });
  const worked: Line = items.map((item, i) => ({ id: item.id, tex: i === 0 ? values_[i].toLatex(opt) : `${values_[i].isNegative() ? '- ' : '+ '}${values_[i].abs().toLatex(opt)}`, tone: 'merge' }));
  const total = values_.reduce((a, b) => a.add(b), Fraction.ZERO);
  const valuesText = Object.entries(values)
    .filter(([k]) => needed.includes(k))
    .map(([k, v]) => `$${k} = ${v.toLatex(opt)}$`)
    .join(', ');
  const steps: Step[] = [];
  steps.push({
    title: 'Substitute the values',
    frames: [[...prefix, ...subbed]],
    latex: lineLatex([...prefix, ...subbed]),
    explanation: `Replace each letter with its number: ${valuesText}. Put negative numbers in parentheses, and remember letters next to each other mean multiply.`,
    hint: 'Swap each letter for its value. Use parentheses for negatives.',
  });
  const hasPowers = containsNode(node, (n) => n.type === 'pow');
  steps.push({
    title: items.length > 1 ? 'Work out each term' : 'Work it out',
    frames: [[...prefix, ...worked]],
    latex: lineLatex([...prefix, ...worked]),
    explanation: hasPowers
      ? 'PEMDAS: do powers before multiplying. A negative number squared is positive.'
      : 'PEMDAS: multiply before adding or subtracting. A negative times a positive is negative.',
    hint: 'Do the multiplications (and powers) before adding.',
  });
  if (items.length > 1) {
    const final: Line = [...prefix, { id: items[0].id, tex: total.toLatex(opt), tone: 'merge' }];
    steps.push({ title: 'Add them up', frames: [final], latex: lineLatex(final), explanation: 'Now add and subtract from left to right.', hint: 'Combine the numbers.' });
  }
  const answer = `${lhs ? `${lhs} = ` : ''}${total.toLatex(opt)}`;
  steps.push({ title: 'Answer', latex: answer, tone: 'result', explanation: !total.isInteger() && total.isTerminating() ? undefined : !total.isInteger() ? `That's about $${total.toNumber().toFixed(3)}$.` : undefined });
  return { kind: 'substitute', question: `${lhs ? `${lhs} = ` : ''}${nodeToLatex(node)}`, start, steps, answer, value: total };
}

// ─── Change the subject ─────────────────────────────────────────────────────

function changeSubject(text: string, s: string): AlgebraSolution {
  const stmt = parseStatement(text);
  if (stmt.ops.length !== 1 || stmt.ops[0] !== '=') throw new AlgebraError('Write it as a formula with one "=", like y = 3x + 2.');
  const vars = new Set<string>();
  stmt.parts.forEach((p) => variablesIn(p, vars));
  if (!vars.has(s)) throw new AlgebraError(`There's no ${s} in that formula.`);
  if (stmt.parts.some((p) => containsNode(p, (n) => n.type === 'div' && variablesIn(n.right).has(s)))) {
    throw new AlgebraError(`${s} is on the bottom of a fraction. That kind of rearranging isn't supported yet.`);
  }
  const ws = Workspace.fromStatement(stmt, s);
  const start = ws.line();
  const steps: Step[] = [];
  const hasS = (t: TermItem) => (t.mono[s] ?? 0) > 0;

  if (!variablesIn(stmt.parts[0]).has(s)) {
    push(steps, ws.reverse(), { title: `Swap the sides so $${s}$ is on the left`, explanation: 'An equation means the same thing either way round.', tone: 'key' });
  }
  simplify(ws, steps);
  const powers = new Set(ws.parts.flatMap((_, i) => ws.terms(i).filter(hasS).map((t) => t.mono[s])));
  if (powers.size !== 1 || ![1, 2].includes([...powers][0])) {
    throw new AlgebraError(`${s} appears with different powers, so it can't be rearranged with these steps.`);
  }
  const p = [...powers][0];

  const rightS = ws.terms(1).filter(hasS);
  if (rightS.length) {
    const desc = rightS.map((t, i) => mtermTex(t.coef.neg(), t.mono, i === 0)).join(' ');
    push(steps, ws.addToAll(rightS.map((t) => ({ coef: t.coef.neg(), mono: t.mono }))), {
      title: `Get every $${s}$ term on the left`,
      explanation: `Add $${desc}$ to both sides.`,
      hint: `There are $${s}$ terms on the right. Move them over.`,
      operation: desc,
    });
  }
  const leftOther = ws.terms(0).filter((t) => !hasS(t));
  if (leftOther.length) {
    const desc = leftOther.map((t, i) => mtermTex(t.coef.neg(), t.mono, i === 0)).join(' ');
    push(steps, ws.addToAll(leftOther.map((t) => ({ coef: t.coef.neg(), mono: t.mono }))), {
      title: `Move everything without $${s}$ to the right`,
      explanation: `Add $${desc}$ to both sides. That leaves only $${s}$ terms on the left.`,
      hint: `Which terms don't contain $${s}$? Move them to the other side.`,
      operation: desc,
    });
  }

  const sMono: Mono = { [s]: p };
  const sTex = p === 1 ? s : `${s}^{2}`;
  let left = ws.terms(0);
  if (!left.length) throw new AlgebraError(`The ${s} terms cancel out, so it can't be made the subject.`);
  const coefTerms: MTerm[] = left.map((t) => ({ coef: t.coef, mono: divideMono(t.mono, sMono) }));
  const coefTex = mtermsTex(coefTerms);
  const current = ws.line();
  const relAt = current.findIndex((t) => t.id === 'rel0');
  const rel = current[relAt];
  const rightTokens = current.slice(relAt + 1);
  // Lead with a positive term where possible: v − u rather than −u + v
  const positiveFirst = (ts: MTerm[]) => [...ts].sort((a, b) => Number(a.coef.isNegative()) - Number(b.coef.isNegative()));
  let rhs: MTerm[] = positiveFirst(ws.terms(1).map((t) => ({ coef: t.coef, mono: t.mono })));

  if (left.length > 1) {
    const fac: Line = [{ id: left[0].id, tex: `${sTex}\\left(${coefTex}\\right)`, tone: 'new' }, rel, ...rightTokens];
    steps.push({
      title: `Factor: take out $${sTex}$`,
      frames: [fac],
      latex: lineLatex(fac),
      explanation: `Every term on the left has $${sTex}$ in it, so take it outside parentheses. Now $${sTex}$ appears only once.`,
      hint: `Take $${sTex}$ out as a common factor.`,
      tone: 'key',
    });
  }

  const single = coefTerms.length === 1;
  const c = single ? coefTerms[0] : null;
  const numericCoef = c && isConstMono(c.mono) ? c.coef : null;
  let result: string;
  if (numericCoef && numericCoef.eq(1)) {
    result = mtermsTex(rhs);
  } else {
    let denom = single ? mtermTex(c!.coef, c!.mono, true) : `${coefTex}`;
    if (numericCoef && numericCoef.isNegative()) {
      // −3x = y − 2 → x = (2 − y)/3: move the minus to the top
      rhs = positiveFirst(rhs.map((t) => ({ ...t, coef: t.coef.neg() })));
      denom = numericCoef.abs().toLatex();
    }
    const divisible = numericCoef && rhs.every((t) => t.coef.div(numericCoef).isInteger());
    if (divisible && numericCoef) {
      result = mtermsTex(rhs.map((t) => ({ ...t, coef: t.coef.div(numericCoef.abs()) })));
    } else {
      result = denom === '1' ? mtermsTex(rhs) : `\\frac{${mtermsTex(rhs)}}{${denom}}`;
    }
    const divided: Line = [{ id: left[0].id, tex: sTex }, rel, { id: rightTokens[0]?.id ?? 'rhs', tex: result, tone: 'new' }];
    steps.push({
      title: `Divide both sides by $${single ? mtermTex(c!.coef, c!.mono, true) : `(${coefTex})`}$`,
      frames: [divided],
      latex: lineLatex(divided),
      explanation: `This leaves $${sTex}$ on its own.${numericCoef?.isNegative() ? ' Dividing the top and bottom by −1 makes it neater.' : ''}`,
      hint: `What is $${sTex}$ being multiplied by? Undo it.`,
    });
  }
  if (p === 2) {
    const rooted: Line = [{ id: left[0].id, tex: s }, rel, { id: rightTokens[0]?.id ?? 'rhs', tex: `\\pm\\sqrt{${result}}`, tone: 'new' }];
    steps.push({
      title: 'Square root both sides',
      frames: [rooted],
      latex: lineLatex(rooted),
      explanation: `Undo the square. Remember $\\pm$; if $${s}$ is a length, only the positive root makes sense.`,
      hint: 'How do you undo a square?',
      tone: 'key',
    });
    result = `\\pm\\sqrt{${result}}`;
  }
  left = ws.terms(0);
  const answer = `${s} = ${result}`;
  steps.push({ title: 'Answer', latex: answer, tone: 'result', explanation: `$${s}$ is now the subject: it's on its own on one side.` });
  return { kind: 'subject', question: statementToLatex(stmt), start, steps, answer, subject: { letter: s, equation: stmt, squared: p === 2 } };
}

export const termsKey = (ts: MTerm[]) => ts.map((t) => `${t.coef}:${monoKey(t.mono)}`).join('|');
