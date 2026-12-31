export type TimerQuery = { kind: 'timer'; seconds: number } | { kind: 'stopwatch' };

const UNIT: Record<string, number> = { h: 3600, m: 60, s: 1 };

/** "1 hour 30 min", "90 s", "5:30" → seconds. A plain number is minutes. */
export function readDuration(text: string): number | null {
  const s = text.trim();
  const clock = /^(?:(\d+):)?(\d{1,3}):(\d{2})$/.exec(s);
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  if (/^\d+(?:\.\d+)?$/.test(s)) return Math.round(Number(s) * 60);
  let total = 0;
  const rest = s.replace(/(\d+(?:\.\d+)?|an?|half an)[\s-]*(h(?:ou)?rs?|h|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)(?![a-z])/g, (_, n: string, u: string) => {
    total += (n === 'half an' ? 0.5 : /^a/.test(n) ? 1 : Number(n)) * UNIT[u[0]];
    return '';
  });
  return total > 0 && !rest.replace(/\band\b|[\s,]/g, '') ? Math.round(total) : null;
}

export function readTimer(input: string): TimerQuery | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(?:set|start) (?:an? )?/, '');
  if (/^stop ?watch$/.test(s)) return { kind: 'stopwatch' };
  if (s === 'pomodoro') return { kind: 'timer', seconds: 25 * 60 };
  const m = /^(?:timer|countdown)(?: (?:for|of))?(?: (.+))?$/.exec(s);
  const back = m ? null : /^(.+?)[ -]timer$/.exec(s);
  if (!m && !back) return null;
  const text = m ? m[1] : back![1];
  if (!text) return { kind: 'timer', seconds: 300 };
  // While the unit is being typed ("5 minu"), go by the part that's readable so far
  const seconds = readDuration(text) ?? readDuration(text.replace(/\s*[a-z]+$/, ''));
  return seconds && seconds <= 100 * 3600 ? { kind: 'timer', seconds } : null;
}

/** 65 → "1:05", 3700 → "1:01:40". */
export function clockText(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds));
  const [h, m, s] = [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60];
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`;
}

export const timerQuestion = (s: number) => `timer ${[[Math.floor(s / 3600), 'hour'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']].filter(([n]) => n).map(([n, u]) => `${n} ${u}`).join(' ')}`;
