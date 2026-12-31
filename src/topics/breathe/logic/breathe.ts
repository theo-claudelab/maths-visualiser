export interface Pattern { name: string; ask: string; about: string; phases: [string, number][] }
export const PATTERNS: Pattern[] = [
  { name: 'Calm', ask: 'breathing exercise', about: 'Even and slow, about six breaths a minute', phases: [['Breathe in', 5], ['Breathe out', 5]] },
  { name: 'Box', ask: 'box breathing', about: 'Four equal sides, to settle and focus', phases: [['Breathe in', 4], ['Hold', 4], ['Breathe out', 4], ['Hold', 4]] },
  { name: '4-7-8', ask: '4-7-8 breathing', about: 'A long breath out, for winding down', phases: [['Breathe in', 4], ['Hold', 7], ['Breathe out', 8]] },
];
export function readBreathe(input: string): Pattern | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (/^box breath(?:ing|e)?$/.test(s)) return PATTERNS[1];
  if (/^4[- ]7[- ]8(?: breath(?:ing|e)?)?$/.test(s)) return PATTERNS[2];
  return /^(?:breathing(?: exercises?)?|breathe|breath work|deep breathing|calm(?: me)? down)$/.test(s) ? PATTERNS[0] : null;
}
/** Where in the pattern we are after `t` seconds, and how full the lungs are (0 to 1). */
export function breathAt(p: Pattern, t: number) {
  const round = p.phases.reduce((s, [, n]) => s + n, 0);
  let left = t % round;
  let full = 0;
  for (const [say, n] of p.phases) {
    const to = say === 'Breathe in' ? 1 : say === 'Breathe out' ? 0 : full;
    if (left < n) {
      const part = left / n;
      return { say, count: Math.ceil(n - left), full: full + (to - full) * (part * part * (3 - 2 * part)), rounds: Math.floor(t / round) };
    }
    left -= n;
    full = to;
  }
  return { say: p.phases[0][0], count: p.phases[0][1], full: 0, rounds: Math.floor(t / round) };
}
