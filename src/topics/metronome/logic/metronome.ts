export interface Beat { bpm: number; beats: number }
export const [SLOWEST, FASTEST] = [30, 240];
export function readMetronome(input: string): Beat | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, ' ');
  const m = /^metronome(?: (?:at )?(\d{1,3})(?: ?bpm)?)?(?:,? (?:in )?(\d)\/[248])?$/.exec(s) ?? /^(\d{2,3}) ?bpm(?: metronome)?(?:,? (?:in )?(\d)\/[248])?$/.exec(s);
  if (!m) return null;
  return { bpm: Math.min(FASTEST, Math.max(SLOWEST, Number(m[1] ?? 100))), beats: Math.min(8, Math.max(1, Number(m[2] ?? 4))) };
}
export const metronomeQuestion = (b: Beat) => `metronome ${b.bpm} bpm ${b.beats}/4`;
/** What musicians call it. */
export const tempoName = (bpm: number) => (bpm < 60 ? 'Largo' : bpm < 76 ? 'Adagio' : bpm < 108 ? 'Andante' : bpm < 120 ? 'Moderato' : bpm < 156 ? 'Allegro' : bpm < 176 ? 'Vivace' : 'Presto');
/** Beats per minute from the times of the last few taps. */
export function tapTempo(taps: number[]): number | null {
  if (taps.length < 2) return null;
  return Math.min(FASTEST, Math.max(SLOWEST, Math.round((60_000 * (taps.length - 1)) / (taps.at(-1)! - taps[0]))));
}
