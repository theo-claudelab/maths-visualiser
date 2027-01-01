export interface Sleep { kind: 'wake' | 'bed'; /** Minutes past midnight; null is right now. */ at: number | null }
export const CYCLE = 90;
/** How long most people take to drop off. */
export const DROP_OFF = 15;
const clock = (s: string): number | null => {
  const m = /^(\d{1,2})(?::(\d{2}))? ?(a\.?m\.?|p\.?m\.?)?$/.exec(s);
  if (!m) return s === 'noon' ? 720 : s === 'midnight' ? 0 : null;
  let h = Number(m[1]);
  if (h > (m[3] ? 12 : 23) || Number(m[2] ?? 0) > 59 || (m[3] && !h)) return null;
  if (m[3]) h = (h % 12) + (m[3][0] === 'p' ? 12 : 0);
  return h * 60 + Number(m[2] ?? 0);
};
/** Good times to go to bed, or to get up, with how many cycles of sleep each gives. Most first. */
export const options = (s: Sleep, now: number) => [6, 5, 4, 3].map((n) => ({ cycles: n, at: (((s.kind === 'wake' ? (s.at ?? 420) - DROP_OFF - n * CYCLE : (s.at ?? now) + DROP_OFF + n * CYCLE) % 1440) + 1440) % 1440 }));
export function readSleep(input: string): Sleep | null {
  const s = input.trim().toLowerCase().replace(/[?!]+$/, '').replace(/(?<![ap]\.m)\.$/, '').replace(/\s+/g, ' ');
  if (/^(?:sleep calculator|bedtime calculator|sleep cycles?(?: calculator)?|when should i (?:go to (?:bed|sleep)|sleep))$/.test(s)) return { kind: 'wake', at: 420 };
  if (/^(?:when should i wake up|(?:if i )?(?:go(?:ing)? to (?:bed|sleep)|sleep) (?:right )?now|what time should i wake up)$/.test(s)) return { kind: 'bed', at: null };
  const wake = /^(?:(?:when|what time) should i (?:go to (?:bed|sleep)|sleep) (?:to (?:wake|get) up|if i (?:wake|get|have to get|need to (?:be|get|wake)) up) at|(?:bedtime|sleep) (?:for|to) (?:wak(?:e|ing) up (?:at )?)?|wake up at) ?(.+)$/.exec(s);
  const bed = /^(?:(?:when|what time) should i (?:wake|get) up if i (?:go to (?:bed|sleep)|sleep) at|(?:go(?:ing)? to (?:bed|sleep)|sleep|bed) at) (.+)$/.exec(s);
  const at = clock((wake ?? bed)?.[1] ?? '');
  return at === null ? null : { kind: wake ? 'wake' : 'bed', at };
}
