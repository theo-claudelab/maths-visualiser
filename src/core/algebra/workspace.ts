import type { Node, RelOp, Statement } from '../math/ast';
import { variablesIn } from '../math/ast';
import { Fraction } from '../math/fraction';
import { REL_LATEX, nodeToLatex } from '../math/latex';
import type { Mono } from '../math/multi';
import { isConstMono, monoCompare, monoDegree, monoKey, mtermTex, mtermsToNode, multiTerms } from '../math/multi';
import type { Line, TokenTone } from '../steps/types';
import { lineLatex } from '../steps/types';

export type TermItem = { kind: 'term'; id: string; coef: Fraction; mono: Mono; deg: number };

/** A tracked item in a line of working: either a collected term or a raw piece of the original expression. */
export type Item = TermItem | { kind: 'raw'; id: string; sign: 1 | -1; node: Node };

/** A term to add: give either a monomial, or a degree of the workspace's main letter. */
export type Delta = { coef: Fraction; mono?: Mono; deg?: number };

type Tones = Record<string, TokenTone>;

const flipOp = (r: RelOp): RelOp => ({ '<': '>', '>': '<', '<=': '>=', '>=': '<=', '=': '=' } as const)[r];

/**
 * A line of working such as `2(x + 1) ≥ x - 4` (or a chain `a < b ≤ c`),
 * where every term keeps a stable id as it is transformed. Each operation
 * mutates the workspace and returns the animation frames for the step;
 * the last frame is always the new line. Terms may use any letters; `v` is
 * the main letter that degree-based helpers refer to.
 */
export class Workspace {
  private counter = 0;

  private constructor(
    public parts: Item[][],
    public rels: RelOp[],
    readonly v: string,
    readonly opts: { decimals?: boolean },
  ) {}

  static fromStatement(stmt: Statement, v: string, opts: { decimals?: boolean } = {}): Workspace {
    const ws = new Workspace([], [...stmt.ops], v, opts);
    ws.parts = stmt.parts.map((p) => topLevelPieces(p, 1).map(({ sign, node }) => ws.rawOrTerm(sign, node)));
    return ws;
  }

  newId(prefix = 't'): string {
    return `${prefix}${++this.counter}`;
  }

  monoOf(deg: number): Mono {
    return deg === 0 ? {} : { [this.v]: deg };
  }

  private term(id: string, coef: Fraction, mono: Mono): TermItem {
    return { kind: 'term', id, coef, mono, deg: monoDegree(mono) };
  }

  /** Simple pieces like "3x" or "-5" become terms straight away; anything with brackets or fractions stays raw. */
  private rawOrTerm(sign: 1 | -1, node: Node): Item {
    const id = this.newId();
    if (isSimple(node)) return this.toTerm(id, sign, node);
    return { kind: 'raw', id, sign, node };
  }

