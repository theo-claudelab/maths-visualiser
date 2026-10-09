/**
 * Exact rational numbers backed by bigint, always stored in lowest terms
 * with a positive denominator. Used everywhere maths needs to be exact.
 */
export type FractionLike = Fraction | number | bigint | string;

const abs = (a: bigint) => (a < 0n ? -a : a);

export function gcd(a: bigint, b: bigint): bigint {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function lcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return abs(a * b) / gcd(a, b);
}

export class Fraction {
  readonly n: bigint;
  readonly d: bigint;

  private constructor(n: bigint, d: bigint) {
    if (d === 0n) throw new RangeError('Division by zero');
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }

  static readonly ZERO = new Fraction(0n, 1n);
  static readonly ONE = new Fraction(1n, 1n);

  static of(n: number | bigint, d: number | bigint = 1): Fraction {
    return new Fraction(toBigInt(n), toBigInt(d));
  }

  /** Accepts Fractions, integers, finite decimals (as numbers or strings) and "a/b" strings. */
  static from(x: FractionLike): Fraction {
    if (x instanceof Fraction) return x;
    if (typeof x === 'bigint') return new Fraction(x, 1n);
    if (typeof x === 'number') {
      if (!Number.isFinite(x)) throw new RangeError(`Not a finite number: ${x}`);
      return Number.isInteger(x) ? new Fraction(BigInt(x), 1n) : Fraction.parse(String(x));
    }
    return Fraction.parse(x);
  }

  static parse(s: string): Fraction {
    const t = s.trim().replace(/−/g, '-');
    const frac = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(t);
    if (frac) return new Fraction(BigInt(frac[1]), BigInt(frac[2]));
    const dec = /^([+-])?(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(t);
    if (!dec || (!dec[2] && !dec[3])) throw new SyntaxError(`Not a number: "${s}"`);
    const sign = dec[1] === '-' ? -1n : 1n;
    const intPart = dec[2] || '0';
    const fracPart = dec[3] ?? '';
    const exp = Number(dec[4] ?? 0) - fracPart.length;
    const digits = BigInt(intPart + fracPart) * sign;
    return exp >= 0
      ? new Fraction(digits * 10n ** BigInt(exp), 1n)
      : new Fraction(digits, 10n ** BigInt(-exp));
  }

  add(o: FractionLike): Fraction {
    const f = Fraction.from(o);
    return new Fraction(this.n * f.d + f.n * this.d, this.d * f.d);
  }
  sub(o: FractionLike): Fraction {
    const f = Fraction.from(o);
    return new Fraction(this.n * f.d - f.n * this.d, this.d * f.d);
  }
  mul(o: FractionLike): Fraction {
    const f = Fraction.from(o);
    return new Fraction(this.n * f.n, this.d * f.d);
  }
  div(o: FractionLike): Fraction {
    const f = Fraction.from(o);
    if (f.n === 0n) throw new RangeError('Division by zero');
    return new Fraction(this.n * f.d, this.d * f.n);
  }
  neg(): Fraction {
    return new Fraction(-this.n, this.d);
  }
  abs(): Fraction {
    return this.n < 0n ? this.neg() : this;
  }
  inv(): Fraction {
    return new Fraction(this.d, this.n);
  }
  /** Integer powers only. */
  pow(e: number): Fraction {
    if (!Number.isInteger(e)) throw new RangeError('Only integer powers are supported');
    if (e < 0) return this.inv().pow(-e);
    const k = BigInt(e);
    return new Fraction(this.n ** k, this.d ** k);
  }

  sign(): -1 | 0 | 1 {
    return this.n > 0n ? 1 : this.n < 0n ? -1 : 0;
  }
  cmp(o: FractionLike): -1 | 0 | 1 {
    return this.sub(o).sign();
  }
  eq(o: FractionLike): boolean {
    return this.cmp(o) === 0;
  }
  lt(o: FractionLike): boolean {
    return this.cmp(o) < 0;
  }
  lte(o: FractionLike): boolean {
    return this.cmp(o) <= 0;
  }
  gt(o: FractionLike): boolean {
    return this.cmp(o) > 0;
  }
  gte(o: FractionLike): boolean {
    return this.cmp(o) >= 0;
  }

  isZero(): boolean {
    return this.n === 0n;
  }
  isInteger(): boolean {
    return this.d === 1n;
  }
  isNegative(): boolean {
    return this.n < 0n;
  }
  /** True when the decimal expansion terminates (denominator only has factors 2 and 5). */
  isTerminating(): boolean {
    let d = this.d;
    while (d % 2n === 0n) d /= 2n;
    while (d % 5n === 0n) d /= 5n;
    return d === 1n;
  }

  floor(): bigint {
    const q = this.n / this.d;
    return this.n < 0n && q * this.d !== this.n ? q - 1n : q;
  }
  ceil(): bigint {
    const q = this.n / this.d;
    return this.n > 0n && q * this.d !== this.n ? q + 1n : q;
  }

  toNumber(): number {
    return Number(this.n) / Number(this.d);
  }

  /** Exact decimal string; only valid when isTerminating(). */
  toDecimalString(): string {
    if (!this.isTerminating()) throw new RangeError('Fraction does not terminate');
    let twos = 0;
    let fives = 0;
    for (let d = this.d; d % 2n === 0n; d /= 2n) twos++;
    for (let d = this.d; d % 5n === 0n; d /= 5n) fives++;
    const places = Math.max(twos, fives);
    const scaled = abs(this.n) * (10n ** BigInt(places) / this.d);
    const str = scaled.toString().padStart(places + 1, '0');
    const intPart = str.slice(0, str.length - places);
    const fracPart = places ? '.' + str.slice(str.length - places) : '';
    return (this.n < 0n ? '-' : '') + intPart + fracPart;
  }

  /** Plain text, e.g. "5/3" or "-2". */
  toString(): string {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
  }

  /**
   * LaTeX, e.g. "-\frac{5}{3}". With `decimals`, terminating values are
   * shown as decimals ("2.5") which is friendlier when the question used them.
   */
  toLatex(opts: { decimals?: boolean } = {}): string {
    if (this.d === 1n) return this.n.toString();
    if (opts.decimals && this.isTerminating()) return this.toDecimalString();
    const sign = this.n < 0n ? '-' : '';
    return `${sign}\\frac{${abs(this.n)}}{${this.d}}`;
  }
}

function toBigInt(x: number | bigint): bigint {
  if (typeof x === 'bigint') return x;
  if (!Number.isInteger(x)) throw new RangeError(`Expected an integer, got ${x}`);
  return BigInt(x);
}

export const frac = Fraction.from;
