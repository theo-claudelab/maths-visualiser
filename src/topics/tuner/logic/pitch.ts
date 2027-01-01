/** What a string's tuned to, by its name and octave. */
export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Notes are numbered the way MIDI does it: 69 is the A above middle C, at 440 Hz. */
export const hzOf = (note: number) => 440 * 2 ** ((note - 69) / 12);
export const noteOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);
export const nameOfNote = (n: number) => NAMES[((Math.round(n) % 12) + 12) % 12];
export const octaveOf = (n: number) => Math.floor(Math.round(n) / 12) - 1;

export const INSTRUMENTS = {
  guitar: { name: 'Guitar', strings: [40, 45, 50, 55, 59, 64] },
  dropd: { name: 'Drop D', strings: [38, 45, 50, 55, 59, 64] },
  ukulele: { name: 'Ukulele', strings: [67, 60, 64, 69] },
  bass: { name: 'Bass', strings: [28, 33, 38, 43] },
  violin: { name: 'Violin', strings: [55, 62, 69, 76] },
  any: { name: 'Any note', strings: [] },
} as const;
export type Instrument = keyof typeof INSTRUMENTS;

/**
 * The note in a moment of sound, or null if there isn't a clear one. It slides the sound along itself to find how
 * long it takes to repeat (McLeod's method), which isn't fooled by a string's louder overtones the way a spectrum is.
 */
export function pitch(buf: Float32Array, rate: number): { hz: number; clear: number } | null {
  const n = buf.length;
  let power = 0;
  for (const v of buf) power += v * v;
  if (Math.sqrt(power / n) < 0.006) return null;
  const most = Math.min(Math.floor(rate / 27), Math.floor(n / 2));
  const like = new Float32Array(most);
  // How well it matches itself this far along, from -1 to 1
  let energy = 2 * power;
  for (let t = 0; t < most; t++) {
    let sum = 0;
    for (let i = 0; i < n - t; i++) sum += buf[i] * buf[i + t];
    like[t] = energy > 0 ? (2 * sum) / energy : 0;
    energy -= buf[t] * buf[t] + buf[n - 1 - t] * buf[n - 1 - t];
  }
  // The top of each hump after it first stops matching
  const tops: number[] = [];
  let t = 1;
  while (t < most && like[t] > 0) t++;
  for (let top = 0; t < most - 1; t++) {
    if (like[t] > 0) {
      if (!top || like[t] > like[top]) top = t;
      if (like[t + 1] <= 0 || t === most - 2) {
        if (like[t + 1] <= 0 || top < t) tops.push(top);
        top = 0;
      }
    }
  }
  const best = Math.max(0, ...tops.map((i) => like[i]));
  if (best < 0.8) return null;
  // The first that's nearly as good as the best, or it'd come out an octave low
  const at = tops.find((i) => like[i] >= best * 0.93)!;
  const [a, b, c] = [like[at - 1], like[at], like[at + 1] ?? like[at]];
  const shift = a - 2 * b + c ? (a - c) / (2 * (a - 2 * b + c)) : 0;
  const hz = rate / (at + shift);
  return hz > 25 && hz < 2500 ? { hz, clear: best } : null;
}

export interface Reading { /** The note to aim for. */ note: number; /** How far off, in hundredths of a semitone. */ cents: number; string: number | null }
/** Which string it must be, or just the nearest note. `only` is a string you've chosen to tune. */
export function reading(hz: number, instrument: Instrument, only: number | null = null): Reading {
  const exact = noteOf(hz);
  const strings: readonly number[] = INSTRUMENTS[instrument].strings;
  if (!strings.length) return { note: Math.round(exact), cents: (exact - Math.round(exact)) * 100, string: null };
  const i = only ?? strings.reduce((best, s, k) => (Math.abs(s - exact) < Math.abs(strings[best] - exact) ? k : best), 0);
  return { note: strings[i], cents: (exact - strings[i]) * 100, string: i };
}
/** Close enough that nobody would hear it. */
export const IN_TUNE = 5;

export function readTuner(input: string): { instrument: Instrument } | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const m = /^(?:(?:tune|open|online) )?(?:my |the |a )?(guitar|drop d|ukulele|uke|bass(?: guitar)?|violin|chromatic|instrument|pitch)? ?(?:tuner|tuning)$/.exec(s) ?? /^(?:tune|how (?:do i|to) tune) (?:my |an? |the )?(guitar|ukulele|uke|bass(?: guitar)?|violin|instrument)(?: to drop d)?$/.exec(s);
  if (!m || /^(?:tune|open|online) ?(?:tuning)?$|^tuning$/.test(s)) return null;
  const k = /drop d/.test(s) ? 'dropd' : /^uk/.test(m[1] ?? '') ? 'ukulele' : /^bass/.test(m[1] ?? '') ? 'bass' : m[1] === 'violin' ? 'violin' : /^(?:chromatic|instrument|pitch)$/.test(m[1] ?? '') ? 'any' : 'guitar';
  return { instrument: k };
}
