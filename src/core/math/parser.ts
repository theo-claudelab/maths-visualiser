import type { Node, RelOp, Statement } from './ast';
import { Fraction } from './fraction';

export class ParseError extends Error {
  constructor(
    message: string,
    readonly position: number,
  ) {
    super(message);
    this.name = 'ParseError';
  }
}

type Token =
  | { kind: 'num'; raw: string; pos: number }
  | { kind: 'var'; name: string; pos: number }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' | '^'; pos: number }
  | { kind: 'lparen' | 'rparen'; pos: number }
  | { kind: 'rel'; op: RelOp; pos: number }
  | { kind: 'end'; pos: number };

/** Map the many ways people type maths symbols onto one canonical form. */
export function normaliseInput(s: string): string {
  return s
    .replace(/[−–—]/g, '-')
    .replace(/[×·∙⋅]/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[≤⩽]/g, '<=')
    .replace(/[≥⩾]/g, '>=')
    .replace(/=</g, '<=')
    .replace(/=>/g, '>=')
    .replace(/[[{]/g, '(')
    .replace(/[\]}]/g, ')');
}

export function tokenize(input: string): Token[] {
  const s = normaliseInput(input);
  const tokens: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw new ParseError(`Unexpected "${c}"`, i);
      tokens.push({ kind: 'num', raw: m[1], pos: i });
      i += m[1].length;
    } else if (/[a-zA-Z]/.test(c)) {
      tokens.push({ kind: 'var', name: c, pos: i });
      i++;
    } else if ('+-*/^'.includes(c)) {
      tokens.push({ kind: 'op', op: c as '+', pos: i });
      i++;
    } else if (c === '(') {
      tokens.push({ kind: 'lparen', pos: i++ });
    } else if (c === ')') {
      tokens.push({ kind: 'rparen', pos: i++ });
    } else if (c === '<' || c === '>') {
      const withEq = s[i + 1] === '=';
      tokens.push({ kind: 'rel', op: (withEq ? c + '=' : c) as RelOp, pos: i });
      i += withEq ? 2 : 1;
    } else if (c === '=') {
      tokens.push({ kind: 'rel', op: '=', pos: i++ });
    } else {
      throw new ParseError(`I don't understand the symbol "${c}"`, i);
    }
  }
  tokens.push({ kind: 'end', pos: s.length });
  return tokens;
}

class Parser {
  private i = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.i];
  }
  private next(): Token {
    return this.tokens[this.i++];
  }

  statement(): Statement {
    const parts = [this.expr()];
    const ops: RelOp[] = [];
    for (let t = this.peek(); t.kind === 'rel'; t = this.peek()) {
      this.next();
      ops.push(t.op);
      parts.push(this.expr());
    }
    this.expectEnd();
    return { parts, ops };
  }

  expression(): Node {
    const e = this.expr();
    this.expectEnd();
    return e;
  }

  private expectEnd() {
    const t = this.peek();
    if (t.kind === 'rparen') throw new ParseError('There is a ")" without a matching "("', t.pos);
    if (t.kind !== 'end') throw new ParseError('Unexpected symbol', t.pos);
  }

  private expr(): Node {
    let left = this.term();
    for (let t = this.peek(); t.kind === 'op' && (t.op === '+' || t.op === '-'); t = this.peek()) {
      this.next();
      const right = this.term();
      left = { type: t.op === '+' ? 'add' : 'sub', left, right };
    }
    return left;
  }

  private term(): Node {
    let left = this.unary();
    for (;;) {
      const t = this.peek();
      if (t.kind === 'op' && (t.op === '*' || t.op === '/')) {
        this.next();
        const right = this.unary();
        left =
          t.op === '*'
            ? { type: 'mul', left, right, implicit: false }
            : { type: 'div', left, right };
      } else if (t.kind === 'var' || t.kind === 'lparen' || (t.kind === 'num' && endsWithBracket(left))) {
        // Implicit multiplication: 2x, 3(x + 1), (x + 1)(x - 2), xy
        const right = this.power();
        left = { type: 'mul', left, right, implicit: true };
      } else if (t.kind === 'num') {
        throw new ParseError('Two numbers next to each other — is an operator missing?', t.pos);
      } else {
        return left;
      }
    }
  }

  private unary(): Node {
    const t = this.peek();
    if (t.kind === 'op' && (t.op === '-' || t.op === '+')) {
      this.next();
      const arg = this.unary();
      return t.op === '-' ? { type: 'neg', arg } : arg;
    }
    return this.power();
  }

  private power(): Node {
    const base = this.primary();
    const t = this.peek();
    if (t.kind === 'op' && t.op === '^') {
      this.next();
      return { type: 'pow', base, exp: this.unary() };
    }
    return base;
  }

  private primary(): Node {
    const t = this.next();
    switch (t.kind) {
      case 'num':
        if (t.raw === '.') throw new ParseError('A "." on its own is not a number', t.pos);
        return { type: 'num', value: Fraction.parse(t.raw), raw: t.raw };
      case 'var':
        return { type: 'var', name: t.name };
      case 'lparen': {
        if (this.peek().kind === 'rparen') throw new ParseError('Empty brackets', t.pos);
        const inner = this.expr();
        const close = this.next();
        if (close.kind !== 'rparen') throw new ParseError('Missing a closing bracket ")"', close.pos);
        return { type: 'group', inner };
      }
      case 'end':
        throw new ParseError('The expression ends too early', t.pos);
      case 'rel':
        throw new ParseError(`Expected a number or letter before "${t.op}"`, t.pos);
      case 'rparen':
        throw new ParseError('Unexpected ")"', t.pos);
      default:
        throw new ParseError(`Unexpected "${t.op}"`, t.pos);
    }
  }
}

function endsWithBracket(n: Node): boolean {
  if (n.type === 'group') return true;
  if (n.type === 'mul') return endsWithBracket(n.right);
  return false;
}

/** Parse a relation chain such as `3x - 5 < 10` or `-3 < 2x + 1 <= 7`. */
export function parseStatement(input: string): Statement {
  if (!input.trim()) throw new ParseError('Type something first', 0);
  return new Parser(tokenize(input)).statement();
}

export function parseExpression(input: string): Node {
  if (!input.trim()) throw new ParseError('Type something first', 0);
  return new Parser(tokenize(input)).expression();
}
