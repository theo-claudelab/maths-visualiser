/** Semitones above the root. */
const CHORDS: { id: string; say: string; short: string; names: RegExp; steps: number[] }[] = [
  { id: 'maj', say: 'major', short: '', names: /^(?:major|maj|M)?$/, steps: [0, 4, 7] },
  { id: 'min', say: 'minor', short: 'm', names: /^(?:minor|min|m)$/, steps: [0, 3, 7] },
  { id: 'dim', say: 'diminished', short: 'dim', names: /^(?:diminished|dim|°)$/, steps: [0, 3, 6] },
  { id: 'aug', say: 'augmented', short: 'aug', names: /^(?:augmented|aug|\+)$/, steps: [0, 4, 8] },
  { id: 'sus2', say: 'suspended 2nd', short: 'sus2', names: /^(?:sus ?2|suspended 2nd|suspended second)$/, steps: [0, 2, 7] },
  { id: 'sus4', say: 'suspended 4th', short: 'sus4', names: /^(?:sus ?4?|suspended 4th|suspended fourth|suspended)$/, steps: [0, 5, 7] },
  { id: '7', say: 'dominant 7th', short: '7', names: /^(?:7|7th|dominant 7(?:th)?|dom ?7|seventh|dominant seventh)$/, steps: [0, 4, 7, 10] },
  { id: 'maj7', say: 'major 7th', short: 'maj7', names: /^(?:maj(?:or)? ?7(?:th)?|M7|major seventh)$/, steps: [0, 4, 7, 11] },
  { id: 'min7', say: 'minor 7th', short: 'm7', names: /^(?:min(?:or)? ?7(?:th)?|m7|minor seventh)$/, steps: [0, 3, 7, 10] },
  { id: 'dim7', say: 'diminished 7th', short: 'dim7', names: /^(?:dim(?:inished)? ?7(?:th)?)$/, steps: [0, 3, 6, 9] },
  { id: 'hdim', say: 'half-diminished', short: 'm7♭5', names: /^(?:half[- ]dim(?:inished)?|m7(?:b|♭)5)$/, steps: [0, 3, 6, 10] },
  { id: '6', say: 'major 6th', short: '6', names: /^(?:6|6th|maj(?:or)? ?6(?:th)?)$/, steps: [0, 4, 7, 9] },
  { id: 'add9', say: 'added 9th', short: 'add9', names: /^(?:add ?9)$/, steps: [0, 4, 7, 14] },
  { id: '9', say: '9th', short: '9', names: /^(?:9|9th)$/, steps: [0, 4, 7, 10, 14] },
  { id: '5', say: 'power', short: '5', names: /^(?:5|power)$/, steps: [0, 7] },
];
export type ChordId = (typeof CHORDS)[number]['id'];
const SCALES: { say: string; names: RegExp; steps: number[] }[] = [
  { say: 'major', names: /^(?:major|maj)?$/, steps: [0, 2, 4, 5, 7, 9, 11, 12] },
  { say: 'minor', names: /^(?:natural |)(?:minor|min|m)$/, steps: [0, 2, 3, 5, 7, 8, 10, 12] },
  { say: 'harmonic minor', names: /^harmonic minor$/, steps: [0, 2, 3, 5, 7, 8, 11, 12] },
  { say: 'melodic minor', names: /^melodic minor$/, steps: [0, 2, 3, 5, 7, 9, 11, 12] },
  { say: 'major pentatonic', names: /^(?:major )?pentatonic$/, steps: [0, 2, 4, 7, 9, 12] },
  { say: 'minor pentatonic', names: /^minor pentatonic$/, steps: [0, 3, 5, 7, 10, 12] },
  { say: 'blues', names: /^blues$/, steps: [0, 3, 5, 6, 7, 10, 12] },
  { say: 'chromatic', names: /^chromatic$/, steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
];
const LETTERS = 'CDEFGAB';
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
export interface Root { letter: number; shift: number }
const pc = (r: Root) => (((NATURAL[r.letter] + r.shift) % 12) + 12) % 12;
export const rootName = (r: Root) => `${LETTERS[r.letter]}${r.shift > 0 ? '♯' : r.shift < 0 ? '♭' : ''}`;
/** "C", "f#", "B flat". Anything that isn't a note is null. */
function readRoot(s: string): Root | null {
  const m = /^([a-g]) ?(#|♯|sharp|b|♭|flat)?$/i.exec(s.trim());
  return m && { letter: LETTERS.indexOf(m[1].toUpperCase()), shift: !m[2] ? 0 : /^(?:#|♯|sharp)$/i.test(m[2]) ? 1 : -1 };
}
/** Letters move by thirds in a chord and by steps in a scale, so F♯ major has an A♯ in it and not a B♭. */
function spell(root: Root, steps: number[], letters: number[]): string[] {
  return steps.map((st, i) => {
    const l = (root.letter + letters[i]) % 7;
    const diff = ((pc(root) + st - NATURAL[l] + 18) % 12) - 6;
    return `${LETTERS[l]}${diff === 0 ? '' : diff === 1 ? '♯' : diff === 2 ? '𝄪' : diff === -1 ? '♭' : diff === -2 ? '𝄫' : ''}`;
  });
}
const DEGREE: Record<number, number> = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6, 14: 1 };
const chordLetters = (id: string, steps: number[]) => steps.map((s) => (id === 'dim7' && s === 9 ? 6 : DEGREE[s]));

export type PianoQuery = { title: string | null; /** Keys to light up, as MIDI numbers, and what each is called. */ notes: number[]; names: string[]; kind: 'free' | 'chord' | 'scale' | 'name' };
export const chordNotes = (root: Root, id: string): { notes: number[]; names: string[] } => {
  const c = CHORDS.find((x) => x.id === id)!;
  return { notes: c.steps.map((s) => 60 + pc(root) + s), names: spell(root, c.steps, chordLetters(id, c.steps)) };
};
export function readPiano(input: string): PianoQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const t = s.toLowerCase();
  if (/^(?:(?:play|open|online|virtual|a|the) )*(?:piano|keyboard piano|piano keyboard|piano keys)$/.test(t)) return { title: null, notes: [], names: [], kind: 'free' };
  let m = /^(?:what|which|name (?:the|this)) ?chord (?:is|has|uses|with)?:? ?(.+)$/i.exec(s);
  if (m) {
    const roots = m[1].split(/[\s,+-]+(?:and )?/).filter(Boolean).map(readRoot);
    if (roots.length >= 2 && roots.length <= 6 && roots.every((r): r is Root => !!r)) {
      let last = 59;
      const notes = roots.map((r) => { let n = 60 + pc(r); while (n <= last) n += 12; last = n; return n; });
      return { title: chordName(notes), notes, names: roots.map(rootName), kind: 'name' };
    }
  }
  const ROOT = '([a-g](?: ?(?:#|♯|sharp|♭|flat)|b(?=\\s|$|m|dim|aug|sus|add|\\d)|))';
  m = new RegExp(`^(?:(?:what(?:'s| is| are the notes in)|play|show(?: me)?|notes in|how to play) )?(?:an? |the )?${ROOT} ?([a-z\\d+°♭/ -]*?) (chord|scale|triad)(?: on (?:the )?piano| notes)?$`, 'i').exec(s);
  if (!m) return null;
  const root = readRoot(m[1]);
  // "A chord" on its own is anybody's guess, but a small "a" is most likely just the word
  if (!root || /^a (?:chord|scale|triad)$/.test(s)) return null;
  const what = m[2].trim();
  if (/scale/i.test(m[3])) {
    const sc = SCALES.find((x) => x.names.test(what.toLowerCase()));
    if (!sc) return null;
    const letters = sc.steps.length === 8 ? [0, 1, 2, 3, 4, 5, 6, 7] : sc.steps.map((x) => DEGREE[x % 12] ?? 1);
    const flat = root.shift < 0 || rootName(root) === 'F';
    const names = sc.say === 'chromatic' ? sc.steps.map((x) => (flat ? FLATS : SHARPS)[(pc(root) + x) % 12]) : spell(root, sc.steps, letters);
    return { title: `${rootName(root)} ${sc.say} scale`, notes: sc.steps.map((x) => 60 + pc(root) + x), names, kind: 'scale' };
  }
  // "M7" and "m7" are different chords, so the letter's case only stops mattering for whole words
  const c = CHORDS.find((x) => x.names.test(what)) ?? (/^M7?$/.test(what) ? undefined : CHORDS.find((x) => x.names.test(what.toLowerCase())));
  return c ? { title: `${rootName(root)} ${c.say}${c.id === '5' ? ' chord' : ''}`, ...chordNotes(root, c.id), kind: 'chord' } : null;
}
export const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
/** How a root on its own is nearly always written. */
const USUAL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const USUAL_MINOR = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
/** What the keys held down make, like "Am7" or "C/E", or null if it isn't a chord with a name. */
export function chordName(notes: number[]): string | null {
  const held = [...new Set(notes)].sort((a, b) => a - b);
  const set = [...new Set(held.map((n) => n % 12))];
  if (set.length < 2) return null;
  const bass = held[0] % 12;
  // From the lowest note first, as that's the simplest name
  for (const root of [bass, ...set.filter((x) => x !== bass)]) {
    const has = new Set(set.map((n) => (n - root + 12) % 12));
    const c = CHORDS.find((x) => { const want = new Set(x.steps.map((y) => y % 12)); return want.size === has.size && [...want].every((y) => has.has(y)); });
    if (!c || (c.id === '5' && root !== bass) || (c.id === '6' && root !== bass)) continue;
    const names = /^(?:min|dim|hdim)/.test(c.id) ? USUAL_MINOR : USUAL;
    return `${names[root]}${c.short}${root === bass ? '' : `/${names[bass]}`}`;
  }
  return null;
}
export const isBlack = (n: number) => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
/** The row of letters on a computer keyboard, set out like piano keys from C. */
export const TYPED: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16 };
