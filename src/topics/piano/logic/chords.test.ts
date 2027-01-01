import { describe, expect, it } from 'vitest';
import { chordName, readPiano } from './chords';

describe('chords', () => {
  it.each([['C major chord', 'C E G'], ['Am chord', 'A C E'], ['F# major chord', 'F♯ A♯ C♯'], ['B flat major chord', 'B♭ D F'], ['Bb7 chord', 'B♭ D F A♭'], ['Cmaj7 chord', 'C E G B'], ['CM7 chord', 'C E G B'], ['Cm7 chord', 'C E♭ G B♭'], ['C minor chord', 'C E♭ G'], ['B dim chord', 'B D F'], ['Dsus4 chord', 'D G A'], ['what are the notes in E minor chord', 'E G B'], ['C dim7 chord', 'C E♭ G♭ B𝄫']])('%s', (q, names) => expect(readPiano(q)?.names.join(' ')).toBe(names));
  it.each([['D major scale', 'D E F♯ G A B C♯ D'], ['A minor scale', 'A B C D E F G A'], ['F major scale', 'F G A B♭ C D E F'], ['C# minor scale', 'C♯ D♯ E F♯ G♯ A B C♯'], ['A harmonic minor scale', 'A B C D E F G♯ A'], ['C pentatonic scale', 'C D E G A C']])('%s', (q, names) => expect(readPiano(q)?.names.join(' ')).toBe(names));
  it.each([['what chord is C E G', 'C'], ['what chord is A C E', 'Am'], ['what chord is E G C', 'C/E'], ['what chord is G, B, D, F', 'G7'], ['what chord is C D E', null]])('%s', (q, title) => expect(readPiano(q)).toMatchObject({ kind: 'name', title }));
  it.each(['a scale', 'a chord', 'chord', 'map scale', 'pH scale', 'chord of a circle', 'grand piano', 'Celsius scale'])('leaves %s alone', (q) => expect(readPiano(q)).toBeNull());
});
it('names what is held down', () => {
  expect(chordName([60, 64, 67])).toBe('C');
  expect(chordName([64, 67, 72])).toBe('C/E');
  expect(chordName([57, 60, 64, 67])).toBe('Am7');
  expect(chordName([60, 64, 67, 74])).toBe('Cadd9');
  expect(chordName([60, 67])).toBe('C5');
  expect(chordName([60, 61])).toBeNull();
});
