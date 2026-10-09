import type { Node, RelOp, Statement } from './ast';

export interface LatexOptions {
  /** Show terminating fractions as decimals. */
  decimals?: boolean;
}

export const REL_LATEX: Record<RelOp, string> = {
  '<': '<',
  '<=': '\\le',
  '>': '>',
  '>=': '\\ge',
  '=': '=',
};

const PREC: Record<Node['type'], number> = {
  add: 1,
  sub: 1,
  neg: 2,
  mul: 3,
  div: 4, // rendered as \frac so never needs brackets around itself
  pow: 5,
  num: 6,
  var: 6,
  group: 6,
};

/** Does this node print starting with a letter or bracket (so `2·node` can be written `2node`)? */
function startsWithLetterOrBracket(n: Node): boolean {
  switch (n.type) {
    case 'var':
    case 'group':
      return true;
    case 'pow':
      return startsWithLetterOrBracket(n.base);
    case 'mul':
      return startsWithLetterOrBracket(n.left);
    case 'div':
      return false;
    default:
      return false;
  }
}

export function nodeToLatex(node: Node, opts: LatexOptions = {}): string {
  const wrap = (child: Node, minPrec: number) => {
    const s = nodeToLatex(child, opts);
    return PREC[child.type] < minPrec ? `\\left(${s}\\right)` : s;
  };

  switch (node.type) {
    case 'num':
      return node.raw.startsWith('.') ? '0' + node.raw : node.raw;
    case 'var':
      return node.name;
    case 'group':
      return `\\left(${nodeToLatex(node.inner, opts)}\\right)`;
    case 'neg':
      return '-' + wrap(node.arg, 3);
    case 'add':
      return `${nodeToLatex(node.left, opts)} + ${wrap(node.right, 2)}`;
    case 'sub':
      return `${nodeToLatex(node.left, opts)} - ${wrap(node.right, 3)}`;
    case 'mul': {
      const l = wrap(node.left, 2);
      const r = wrap(node.right, 3);
      // A leading negative on the right must be bracketed: 3 × (−2)
      const rFixed = node.right.type === 'neg' ? `\\left(${r}\\right)` : r;
      if (node.implicit && startsWithLetterOrBracket(node.right)) return l + rFixed;
      return `${l} \\times ${rFixed}`;
    }
    case 'div': {
      const strip = (n: Node) => (n.type === 'group' ? n.inner : n);
      return `\\frac{${nodeToLatex(strip(node.left), opts)}}{${nodeToLatex(strip(node.right), opts)}}`;
    }
    case 'pow':
      return `${wrap(node.base, 6)}^{${nodeToLatex(node.exp, opts)}}`;
  }
}

export function statementToLatex(stmt: Statement, opts: LatexOptions = {}): string {
  let out = nodeToLatex(stmt.parts[0], opts);
  stmt.ops.forEach((op, i) => {
    out += ` ${REL_LATEX[op]} ${nodeToLatex(stmt.parts[i + 1], opts)}`;
  });
  return out;
}

/** Join pre-rendered LaTeX parts with relation symbols. */
export function chainLatex(parts: string[], ops: RelOp[]): string {
  return parts.reduce((acc, p, i) => (i === 0 ? p : `${acc} ${REL_LATEX[ops[i - 1]]} ${p}`), '');
}
