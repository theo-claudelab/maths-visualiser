import { niceStep } from '@/core/viz/scale';

export type Angle = 'degrees' | 'radians';
export interface Curve {
  /** As typed, without the "y =". */
  text: string;
  f: (x: number, angle: Angle) => number;
  trig: boolean;
}
export interface View { x0: number; x1: number; y0: number; y1: number }
export interface Graph { curves: Curve[] }
export const MAX_CURVES = 3;

type F = Curve['f'];
const turn = (v: number, a: Angle) => (a === 'degrees' ? (v * Math.PI) / 180 : v);
const back = (v: number, a: Angle) => (a === 'degrees' ? (v * 180) / Math.PI : v);
const FUNCTIONS: Record<string, F> = {
  sin: (v, a) => Math.sin(turn(v, a)), cos: (v, a) => Math.cos(turn(v, a)), tan: (v, a) => Math.tan(turn(v, a)),
  asin: (v, a) => back(Math.asin(v), a), acos: (v, a) => back(Math.acos(v), a), atan: (v, a) => back(Math.atan(v), a),
  sqrt: Math.sqrt, '√': Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs,
};
const TRIG = /^(?:sin|cos|tan)$/;

/** Turn "2sin x + 1" into something that can be worked out at any x. Null if it isn't a formula in x. */
export function compile(input: string): Curve | null {
  const text = input.trim();
  const s = text.toLowerCase().replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^').replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (d) => `^(${[...d].map((c) => (c === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join('')})`);
  const tokens = s.match(/\d+(?:\.\d+)?|\.\d+|asin|acos|atan|sin|cos|tan|sqrt|ln|log|exp|abs|pi|[πxe√]|[-+*/^()|]|\S/g) ?? [];
  if (!tokens.length || tokens.some((t) => !/^[\d.]*\d$|^[-+*/^()|πxe√]$/.test(t) && !(t in FUNCTIONS) && t !== 'pi')) return null;
  let i = 0;
  let trig = false;
  let bars = 0;
  const fail = () => { throw new Error('unreadable'); };
  const sum = (): F => {
    let a = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const [l, minus, r] = [a, tokens[i++] === '-', product()];
      a = (x, d) => (minus ? l(x, d) - r(x, d) : l(x, d) + r(x, d));
    }
    return a;
  };
  /** Whether something that could be multiplied comes next, as in 2x or (x + 1)(x - 2). */
  const joined = () => i < tokens.length && !/^[-+*/^)]$/.test(tokens[i]) && !(tokens[i] === '|' && bars > 0);
  const product = (): F => {
    let a = signed();
    for (;;) {
      const t = tokens[i];
      if (t !== '*' && t !== '/' && !joined()) return a;
      if (t === '*' || t === '/') i++;
      const [l, r] = [a, t === '*' || t === '/' ? signed() : power()];
      a = t === '/' ? (x, d) => l(x, d) / r(x, d) : (x, d) => l(x, d) * r(x, d);
    }
  };
  const signed = (): F => {
    if (tokens[i] === '+') i++;
    if (tokens[i] !== '-') return power();
    i++;
    const a = signed();
    return (x, d) => -a(x, d);
  };
  const power = (): F => {
    const a = atom();
    if (tokens[i] !== '^') return a;
    i++;
    const b = signed();
    return (x, d) => {
      const [u, v] = [a(x, d), b(x, d)];
      // Odd roots of negative numbers are real: x^(1/3) at -8 is -2
      const odd = u < 0 && Math.round(1 / v) % 2 !== 0 && Math.abs(1 / v - Math.round(1 / v)) < 1e-9;
      return odd ? -((-u) ** v) : u ** v;
    };
  };
  const atom = (): F => {
    const t = tokens[i++];
    if (t === undefined) return fail();
    if (/\d/.test(t)) return () => Number(t);
    if (t === 'x') return (x) => x;
    if (t === 'e') return () => Math.E;
    if (t === 'pi' || t === 'π') return () => Math.PI;
    if (t === '(') {
      const outer = bars;
      bars = 0;
      const a = sum();
      bars = outer;
      if (tokens[i] === ')') i++;
      else if (i < tokens.length) fail();
      return a;
    }
    if (t === '|') {
      bars++;
      const a = sum();
      bars--;
      if (tokens[i++] !== '|') fail();
      return (x, d) => Math.abs(a(x, d));
    }
    if (t in FUNCTIONS) {
      if (TRIG.test(t)) trig = true;
      const g = FUNCTIONS[t];
      let n: F | null = null;
      // sin² x
      if (tokens[i] === '^') { i++; n = atom(); }
      let a: F;
      if (tokens[i] === '(') a = atom();
      else {
        // sin 2x: the angle is everything multiplied together
        a = power();
        while (joined() && !(tokens[i] in FUNCTIONS)) { const [l, r] = [a, power()]; a = (x, d) => l(x, d) * r(x, d); }
      }
      return n ? (x, d) => g(a(x, d), d) ** n(x, d) : (x, d) => g(a(x, d), d);
    }
    return fail();
  };
  try {
    const f = sum();
    if (i < tokens.length) return null;
    return { text, f, trig };
  } catch {
    return null;
  }
}

