import { by, uk } from '@/core/region';
import type { CheckResult, Line, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, numberTex, right, unclear, wrong } from '@/core/worked';
import { parse, toE } from '@/topics/calculus/logic/read';
import { value } from '@/topics/calculus/logic/expr';

export class StatsError extends Error {}
export type Picture =
  | { kind: 'spread'; data: number[]; mean: number; sd: number }
  | { kind: 'box'; data: number[]; five: Five; fences: [number, number]; outliers: number[] }
  | { kind: 'normal'; mean: number; sd: number; from: number; to: number; marks: number[]; shaded: boolean }
  | { kind: 'scatter'; points: [number, number][]; m: number; b: number; at?: number };
export type Five = [min: number, q1: number, median: number, q3: number, max: number];
export interface StatsProblem extends Worked {
  badge: string;
  picture: Picture;
}

const NUMBER = '[-−]?(?:\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)';
const read = (s: string) => Number(s.replace(/,/g, '').replace('−', '-'));
/** To `dp` places at most, without trailing zeros. */
const r = (v: number, dp = 4) => Number(v.toFixed(dp)) + 0;
const t = (v: number, dp = 4) => numberTex(r(v, dp));
const about = (v: number, dp = 4) => (Math.abs(r(v, dp) - v) < 1e-9 ? '=' : '\\approx');
const final = (latex: string, explanation?: string): Step => ({ title: 'Answer', latex, explanation, tone: 'result' });
const line = (tex: string): Line => [{ id: 'q', tex }];
const paren = (v: number) => (v < 0 ? `(${t(v)})` : t(v));

function list(s: string): number[] | null {
  const parts = s.trim().replace(/^[:([{]\s*|\s*[)\]}.]$/g, '').replace(/\s*(?:,|;|\band\b)\s*/g, ' ').trim().split(/\s+/);
  return parts.length && parts.every((p) => /^[-−]?(?:\d+\.?\d*|\.\d+)$/.test(p)) ? parts.map(read) : null;
}
const about1 = (want: number, message = 'Not quite.') => (s: string): CheckResult => {
  if (!s.trim()) return unclear('Type your answer first.');
  const percent = /%\s*$/.test(s);
  let got = NaN;
  try { const e = parse(s.replace(/^[^=]*=\s*/, '').replace(/%\s*$/, '').trim()); if (e) got = value(toE(e), '', 0); } catch { /* unreadable */ }
  if (percent) got /= 100;
  if (!Number.isFinite(got)) return unclear('Write a number, like 2.5.');
  if (near(got, want)) return right();
  if (near(-got, want)) return nearly('Right size, wrong sign.');
  return wrong(message);
};
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.006, Math.abs(b) < 1 ? 0.0006 : 0);