  private toTerm(id: string, sign: 1 | -1, node: Node): Item {
    const [t] = multiTerms(node);
    return this.term(id, sign < 0 ? t.coef.neg() : t.coef, t.mono);
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  private itemTex(item: Item, first: boolean): string {
    if (item.kind === 'term') return mtermTex(item.coef, item.mono, first, this.opts);
    const body = nodeToLatex(item.node, this.opts);
    const wrapped = item.sign < 0 && (item.node.type === 'add' || item.node.type === 'sub') ? `\\left(${body}\\right)` : body;
    if (first) return (item.sign < 0 ? '-' : '') + wrapped;
    return (item.sign < 0 ? '- ' : '+ ') + wrapped;
  }

  /** The current line as tokens. `texFor` can override how individual items are drawn. */
  line(tones: Tones = {}, texFor?: (item: Item, first: boolean, plain: string) => string): Line {
    const out: Line = [];
    this.parts.forEach((part, pi) => {
      if (pi > 0) out.push({ id: `rel${pi - 1}`, tex: REL_LATEX[this.rels[pi - 1]], tone: tones[`rel${pi - 1}`] });
      if (part.length === 0) out.push({ id: `zero${pi}`, tex: '0' });
      part.forEach((item, i) => {
        const plain = this.itemTex(item, i === 0);
        out.push({ id: item.id, tex: texFor ? texFor(item, i === 0, plain) : plain, tone: tones[item.id] });
      });
    });
    return out;
  }

  latex(): string {
    return lineLatex(this.line());
  }

  /** The tex of one part, e.g. the right-hand side. */
  partLatex(pi: number): string {
    const part = this.parts[pi];
    return part.length ? part.map((item, i) => this.itemTex(item, i === 0)).join(' ') : '0';
  }

  terms(pi: number): TermItem[] {
    return this.termsOf(this.parts[pi]);
  }

  hasRaw(): boolean {
    return this.parts.some((p) => p.some((i) => i.kind === 'raw'));
  }

  /** Coefficient of v^deg (deg 0 = the constant) in part pi. */
  coef(pi: number, deg: number): Fraction {
    return this.coefOf(pi, this.monoOf(deg));
  }

  coefOf(pi: number, mono: Mono): Fraction {
    const k = monoKey(mono);
    return this.terms(pi)
      .filter((t) => monoKey(t.mono) === k)
      .reduce((a, t) => a.add(t.coef), Fraction.ZERO);
  }

  maxDegree(): number {
    return Math.max(-1, ...this.parts.flatMap((p) => this.termsOf(p).map((t) => t.deg)));
  }

  private termsOf(p: Item[]): TermItem[] {
    return p.filter((i): i is TermItem => i.kind === 'term');
  }

  // ─── Operations ───────────────────────────────────────────────────────────

  /** Multiply every piece by m to clear fractions: "4 × (x+3)/4" then "x + 3". */
  clearFractions(m: Fraction): Line[] {
    const mTex = m.toLatex(this.opts);
    const tones: Tones = {};
    this.parts.flat().forEach((i) => (tones[i.id] = 'new'));
    const f1 = this.line(tones, (item, first) => {
      const sign = item.kind === 'term' ? (item.coef.isNegative() ? -1 : 1) : item.sign;
      const body = item.kind === 'term' ? mtermTex(item.coef.abs(), item.mono, true, this.opts) : nodeToLatex(item.node, this.opts);
      const needsBrackets = item.kind === 'raw' && (item.node.type === 'add' || item.node.type === 'sub');
      const prod = `${mTex} \\times ${needsBrackets ? `\\left(${body}\\right)` : body}`;
      return first ? (sign < 0 ? '-' : '') + prod : (sign < 0 ? '- ' : '+ ') + prod;
    });
    this.parts = this.parts.map((p) =>
      p.map((item): Item => {
        if (item.kind === 'term') return { ...item, coef: item.coef.mul(m) };
        let node = scalePiece(item.node, m);
        let sign = item.sign;
        if (node.type === 'neg') {
          node = node.arg;
          sign = -sign as 1 | -1;
        }
        if (node.type === 'group' && sign > 0) node = node.inner;
        return isSimple(node) ? this.toTerm(item.id, sign, node) : { kind: 'raw', id: item.id, sign, node };
      }),
    );
    return [f1, this.line()];
  }

  /** Expand every raw piece into terms (brackets → terms), without collecting. Returns null if the line looks the same. */
  expand(): Line[] | null {
    const before = this.latex();
    this.parts = this.parts.map((p) =>
      p.flatMap((item): Item[] => {
        if (item.kind === 'term') return [item];
        const terms = multiTerms(item.node);
        // The first expanded term inherits the piece's id so it grows out of the bracket
        return terms.map((t, i) => this.term(i === 0 ? item.id : this.newId(), item.sign < 0 ? t.coef.neg() : t.coef, t.mono));
      }),
    );
    return this.latex() === before ? null : [this.line()];
  }

  /** Group like terms next to each other, then combine them. Returns null if nothing combines. */
  collect(): Line[] | null {
    const grouped = this.parts.map((p) => {
      const ts = this.termsOf(p);
      const keys: { key: string; mono: Mono }[] = [];
      for (const t of ts) if (!keys.some((k) => k.key === monoKey(t.mono))) keys.push({ key: monoKey(t.mono), mono: t.mono });
      keys.sort((a, b) => monoCompare(a.mono, b.mono));
      return keys.map((k) => ts.filter((t) => monoKey(t.mono) === k.key));
    });
    const combines = grouped.some((groups) => groups.some((g) => g.length > 1));
    if (!combines) {
      // Nothing to combine: quietly drop zero terms (like the 0 in "… = 0", which is drawn as 0 anyway)
      // rather than showing a step where nothing visibly changes
      this.parts = this.parts.map((p) => p.filter((i) => i.kind !== 'term' || !i.coef.isZero()));
      return null;
    }

    const tones: Tones = {};
    for (const groups of grouped) {
      for (const g of groups) {
        if (g.length < 2) continue;
        const sum = g.reduce((a, t) => a.add(t.coef), Fraction.ZERO);
        for (const t of g) tones[t.id] = sum.isZero() ? 'cancel' : 'merge';
      }
    }
    this.parts = grouped.map((groups) => groups.flat());
    const f1 = this.line(tones);
    this.parts = grouped.map((groups) =>
      groups.flatMap((g): Item[] => {
        const sum = g.reduce((a, t) => a.add(t.coef), Fraction.ZERO);
        return sum.isZero() ? [] : [{ ...g[0], coef: sum }];
      }),
    );
    return [f1, this.line()];
  }

  /** Add the same terms to every part (use negative coefficients to subtract). */
  addToAll(deltas: Delta[]): Line[] {
    const norm = deltas.map((d) => ({ coef: d.coef, mono: d.mono ?? this.monoOf(d.deg ?? 0) }));
    const added = this.parts.map((p) => ({ original: this.termsOf(p), fresh: norm.map((d) => this.term(this.newId('n'), d.coef, d.mono)) }));
    const t1: Tones = {};
    added.forEach(({ fresh }) => fresh.forEach((f) => (t1[f.id] = 'new')));
    this.parts = added.map(({ original, fresh }) => [...original, ...fresh]);
    const f1 = this.line(t1);

    const t2: Tones = { ...t1 };
    const results = added.map(({ original, fresh }) => {
      const kept = original.map((t) => ({ ...t }));
      const extra: TermItem[] = [];
      for (const f of fresh) {
        const partner = kept.find((t) => monoKey(t.mono) === monoKey(f.mono));
        if (!partner) {
          extra.push(f);
          continue;
        }
        const sum = partner.coef.add(f.coef);
        const tone = sum.isZero() ? 'cancel' : 'merge';
        t2[partner.id] = tone;
        t2[f.id] = tone;
        partner.coef = sum;
      }
      return [...kept.filter((t) => !t.coef.isZero()), ...extra].sort((a, b) => monoCompare(a.mono, b.mono));
    });
    const f2 = this.line(t2);
    this.parts = results;
    return [f1, f2, this.line()];
  }

  /**
   * Divide every part by a (shown as fractions, or as multiplying by n when a = 1/n).
   * If flip is set, the inequality signs reverse.
   */
  divideAll(a: Fraction, flip: boolean): Line[] {
    const aTex = a.toLatex(this.opts);
    const unit = a.abs().n === 1n && !a.isInteger() && !(this.opts.decimals && a.isTerminating());
    const k = a.inv();
    const kTex = k.isNegative() ? `\\left(${k.toLatex(this.opts)}\\right)` : k.toLatex(this.opts);
    const relTones: Tones = {};
    if (flip) this.rels.forEach((_, i) => (relTones[`rel${i}`] = 'flip'));
    const t1: Tones = { ...relTones };
    this.parts.flat().forEach((i) => (t1[i.id] = 'new'));
    const f1 = this.line(t1, (item, first) => {
      if (item.kind !== 'term') return '';
      const num = mtermTex(item.coef, item.mono, true, this.opts);
      if (unit || a.eq(-1)) {
        const factor = a.eq(-1) ? '\\left(-1\\right)' : kTex;
        const signed = item.coef.isNegative() ? `\\left(${num}\\right)` : num;
        return `${first ? '' : '+ '}${factor} \\times ${signed}`;
      }
      return `${first ? '' : '+ '}\\frac{${num}}{${aTex}}`;
    });
    this.parts = this.parts.map((p) => this.termsOf(p).map((t) => ({ ...t, coef: t.coef.div(a) })));
    if (flip) this.rels = this.rels.map(flipOp);
    return [f1, this.line(relTones)];
  }

  /** Swap the two sides (or reverse a chain); the signs turn round so the meaning is unchanged. */
  reverse(): Line[] {
    this.parts = [...this.parts].reverse();
    this.rels = [...this.rels].reverse().map(flipOp);
    const tones: Tones = {};
    this.rels.forEach((_, i) => (tones[`rel${i}`] = 'focus'));
    return [this.line(tones)];
  }
}

/** Split an expression into its top-level signed pieces: a - 2(b) + c → [+a, −2(b), +c]. */
export function topLevelPieces(node: Node, sign: 1 | -1): { sign: 1 | -1; node: Node }[] {
  if (node.type === 'add') return [...topLevelPieces(node.left, sign), ...topLevelPieces(node.right, sign)];
  if (node.type === 'sub') return [...topLevelPieces(node.left, sign), ...topLevelPieces(node.right, -sign as 1 | -1)];
  if (node.type === 'neg') return topLevelPieces(node.arg, -sign as 1 | -1);
  return [{ sign, node }];
}

/** A number, a letter, a power of a letter, or number × letters — something already a single tidy term. */
function isSimple(node: Node): boolean {
  if (node.type === 'num' || node.type === 'var') return true;
  if (node.type === 'pow') return node.base.type === 'var' && node.exp.type === 'num';
  if (node.type === 'mul' && node.implicit) {
    const letters = (n: Node): boolean => n.type === 'var' || (n.type === 'pow' && isSimple(n)) || (n.type === 'mul' && n.implicit && letters(n.left) && letters(n.right));
    const numLeft = node.left.type === 'num' || (node.left.type === 'neg' && node.left.arg.type === 'num');
    return (numLeft && letters(node.right)) || letters(node);
  }
  return false;
}

/** Multiply one piece by k, keeping it readable: (x + 3)/4 × 4 → x + 3, (x + 1)/2 × 6 → 3(x + 1). */
function scalePiece(t: Node, k: Fraction): Node {
  const numNode = (f: Fraction): Node => ({ type: 'num', value: f, raw: f.toString() });
  const constant = (n: Node) => {
    const ts = multiTerms(n);
    return ts.every((x) => isConstMono(x.mono)) ? ts.reduce((a, x) => a.add(x.coef), Fraction.ZERO) : null;
  };
  if (t.type === 'div') {
    const d = constant(t.right);
    if (d) {
      const factor = k.div(d);
      if (factor.isInteger()) {
        if (factor.eq(1)) return t.left;
        if (t.left.type === 'group') return { type: 'mul', left: numNode(factor), right: t.left, implicit: true };
      }
    }
  }
  if (t.type === 'mul' && t.right.type === 'group' && variablesIn(t.left).size === 0) {
    const c = constant(t.left)!.mul(k);
    if (c.isInteger()) return { type: 'mul', left: numNode(c), right: t.right, implicit: true };
  }
  return mtermsToNode(multiTerms(t).map((x) => ({ coef: x.coef.mul(k), mono: x.mono })));
}