export function readGraph(input: string): Graph | null {
  const s = input.trim().replace(/[.?]+$/, '');
  if (/^(?:graph(?:ing|er)?(?: calculator)?|plot(?:ter)?|function plotter)$/i.test(s)) return { curves: [compile('x^2')!] };
  const asked = /^(?:graph|plot|draw|sketch)(?: the)?(?: graph)?(?: of)?:? /i.exec(s);
  const parts = s.slice(asked?.[0].length ?? 0).split(/\s*[,;]\s*|\s+and\s+/i).filter(Boolean);
  if (!parts.length || parts.length > MAX_CURVES) return null;
  const curves = parts.map((p) => {
    const m = /^(?:y|f\s*\(\s*x\s*\))\s*=\s*(.+)$/i.exec(p);
    // Without "y =" or "graph", only take what couldn't be anything else
    if (!m && !asked && !(/sin|cos|tan|sqrt|√|ln|log|exp|abs|\|/i.test(p) && /x/i.test(p.replace(/exp/gi, '')))) return null;
    return compile(m ? m[1] : p);
  });
  // Straight lines have a topic of their own, with working
  if (!asked && curves.every((c) => c && straight(c))) return null;
  return curves.every((c) => c !== null) ? { curves: curves as Curve[] } : null;
}
const straight = (c: Curve) => !c.trig && [-7.3, 0.4, 5.1, 91].every((x) => Math.abs(c.f(x, 'degrees') - (c.f(0, 'degrees') + x * (c.f(1, 'degrees') - c.f(0, 'degrees')))) < 1e-9 * (1 + Math.abs(c.f(x, 'degrees'))));
export const question = (texts: string[]) => `graph ${texts.join(', ')}`;

/** Somewhere sensible to start looking: enough of the x-axis, and as much y as the curves mostly use. */
export function startView(curves: Curve[], angle: Angle): View {
  const trig = curves.some((c) => c.trig);
  const X = !trig ? 10 : angle === 'degrees' ? 360 : 2 * Math.PI;
  if (!trig) return { x0: -X, x1: X, y0: -X, y1: X };
  const ys = curves.flatMap((c) => Array.from({ length: 201 }, (_, i) => c.f(-X + (i / 100) * X, angle))).filter(Number.isFinite).sort((a, b) => a - b);
  const mid = Math.min(8, Math.max(1, Math.abs(ys[Math.floor(ys.length * 0.06)] ?? 1), Math.abs(ys[Math.floor(ys.length * 0.94)] ?? 1)));
  return { x0: -X, x1: X, y0: -mid * 1.6, y1: mid * 1.6 };
}
export function zoom(v: View, by: number, cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2): View {
  const w = (v.x1 - v.x0) * by;
  if (w < 1e-4 || w > 1e7) return v;
  return { x0: cx - (cx - v.x0) * by, x1: cx + (v.x1 - cx) * by, y0: cy - (cy - v.y0) * by, y1: cy + (v.y1 - cy) * by };
}
/** Gridlines: every 90° or so when the x-axis is an angle. */
export function gridStep(span: number, degrees: boolean): number {
  if (!degrees) return niceStep(span, 9);
  return [1, 5, 10, 15, 30, 45, 90, 180, 360].find((s) => span / s <= 9) ?? niceStep(span, 9);
}

