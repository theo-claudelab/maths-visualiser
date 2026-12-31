export type ChanceQuery = { kind: 'coin'; count: number } | { kind: 'dice'; count: number; sides: number } | { kind: 'number'; from: number; to: number } | { kind: 'pick'; options: string[] } | { kind: 'password'; length: number };

export function readChance(input: string): ChanceQuery | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  let m = /^(?:flip|toss) (?:an? |(\d+) )?coins?$/.exec(s);
  if (m || /^(?:coin (?:flip|toss)|heads or tails)$/.test(s)) return limit(Number(m?.[1] ?? 1), (count) => ({ kind: 'coin', count }));
  m = /^(?:roll|throw) (?:an? |(\d+) )?(?:dice|die)$/.exec(s);
  if (m || s === 'dice roll') return limit(Number(m?.[1] ?? 1), (count) => ({ kind: 'dice', count, sides: 6 }));
  m = /^roll (?:an? )?(\d*)d(\d+)$/.exec(s);
  if (m && Number(m[2]) >= 2 && Number(m[2]) <= 1000) return limit(Number(m[1] || 1), (count) => ({ kind: 'dice', count, sides: Number(m![2]) }));
  m = /^(?:pick )?(?:a )?random number(?: (?:from |between )?(-?\d{1,12})(?: ?(?:to|and|-) ?(-?\d{1,12}))?)?$/.exec(s);
  if (m) {
    const [a, b] = m[2] !== undefined ? [Number(m[1]), Number(m[2])] : [1, Number(m[1] ?? 100)];
    return { kind: 'number', from: Math.min(a, b), to: Math.max(a, b) };
  }
  m = /^(?:(?:generate |make |create |random |strong |secure |new )*(?:a |an? )?(?:random |strong |secure )?password(?: generator)?|password)(?: (?:with |of )?(\d{1,3})(?: (?:characters|letters|long))?)?$/.exec(s);
  if (m) return { kind: 'password', length: Math.min(64, Math.max(8, Number(m[1] ?? 16))) };
  if (/^(?:spin (?:the|a) wheel|(?:wheel )?spinner|wheel|decision maker)$/.test(s)) return { kind: 'pick', options: ['1', '2', '3', '4', '5', '6'] };
  m = /^(?:pick|choose|spin)(?: one)?(?: (?:of|from|between))?:? (.+)$/i.exec(input.trim().replace(/[?!.]+$/, ''));
  if (m) {
    const options = m[1].split(/\s*,\s*(?:or\s+|and\s+)?|\s+or\s+/i).map((o) => o.trim()).filter(Boolean);
    if (options.length >= 2) return { kind: 'pick', options };
  }
  return null;
}
const limit = (n: number, make: (n: number) => ChanceQuery) => (n >= 1 && n <= 50 ? make(n) : null);

/** A fair whole number from a to b (from the browser's secure source, without favouring any). */
export function randomInt(a: number, b: number): number {
  const size = b - a + 1;
  const max = Math.floor(2 ** 53 / size) * size;
  for (;;) {
    const [hi, lo] = crypto.getRandomValues(new Uint32Array(2));
    const v = (hi & 0x1fffff) * 2 ** 32 + lo;
    if (v < max) return a + (v % size);
  }
}

const SETS = { letters: 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!@#$%&*-_=+?' };
/** No look-alikes (l, 1, I, O, 0), and at least one of each kind asked for. */
export function password(length: number, use: { digits: boolean; symbols: boolean }): string {
  const sets = [SETS.letters, ...(use.digits ? [SETS.digits] : []), ...(use.symbols ? [SETS.symbols] : [])];
  const all = sets.join('');
  for (;;) {
    const p = Array.from({ length }, () => all[randomInt(0, all.length - 1)]).join('');
    if (sets.every((s) => [...p].some((c) => s.includes(c)))) return p;
  }
}
