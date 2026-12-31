export type TimerQuery = { kind: 'timer'; seconds: number; /** What it's for, if it says: "pasta". */ name: string } | { kind: 'stopwatch' };

const UNIT: Record<string, number> = { h: 3600, m: 60, s: 1 };

const LENGTH = /(\d+(?:\.\d+)?|(?<![a-z])an?|half an)[\s-]*(h(?:ou)?rs?|h|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)(?![a-z])/gi;

/** "1 hour 30 min", "90 s", "5:30" → seconds, plus any words left over. A plain number is minutes. */
function readLength(text: string): { seconds: number; rest: string } | null {
  const clock = /(?<!\d)(?:(\d+):)?(\d{1,3}):(\d{2})(?!\d)/.exec(text);
  if (clock) return { seconds: Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]), rest: text.replace(clock[0], ' ') };
  let seconds = 0;
  const rest = text.replace(LENGTH, (_, n: string, u: string) => {
    const amount = n.toLowerCase() === 'half an' ? 0.5 : /^a/i.test(n) ? 1 : Number(n);
    seconds += amount * UNIT[u[0].toLowerCase()];
    return ' ';
  });
  if (seconds > 0) return { seconds: Math.round(seconds), rest: rest.replace(/^\s*and\b|\s+and\s+(?=\s)/gi, ' ') };
  const plain = /(?<![\d.])\d+(?:\.\d+)?(?![\d.])/.exec(text);
  return plain && Number(plain[0]) > 0 ? { seconds: Math.round(Number(plain[0]) * 60), rest: text.replace(plain[0], ' ') } : null;
}
export function readDuration(text: string): number | null {
  const r = readLength(text);
  return r && !r.rest.replace(/[\s,]/g, '') ? r.seconds : null;
}

const HALF_TYPED = ['minutes', 'minutes and', 'seconds', 'seconds and', 'hours', 'hours and', 'called', 'named', 'for'];
export function readTimer(input: string): TimerQuery | null {
  const s = input.trim().replace(/\s+/g, ' ').replace(/[?!.]+$/, '').replace(/^(?:set|start) (?:an? )?/i, '');
  if (/^stop ?watch$/i.test(s)) return { kind: 'stopwatch' };
  if (/^pomodoro$/i.test(s)) return { kind: 'timer', seconds: 25 * 60, name: '' };
  if (/^(?:timers?|countdown)$/i.test(s)) return { kind: 'timer', seconds: 300, name: '' };
  const word = /^(?:timer|countdown)\b|[ -]timer\b/i.exec(s);
  if (!word) return null;
  const body = s.replace(word[0], ' ').replace(/^ (?:for|of) /i, ' ');
  const read = readLength(body);
  if (!read || read.seconds <= 0 || read.seconds > 100 * 3600) return null;
  const rest = read.rest.replace(/\s+/g, ' ').trim();
  // While the unit is being typed ("5 minu"), it isn't a name yet
  const typing = body.trim().endsWith(rest) && HALF_TYPED.some((w) => w.startsWith(rest.toLowerCase()));
  const name = typing ? '' : cleanName(rest);
  return { kind: 'timer', seconds: read.seconds, name };
}
/** Only what will read back the same: no lengths of time, and nothing endless. */
export const cleanName = (raw: string) =>
  raw
    .replace(LENGTH, ' ')
    .replace(/\b(?:timer|countdown)\b|\d+:\d+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:(?:for|of|called|named|my|the|an?) )+/i, '')
    .replace(/ (?:for|called|named)$/i, '')
    .replace(/^[,:"'-]+|[,:"']+$/g, '')
    .trim()
    .slice(0, 30)
    .trim();

/** 65 → "1:05", 3700 → "1:01:40". */
export function clockText(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds));
  const [h, m, s] = [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60];
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`;
}

const inWords = (s: number) => [[Math.floor(s / 3600), 'hour'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']].filter(([n]) => n).map(([n, u]) => `${n} ${u}`).join(' ');
export const timerQuestion = (s: number, name = '') => `timer ${inWords(s)}${name && ` for ${name}`}`;
export const lengthText = inWords;
