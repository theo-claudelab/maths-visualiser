import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, hzOf, noteOf, pitch, readTuner, reading } from './pitch';

/** A plucked string: overtones louder than the note itself, a little noise, and dying away. */
function string(hz: number, rate = 48_000, n = 4096, noise = 0.02) {
  let s = 7;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  return Float32Array.from({ length: n }, (_, i) => {
    const t = i / rate;
    return 0.2 * Math.exp(-t * 3) * (0.5 * Math.sin(2 * Math.PI * hz * t) + 0.9 * Math.sin(4 * Math.PI * hz * t + 1) + 0.6 * Math.sin(6 * Math.PI * hz * t + 2) + 0.3 * Math.sin(8 * Math.PI * hz * t)) + noise * 0.1 * rand();
  });
}
const all = [...new Set(Object.values(INSTRUMENTS).flatMap((i) => [...i.strings]))];
describe.each([44_100, 48_000])('at %s Hz', (rate) => {
  it.each(all)('hears note %s within a couple of cents, in tune and out', (note) => {
    for (const cents of [-30, 0, 17]) {
      const heard = pitch(string(hzOf(note + cents / 100), rate), rate);
      expect(heard, `${cents}`).not.toBeNull();
      expect(Math.abs((noteOf(heard!.hz) - note) * 100 - cents)).toBeLessThan(3);
    }
  });
});
it('hears nothing in silence or hiss', () => {
  expect(pitch(new Float32Array(4096), 48_000)).toBeNull();
  let s = 3;
  expect(pitch(Float32Array.from({ length: 4096 }, () => (((s = (s * 16807) % 2147483647) / 2147483647) - 0.5) * 0.4), 48_000)).toBeNull();
});
it('works out the string', () => {
  expect(reading(hzOf(45) * 1.01, 'guitar')).toMatchObject({ string: 1, note: 45 });
  expect(reading(hzOf(45), 'guitar', 0).cents).toBeCloseTo(500);
  expect(reading(hzOf(61.2), 'any')).toMatchObject({ note: 61, string: null });
});
it('reads the question', () => {
  expect(readTuner('guitar tuner')).toEqual({ instrument: 'guitar' });
  expect(readTuner('tuner')).toEqual({ instrument: 'guitar' });
  expect(readTuner('tune my ukulele')).toEqual({ instrument: 'ukulele' });
  expect(readTuner('tuning')).toBeNull();
  expect(readTuner('tuning fork')).toBeNull();
});