export function readStatistics(input: string): StatsProblem | null {
  const s = input.trim().replace(/\?+$/, '').replace(/\s+/g, ' ').replace(/^(?:(?:please )?(?:what is|what's|what are|find|work out|calculate|draw|make|show|give me) )?(?:me )?(?:the |a |an )?/i, '');
  return spread(s) ?? boxPlot(s) ?? regression(s) ?? normal(s);
}

// ─── Standard deviation ─────────────────────────────────────────────────────

function spread(s: string): StatsProblem | null {
  const m = /^(?:(sample|population) )?(standard deviation|std ?dev|sd|variance)(?: \(?(sample|population)\)?)?(?: (?:of|for)(?: (?:the )?(?:data|numbers|list|sample|population))?)?(:? ?[-−(\d.].*)?$/i.exec(s);
  if (!m) return null;
  if (!m[4]) throw new StatsError('Of which numbers? Like "standard deviation of 4, 7, 7, 9, 13".');
  let text = m[4];
  let which = (m[1] ?? m[3])?.toLowerCase();
  text = text.replace(/,? \(?(sample|population)\)?$/i, (_, k: string) => ((which = k.toLowerCase()), ''));
  const data = list(text);
  if (!data) throw new StatsError('Give the numbers with commas between them, like 4, 7, 7, 9, 13.');
  if (data.length < 2) throw new StatsError('It needs at least two numbers.');
  const variance = /variance/i.test(m[2]);
  // US classes divide by n − 1 unless told otherwise; British ones divide by n
  const sample = which ? which === 'sample' : !uk;
  const n = data.length;
  const total = data.reduce((a, b) => a + b, 0);
  const mean = total / n;
  const squares = data.map((x) => (x - mean) ** 2);
  const sum = squares.reduce((a, b) => a + b, 0);
  const by1 = sample ? n - 1 : n;
  const v = sum / by1;
  const sd = Math.sqrt(v);
  const other = Math.sqrt(sum / (sample ? n : n - 1));
  const [bar, sym] = sample ? ['\\bar{x}', 's'] : [by('\\mu', '\\bar{x}'), '\\sigma'];
  const rows = data.length <= 12 ? data.map((x, i) => `(${t(x)} - ${paren(r(mean, 3))})^2 &${about(squares[i], 3)} ${t(squares[i], 3)}`) : null;
  const want = variance ? v : sd;
  const steps: Step[] = [
    { title: 'Find the mean', latex: `${bar} = \\frac{${n <= 10 ? data.map(paren).join(' + ') : t(total)}}{${n}} ${about(mean, 3)} ${t(mean, 3)}`, explanation: `Add them up and divide by how many there are, ${n}.`, hint: 'Start with the ordinary average.' },
    { title: 'Square how far each one is from the mean', latex: rows ? `\\begin{aligned} ${rows.join(' \\\\ ')} \\end{aligned}` : `(x - ${paren(r(mean, 3))})^2 \\text{ for all } ${n}`, explanation: 'Squaring makes every distance positive, and makes the big ones count more.', hint: 'How far is each number from the mean? Then square it.', tone: 'key' },
    { title: 'Add those up', latex: `\\sum (x - ${bar})^2 ${about(sum, 3)} ${t(sum, 3)}`, hint: 'Add up the squares.' },
    { title: sample ? `Divide by $n - 1 = ${by1}$` : `Divide by $n = ${by1}$`, latex: `${sym}^2 = \\frac{${t(sum, 3)}}{${by1}} ${about(v)} ${t(v)}`, explanation: sample ? "This is the variance. It's $n - 1$ rather than $n$ because these are treated as a sample from a bigger group. If they're the whole group, divide by $n$." : "This is the variance. If the numbers were only a sample from a bigger group, you'd divide by $n - 1$.", hint: sample ? 'For a sample, divide by one less than how many there are.' : 'Divide by how many there are.', tone: 'key' },
  ];
  if (!variance) steps.push({ title: 'Take the square root', latex: `${sym} = \\sqrt{${t(v)}} ${about(sd)} ${t(sd)}`, explanation: 'That undoes the squaring, so it is back in the same units as the numbers.', hint: 'What undoes a square?' });
  steps.push(final(`${variance ? `${sym}^2` : sym} ${about(want)} ${t(want)}`, variance ? undefined : `As a ${sample ? 'whole population' : 'sample'} instead, it would be ${r(other)}.`));
  const base = about1(want, 'Not quite. Mean, distances, square them, add, divide, square root.');
  const swapped = variance ? sum / (sample ? n : n - 1) : other;
  return {
    badge: `${sample ? 'Sample' : 'Population'} ${variance ? 'variance' : 'standard deviation'}`,
    picture: { kind: 'spread', data, mean, sd },
    steps, start: line(data.length <= 12 ? data.map((x) => t(x)).join(', \\; ') : `${n} \\text{ numbers}`), like: '3.27',
    say: `Find the ${sample ? 'sample' : 'population'} ${variance ? 'variance' : 'standard deviation'}. Decimals are fine.`,
    check: (a) => { const g = base(a); if (g.status === 'correct' || !Number.isFinite(Number(a))) return g; if (near(Number(a), swapped)) return nearly(sample ? 'Nearly: you divided by $n$. For a sample, divide by $n - 1$.' : 'Nearly: you divided by $n - 1$. For a whole population, divide by $n$.'); if (!variance && near(Number(a), v)) return nearly("That's the variance. Take its square root."); return g; },
  };
}

// ─── Box plots ──────────────────────────────────────────────────────────────

const middle = (d: number[]) => (d.length % 2 ? d[(d.length - 1) / 2] : (d[d.length / 2 - 1] + d[d.length / 2]) / 2);
export function fiveOf(data: number[]): Five {
  const d = [...data].sort((a, b) => a - b);
  const h = Math.floor(d.length / 2);
  return [d[0], middle(d.slice(0, h)), middle(d), middle(d.slice(-h)), d[d.length - 1]];
}
function boxPlot(s: string): StatsProblem | null {
  const m = /^(box(?: and |[- ]and[- ]|[- ]?)(?:whisker(?:s)?[- ]?)?(?: ?plot| ?diagram| chart)?|(?:five|5)[- ]number summary|quartiles|(?:upper|lower|first|third) quartile|interquartile range|iqr|outliers?)(?: (?:of|for|in|from|with)(?: (?:the )?(?:data|numbers|list))?)?(:? ?[-−(\d.].*)?$/i.exec(s);
  if (!m || /^box$/i.test(m[1].trim())) return null;
  if (!m[2]) throw new StatsError(`Of which numbers? Like "${m[1].toLowerCase().trim()} of 3, 5, 7, 8, 9, 12, 20".`);
  const data = list(m[2]);
  if (!data) throw new StatsError('Give the numbers with commas between them, like 3, 5, 7, 8, 9, 12, 20.');
  if (data.length < 4) throw new StatsError('It needs at least four numbers.');
  const d = [...data].sort((a, b) => a - b);
  const five = fiveOf(d);
  const [min, q1, med, q3, max] = five;
  const iqr = q3 - q1;
  const fences: [number, number] = [q1 - 1.5 * iqr, q3 + 1.5 * iqr];
  const outliers = d.filter((x) => x < fences[0] - 1e-9 || x > fences[1] + 1e-9);
  const n = d.length;
  const h = Math.floor(n / 2);
  const show = (k: number[]) => k.map((x) => t(x)).join(',\\ ');
  const ask = m[1].toLowerCase();
  const want: 'five' | 'iqr' | 'out' | 'q1' | 'q3' | 'quartiles' = /iqr|inter/.test(ask) ? 'iqr' : /outlier/.test(ask) ? 'out' : /upper|third/.test(ask) ? 'q3' : /lower|first/.test(ask) ? 'q1' : /quartiles/.test(ask) ? 'quartiles' : 'five';
  const steps: Step[] = [
    ...(data.every((x, i) => x === d[i]) ? [] : [{ title: 'Put them in order', latex: show(d), explanation: 'Quartiles only make sense once the numbers are in order.', hint: 'What do you always do first for a median?' }]),
    { title: 'Find the median', latex: `\\text{median} = ${n % 2 ? t(med) : `\\frac{${t(d[h - 1])} + ${t(d[h])}}{2} = ${t(med)}`}`, explanation: n % 2 ? `There are ${n}, so it's the middle one, number ${h + 1}.` : `There are ${n}, so it's halfway between the middle two.`, hint: 'Which one is in the middle?', tone: 'key' },
    { title: 'Find the quartiles', latex: `\\begin{aligned} ${show(d.slice(0, h))} &\\rightarrow Q_1 = ${t(q1)} \\\\ ${show(d.slice(-h))} &\\rightarrow Q_3 = ${t(q3)} \\end{aligned}`, explanation: `Take the median of each half.${n % 2 ? ' The middle number is left out of both.' : ''}`, hint: 'The quartiles are the medians of the bottom half and the top half.', tone: 'key' },
    { title: 'Find the interquartile range', latex: `\\text{IQR} = ${t(q3)} - ${paren(q1)} = ${t(iqr)}`, explanation: 'It is how wide the middle half is.', hint: 'Third quartile take away the first.' },
  ];
  if (want !== 'iqr' && want !== 'q1' && want !== 'q3' && want !== 'quartiles') steps.push({ title: 'Look for outliers', latex: `\\begin{aligned} ${t(q1)} - 1.5 \\times ${t(iqr)} &= ${t(fences[0])} \\\\ ${t(q3)} + 1.5 \\times ${t(iqr)} &= ${t(fences[1])} \\end{aligned}`, explanation: outliers.length ? `Anything outside those is an outlier: $${show(outliers)}$. The box plot shows ${outliers.length > 1 ? 'them' : 'it'} as ${outliers.length > 1 ? 'dots' : 'a dot'}.` : 'Nothing is outside those, so there are no outliers.', hint: 'Go one and a half box-widths out from each end of the box.' });
  const answer = { five: `${show([min, q1, med, q3, max])}`, iqr: `\\text{IQR} = ${t(iqr)}`, out: outliers.length ? show(outliers) : '\\text{No outliers}', q1: `Q_1 = ${t(q1)}`, q3: `Q_3 = ${t(q3)}`, quartiles: `Q_1 = ${t(q1)}, \\quad Q_3 = ${t(q3)}` }[want];
  steps.push(final(answer, want === 'five' ? 'Minimum, first quartile, median, third quartile, maximum.' : undefined));
  const sets = { five: [...five], iqr: [iqr], out: outliers, q1: [q1], q3: [q3], quartiles: [q1, q3] }[want];
  return {
    badge: { five: 'Box plot', iqr: 'Interquartile range', out: 'Outliers', q1: 'First quartile', q3: 'Third quartile', quartiles: 'Quartiles' }[want],
    picture: { kind: 'box', data: d, five, fences, outliers }, steps, start: line(show(data)),
    like: want === 'five' ? '3, 5, 8, 12, 20' : want === 'out' ? '20, or none' : '7',
    say: want === 'five' ? 'Give the five-number summary, smallest first.' : undefined,
    check(a) {
      if (!a.trim()) return unclear('Type your answer first.');
      if (want === 'out' && /^(?:none|no(?: outliers)?|0)$/i.test(a.trim()) && !outliers.length) return right();
      const got = a.replace(/[a-z]\w*\s*[=:]?/gi, ' ').match(new RegExp(NUMBER.replace('[\\d,]*', '\\d*'), 'g'))?.map(read);
      if (!got) return unclear(want === 'five' ? 'Write five numbers with commas between them.' : 'Write a number.');
      const hits = sets.filter((x, i) => (want === 'out' ? got.some((g) => near(g, x)) : got[i] !== undefined && near(got[i], x))).length;
      if (hits === sets.length && got.length === sets.length) return right();
      return hits ? nearly(sets.length > 1 ? `${hits} of ${sets.length} right.` : 'That is in there, but so is something else.') : wrong('Not quite. Put them in order, then find the middle of each half.');
    },
  };
}

// ─── Lines of best fit ──────────────────────────────────────────────────────

function pairs(s: string): [number, number][] | null {
  const N = NUMBER.replace('[\\d,]*', '\\d*');
  const both = new RegExp(`^x ?[:=] ?(.+?)[,;]? y ?[:=] ?(.+)$`, 'i').exec(s);
  if (both) {
    const [x, y] = [list(both[1]), list(both[2])];
    if (!x || !y) return null;
    if (x.length !== y.length) throw new StatsError(`There are ${x.length} x-values but ${y.length} y-values.`);
    return x.map((k, i) => [k, y[i]]);
  }
  const found = [...s.matchAll(new RegExp(`\\( ?(${N}) ?, ?(${N}) ?\\)`, 'g'))];
  return found.length && !s.replace(new RegExp(`\\( ?${N} ?, ?${N} ?\\)`, 'g'), '').replace(/[,; ]|\band\b/g, '') ? found.map((m) => [read(m[1]), read(m[2])]) : null;
}
function regression(s: string): StatsProblem | null {
  const m = /^(line of best fit|best[- ]fit line|(?:linear |least[- ]squares )?regression(?: line)?|least[- ]squares(?: line)?|trend ?line|scatter ?(?:plot|graph|diagram)|correlation(?: coefficient)?|(?:pearson'?s )?r value)(?: (?:of|for|through|with|between))?(:? ?(?:\(|x ?[:=]).*)?$/i.exec(s);
  if (!m) return null;
  if (!m[2]) throw new StatsError(`For which points? Like "${m[1].toLowerCase()} for (1, 2), (2, 4), (3, 5), (4, 8)".`);
  const points = pairs(m[2].replace(/^:? ?/, ''));
  if (!points) throw new StatsError('Give the points like (1, 2), (2, 4), (3, 5).');
  if (points.length < 3) throw new StatsError('It needs at least three points.');
  const n = points.length;
  const [mx, my] = [0, 1].map((i) => points.reduce((a, p) => a + p[i], 0) / n);
  const sxy = points.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0);
  const sxx = points.reduce((a, [x]) => a + (x - mx) ** 2, 0);
  const syy = points.reduce((a, [, y]) => a + (y - my) ** 2, 0);
  if (sxx < 1e-12) throw new StatsError('Those points are all above each other, so no line fits.');
  const k = sxy / sxx;
  const b = my - k * mx;
  const corr = syy < 1e-12 ? 0 : sxy / Math.sqrt(sxx * syy);
  const only = /corr|r value/i.test(m[1]);
  const c = by('b', 'c');
  const eq = `y ${[k, b].some((v) => about(v, 3) !== '=') ? '\\approx' : '='} ${Math.abs(r(k, 3)) === 1 ? (k < 0 ? '-' : '') : t(k, 3)}x${Math.abs(r(b, 3)) < 1e-9 ? '' : ` ${b < 0 ? '-' : '+'} ${t(Math.abs(b), 3)}`}`;
  const strong = Math.abs(corr) > 0.8 ? 'strong' : Math.abs(corr) > 0.4 ? 'moderate' : 'weak';
  const what = Math.abs(corr) < 0.1 ? 'Almost no correlation.' : `A ${strong} ${corr > 0 ? 'positive' : 'negative'} correlation: as $x$ goes up, $y$ tends to go ${corr > 0 ? 'up' : 'down'}.`;
  const steps: Step[] = [
    { title: 'Find the two means', latex: `\\bar{x} ${about(mx, 3)} ${t(mx, 3)}, \\qquad \\bar{y} ${about(my, 3)} ${t(my, 3)}`, explanation: 'The best line always goes through the point with both means.', hint: 'Average the $x$-values, and average the $y$-values.' },
    { title: 'Multiply the distances from the means', latex: `\\sum (x - \\bar{x})(y - \\bar{y}) ${about(sxy, 3)} ${t(sxy, 3)}`, explanation: 'For each point: how far across from the mean, times how far up. Then add them all.', hint: 'For each point, multiply its two distances from the means.' },
    { title: 'Square the distances across', latex: `\\sum (x - \\bar{x})^2 ${about(sxx, 3)} ${t(sxx, 3)}`, explanation: 'The same as for a standard deviation.', hint: 'Now just the $x$ distances, squared.' },
  ];
  if (only) steps.push(
    { title: 'And the distances up', latex: `\\sum (y - \\bar{y})^2 ${about(syy, 3)} ${t(syy, 3)}`, hint: 'The same for $y$.' },
    { title: 'Put them together', latex: `r = \\frac{${t(sxy, 3)}}{\\sqrt{${t(sxx, 3)} \\times ${t(syy, 3)}}} ${about(corr)} ${t(corr)}`, explanation: '$r$ is always between $-1$ and $1$.', hint: 'Divide by the square root of the other two multiplied.', tone: 'key' },
    final(`r ${about(corr)} ${t(corr)}`, what));
  else steps.push(
    { title: `Divide to get the slope`, latex: `m = \\frac{${t(sxy, 3)}}{${t(sxx, 3)}} ${about(k, 3)} ${t(k, 3)}`, hint: 'Slope is up over across.', tone: 'key' },
    { title: `Use the means to find $${c}$`, latex: `${c} = \\bar{y} - m\\bar{x} ${about(b, 3)} ${t(b, 3)}`, explanation: 'The line goes through both means, so put that point in.', hint: `Put the means into $y = mx + ${c}$.` },
    { ...final(eq, `${what} ($r ${about(corr, 3)} ${t(corr, 3)}$)`) });
  return {
    badge: only ? 'Correlation' : 'Line of best fit', picture: { kind: 'scatter', points, m: k, b }, steps,
    start: line(points.slice(0, 8).map(([x, y]) => `(${t(x)}, ${t(y)})`).join('\\ ') + (n > 8 ? '\\ \\ldots' : '')), like: only ? '0.95' : 'y = 1.9x + 0.5',
    say: only ? 'Find the correlation coefficient, r.' : undefined,
    check(a) {
      if (only) return about1(corr, 'Not quite. It has to be between $-1$ and $1$.')(a);
      if (!a.trim()) return unclear('Type your answer first.');
      const e = parse(a.replace(/^\s*(?:y|ŷ|f\(x\))\s*[=≈]\s*/i, ''));
      if (!e || !/x/.test(a)) return unclear('Write the line, like y = 1.9x + 0.5.');
      const at = (x: number) => value(toE(e), 'x', x);
      const [gb, gk] = [at(0), at(1) - at(0)];
      const [okK, okB] = [near(gk, k) || Math.abs(gk - k) < 0.006, near(gb, b) || Math.abs(gb - b) < 0.02 * Math.max(1, Math.abs(k * mx))];
      return okK && okB ? right() : okK ? nearly('The slope is right. Check where it crosses.') : okB ? nearly('It crosses in the right place. Check the slope.') : wrong('Not quite. Find the slope first.');
    },
  };
}

// ─── Normal distribution ────────────────────────────────────────────────────

/** The share of a normal distribution below z. */
export function below(z: number): number {
  if (z < 0) return 1 - below(-z);
  if (z > 8) return 1;
  // Adds up the series; it settles quickly this side of 8
  let term = z;
  let sum = z;
  for (let k = 1; k < 300 && Math.abs(term) > 1e-17; k++) sum += term *= (z * z) / (2 * k + 1);
  return 0.5 + (sum * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI);
}
export function zFor(p: number): number {
  let [lo, hi] = [-8, 8];
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (below(mid) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const N1 = `(${NUMBER})`;
const MEAN = new RegExp(`\\b(?:with )?(?:a )?(?:mean|average|μ|mu)(?: of| is)? ?[=:]? ?${N1}`, 'i');
const SD = new RegExp(`(?:standard deviation|std ?dev|\\bsd\\b|\\bs\\.d\\.|σ|sigma)(?: of| is)? ?[=:]? ?${N1}`, 'i');
const sayP = (p: number) => `${t(p, 4)}`;

function normal(s: string): StatsProblem | null {
  const starts = /^(?:z[- ]?(?:score|value)|p(?:robability)? ?\(? ?(?:that )?[a-z]? ?(?:[<>≤≥]|is )|p\(|normal(?:ly)?(?: distribution| probability| curve)?|(?:percent(?:age)?|proportion|fraction|share|probability|chance)(?: (?:of|that) \w+)* (?:is |are )?(?:below|under|above|over|between|less|more)|(?:what )?percentile|\d+(?:st|nd|rd|th) percentile)/i;
  if (!starts.test(s) || (!/\d/.test(s) && !/^(?:z[- ]?score|normal (?:distribution|probability|curve))$/i.test(s))) return null;
  const [mm, sm] = [MEAN.exec(s), SD.exec(s)];
  const rest = s.replace(MEAN, ' ').replace(SD, ' ').replace(/\s+/g, ' ');
  const standard = !mm && !sm && /(?:\bz\b|normal)/i.test(s) && !/score|value/i.test(s);
  const zed = /^z/i.test(s) && !/^z ?[<>]/i.test(s);
  if (!mm !== !sm || (!mm && !standard)) {
    if (zed || mm || sm) throw new StatsError(!mm && !sm ? 'Add the value, the mean and the standard deviation, like "z-score of 85 with mean 70 and standard deviation 10".' : `Add the ${mm ? 'standard deviation' : 'mean'} too.`);
    return null;
  }
  const [mean, sd] = mm ? [read(mm[1]), read(sm![1])] : [0, 1];
  if (sd <= 0) throw new StatsError('The standard deviation has to be more than 0.');
  const X = standard ? 'Z' : 'X';
  const N = NUMBER;
  const toZ = (x: number, name = 'z'): Step => ({ title: name === 'z' ? 'Find the z-score' : `Find the z-score of $${t(x)}$`, latex: `z = \\frac{x - \\mu}{\\sigma} = \\frac{${t(x)} - ${paren(mean)}}{${t(sd)}} ${about((x - mean) / sd)} ${t((x - mean) / sd)}`, explanation: 'How far from the mean is it, counted in standard deviations?', hint: 'Take away the mean, then divide by the standard deviation.', tone: 'key' });
  const given = standard ? line('\\mu = 0, \\quad \\sigma = 1') : line(`\\mu = ${t(mean)}, \\quad \\sigma = ${t(sd)}`);

  if (zed) {
    const x = new RegExp(N).exec(rest);
    if (!x) throw new StatsError('The z-score of what? Like "z-score of 85 with mean 70 and standard deviation 10".');
    const v = read(x[0]);
    const z = (v - mean) / sd;
    return {
      badge: 'z-score', picture: { kind: 'normal', mean, sd, from: mean, to: v, marks: [v], shaded: false }, start: line(`x = ${t(v)}, \\quad \\mu = ${t(mean)}, \\quad \\sigma = ${t(sd)}`), like: '1.5', check: about1(z, 'Not quite. Take away the mean, then divide by the standard deviation.'),
      steps: [
        { title: 'Find how far it is from the mean', latex: `${t(v)} - ${paren(mean)} = ${t(v - mean)}`, explanation: v < mean ? 'It is negative because it is below the mean.' : undefined, hint: 'Take the mean away from the value.' },
        { title: 'Divide by the standard deviation', latex: `z = \\frac{${t(v - mean)}}{${t(sd)}} ${about(z)} ${t(z)}`, explanation: 'That says how many standard deviations it is from the mean.', hint: 'How many standard deviations is that?', tone: 'key' },
        final(`z ${about(z)} ${t(z)}`, `If the data is normally distributed, about ${(below(z) * 100).toFixed(1)}% is below this.`),
      ],
    };
  }
  const nth = /(\d+(?:\.\d+)?)(?:st|nd|rd|th) percentile/i.exec(rest);
  if (nth) {
    const p = read(nth[1]) / 100;
    if (p <= 0 || p >= 1) throw new StatsError('A percentile is between 0 and 100.');
    const z = zFor(p);
    const x = mean + z * sd;
    return {
      badge: 'Percentile', picture: { kind: 'normal', mean, sd, from: -Infinity, to: x, marks: [x], shaded: true }, start: given, like: '82.8', check: about1(x),
      steps: [
        { title: 'Find the z-score', latex: `P(Z < z) = ${sayP(p)} \\;\\Rightarrow\\; z ${about(z, 3)} ${t(z, 3)}`, explanation: `Look for ${sayP(p)} inside a z-table, or use inverse normal on a calculator.`, hint: `Which z-score has ${nth[1]}% below it?`, tone: 'key' },
        { title: 'Turn it back into a value', latex: `x = \\mu + z\\sigma = ${t(mean)} + ${paren(r(z, 3))} \\times ${t(sd)}`, explanation: 'That is the z-score formula turned around.', hint: 'Go that many standard deviations from the mean.' },
        final(`x ${about(x, 2)} ${t(x, 2)}`, `${nth[1]}% of values are below this.`),
      ],
    };
  }
  const two = new RegExp(`between ${N1} (?:and|to) ${N1}|${N1} ?(?:<|≤|<=) ?[a-z] ?(?:<|≤|<=) ?${N1}`, 'i').exec(rest);
  const one = new RegExp(`(below|under|less(?: than)?|at most|above|over|more(?: than)?|greater(?: than)?|at least|<=?|>=?|≤|≥|percentile (?:of|for|is)) ?${N1}`, 'i').exec(rest);
  if (!two && !one) {
    if (/percentile/i.test(s)) return null;
    throw new StatsError(`Which part? Like "normal distribution mean ${mean} sd ${sd} below ${r(mean + sd)}", or "between ${r(mean - sd)} and ${r(mean + sd)}".`);
  }
  const [from, to] = two ? [read(two[1] ?? two[3]), read(two[2] ?? two[4])].sort((a, b) => a - b) : /above|over|more|great|least|>|≥/i.test(one![1]) ? [read(one![2]), Infinity] : [-Infinity, read(one![2])];
  const [za, zb] = [from, to].map((x) => (x - mean) / sd);
  const [pa, pb] = [below(za), below(zb)];
  const p = pb - pa;
  const range = two ? `${t(from)} < ${X} < ${t(to)}` : to === Infinity ? `${X} > ${t(from)}` : `${X} < ${t(to)}`;
  const steps: Step[] = [];
  const edges = [from, to].filter(Number.isFinite);
  if (!standard) steps.push(...edges.map((x) => toZ(x, edges.length > 1 ? 'x' : 'z')));
  const cell = (z: number) => `P(Z < ${t(z)}) ${about(below(z))} ${t(below(z))}`;
  steps.push({ title: 'Look it up', latex: edges.map((x) => cell((x - mean) / sd)).join(' \\\\ ').replace(/^(.*\\\\.*)$/, '\\begin{aligned} $1 \\end{aligned}'), explanation: 'A z-table, or normal CDF on a calculator, gives the share below each z-score.', hint: 'A z-table gives the share below.', tone: 'key' });
  if (two) steps.push({ title: 'Subtract', latex: `${t(pb)} - ${t(pa)} ${about(p)} ${t(p)}`, explanation: 'Everything below the top one, without what is below the bottom one.', hint: 'You want only the part in between.' });
  else if (to === Infinity) steps.push({ title: 'Take it from 1', latex: `1 - ${t(pa)} ${about(p)} ${t(p)}`, explanation: 'The table gives the share below, and you want the share above.', hint: 'The whole curve is 1.' });
  steps.push(final(`P(${range}) ${about(p)} ${t(p)}`, `That's about ${(p * 100).toFixed(1)}%.`));
  return { badge: 'Normal distribution', picture: { kind: 'normal', mean, sd, from, to, marks: edges, shaded: true }, start: line(`P(${range})${standard ? '' : `, \\quad \\mu = ${t(mean)}, \\quad \\sigma = ${t(sd)}`}`), steps, like: '0.8413 or 84.13%', check: about1(p, 'Not quite. Find the z-score, then the share below it.') };
}

export function similarStatistics(q: StatsProblem, input: string, rand: () => number): string | null {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const p = q.picture;
  if (p.kind === 'spread') {
    // A whole-number mean, so it can be done by hand
    const data = Array.from({ length: 4 }, () => n(2, 15));
    const last = 5 - (data.reduce((a, b) => a + b, 0) % 5);
    return `${/population/i.test(q.badge) ? 'population' : 'sample'} ${/variance/.test(q.badge) ? 'variance' : 'standard deviation'} of ${[...data, last + 5].join(', ')}`;
  }
  if (p.kind === 'box') return input.replace(/[-−\d.][-−\d., and]*$/i, Array.from({ length: n(7, 10) }, (_, i) => (i === 0 && rand() < 0.4 ? n(35, 45) : n(2, 20))).join(', '));
  if (p.kind === 'scatter') {
    const [k, b] = [pickSlope(rand), n(0, 9)];
    return input.replace(/[(x].*$/i, '').replace(/\s+$/, ' ') + [1, 2, 3, 4, 5].map((x) => `(${x}, ${k * x + b + (k < 0 ? 15 : 0) + n(-1, 1)})`).join(', ');
  }
  const [mean, sd] = [n(5, 12) * 10, n(1, 5) * 4];
  const at = () => mean + (n(-4, 4) || 2) * (sd / 2);
  if (/z-score/.test(q.badge)) return `z-score of ${at()} with mean ${mean} and standard deviation ${sd}`;
  if (q.badge === 'Percentile') return `${n(1, 9) * 10 + 5}th percentile with mean ${mean} and standard deviation ${sd}`;
  if (p.from !== -Infinity && p.to !== Infinity) return `probability between ${mean - n(1, 3) * (sd / 2)} and ${mean + n(1, 3) * (sd / 2)} with mean ${mean} and standard deviation ${sd}`;
  return `probability ${p.to === Infinity ? 'above' : 'below'} ${at()} with mean ${mean} and standard deviation ${sd}`;
}
const pickSlope = (rand: () => number) => [2, 3, 4, -2, -3][Math.floor(rand() * 5)];