/** The curve as line pieces, broken where it isn't defined or jumps (like tan x at 90°). */
export function pieces(f: (x: number) => number, v: View, n = 700): [number, number][][] {
  const out: [number, number][][] = [];
  let run: [number, number][] = [];
  const tall = v.y1 - v.y0;
  const end = () => { if (run.length > 1) out.push(run); run = []; };
  let last = NaN;
  for (let i = 0; i <= n; i++) {
    const x = v.x0 + ((v.x1 - v.x0) * i) / n;
    const y = f(x);
    if (!Number.isFinite(y)) { end(); last = NaN; continue; }
    const mid = f(x - (v.x1 - v.x0) / n / 2);
    // Joined up only if the middle of the gap is between its ends, give or take
    if (Number.isFinite(last) && Math.abs(y - last) > tall && !(mid >= Math.min(y, last) && mid <= Math.max(y, last))) end();
    else if (Number.isFinite(last) && Math.sign(y) !== Math.sign(last) && Math.abs(y) > tall && Math.abs(last) > tall) end();
    run.push([x, Math.max(v.y0 - 4 * tall, Math.min(v.y1 + 4 * tall, y))]);
    last = y;
  }
  end();
  return out;
}

export interface Point { x: number; y: number; kind: 'root' | 'max' | 'min' | 'start' | 'cross' }
const clean = (v: number, span: number) => {
  const r = Number(v.toPrecision(6));
  return Math.abs(r) < span * 1e-7 ? 0 : r;
};
/** Where the curve crosses the axes and turns, within the view. */
export function keyPoints(f: (x: number) => number, v: View): Point[] {
  const span = v.x1 - v.x0;
  const tall = v.y1 - v.y0;
  const out: Point[] = [];
  const add = (x: number, y: number, kind: Point['kind']) => {
    if (y < v.y0 || y > v.y1 || out.some((p) => p.kind === kind && Math.abs(p.x - x) < span * 1e-4)) return;
    out.push({ x: clean(x, span), y: clean(y, tall), kind });
  };
  for (const x of crossings(f, v)) add(x, 0, 'root');
  const n = 800;
  const X = (i: number) => v.x0 + (span * (i + 0.137)) / n;
  for (let i = 1; i < n; i++) {
    const [a, b, c] = [f(X(i - 1)), f(X(i)), f(X(i + 1))];
    if (![a, b, c].every(Number.isFinite) || !((b > a && b >= c) || (b < a && b <= c))) continue;
    const sign = b > a ? 1 : -1;
    let [lo, hi] = [X(i - 1), X(i + 1)];
    for (let k = 0; k < 60; k++) {
      const [p, q] = [lo + (hi - lo) * 0.382, lo + (hi - lo) * 0.618];
      if (sign * f(p) > sign * f(q)) hi = q;
      else lo = p;
    }
    const x = (lo + hi) / 2;
    // At a jump the "turn" runs away to infinity: a real one barely rises above its neighbours
    if (Math.abs(f(x) - b) <= Math.max(Math.abs(b - a), Math.abs(b - c)) + 1e-12) add(x, f(x), sign > 0 ? 'max' : 'min');
  }
  if (v.x0 <= 0 && v.x1 >= 0 && Number.isFinite(f(0))) add(0, f(0), 'start');
  return out.sort((a, b) => a.x - b.x);
}
/** Every x in view where f is 0. */
export function crossings(f: (x: number) => number, v: View): number[] {
  const n = 800;
  const out: number[] = [];
  const X = (i: number) => v.x0 + ((v.x1 - v.x0) * (i + 0.137)) / n;
  for (let i = -1; i < n; i++) {
    let [a, b] = [X(i), X(i + 1)];
    let fa = f(a);
    const [fa0, fb] = [fa, f(b)];
    if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0 || (fa === 0 && fb === 0)) continue;
    for (let k = 0; k < 60; k++) {
      const m = (a + b) / 2;
      const fm = f(m);
      if (fa * fm <= 0) b = m;
      else [a, fa] = [m, fm];
    }
    const x = (a + b) / 2;
    // A sign change across a jump isn't a root
    if (Math.abs(f(x)) <= Math.max(Math.abs(fa0), Math.abs(fb)) * 1e-3 + 1e-9) out.push(x);
  }
  return out;
}
export const intersections = (f: (x: number) => number, g: (x: number) => number, v: View): Point[] =>
  crossings((x) => f(x) - g(x), v).map((x) => ({ x: clean(x, v.x1 - v.x0), y: clean(f(x), v.y1 - v.y0), kind: 'cross' as const })).filter((p) => p.y >= v.y0 && p.y <= v.y1);
