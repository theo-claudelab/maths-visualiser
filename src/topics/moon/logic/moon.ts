const MONTH = 29.530588853; // days from new moon to new moon, on average
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const DAY = 86_400_000;

export const readMoon = (input: string) => /^(?:what(?:'s| is) )?(?:the )?(?:moon(?: phase| tonight)?|phase of the moon|(?:next |when is the next )?(?:full|new) moon)\??$/i.test(input.trim());

export interface Moon {
  /** 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
  phase: number;
  name: string;
  /** How much of the face is lit, 0 to 1. */
  lit: number;
  nextFull: Date;
  nextNew: Date;
}
/** The moon's phase from its average cycle: good to within a day. */
export function moonAt(at: Date): Moon {
  const phase = ((((at.getTime() - NEW_MOON) / DAY / MONTH) % 1) + 1) % 1;
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  // The four main phases are moments, so give them about a day either side
  const near = Math.round(phase * 4) / 4;
  const name = Math.abs(phase - near) * MONTH < 1 ? names[(near * 8) % 8] : names[Math.floor(phase * 4) * 2 + 1];
  const until = (p: number) => new Date(at.getTime() + ((((p - phase) % 1) + 1) % 1) * MONTH * DAY);
  return { phase, name, lit: (1 - Math.cos(2 * Math.PI * phase)) / 2, nextFull: until(0.5), nextNew: until(0) };
}
/** The outline of the lit part, on a circle of radius r at 0,0 (as seen from the northern hemisphere). */
export function litPath(phase: number, r: number): string {
  const k = Math.cos(2 * Math.PI * phase) * r; // where the edge of the shadow crosses the middle
  const waxing = phase < 0.5;
  return `M 0 ${-r} A ${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r} A ${Math.abs(k)} ${r} 0 0 ${k > 0 === waxing ? 0 : 1} 0 ${-r} Z`;
}
