export type CodeId = 'caesar' | 'morse' | 'binary' | 'nato' | 'braille' | 'atbash' | 'vigenere' | 'pig';
export interface CodeQuery { code: CodeId; text: string; decode: boolean; shift: number; key: string }

export const MORSE: Record<string, string> = Object.fromEntries('A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----.'.split(' ').map((s) => [s[0], s.slice(1)]).concat([['.', '.-.-.-'], [',', '--..--'], ['?', '..--..'], ['!', '-.-.--'], ["'", '.----.'], ['/', '-..-.'], ['-', '-....-']]));
const BACK = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
export const NATO = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ');
const BRAILLE = '⠁⠃⠉⠙⠑⠋⠛⠓⠊⠚⠅⠇⠍⠝⠕⠏⠟⠗⠎⠞⠥⠧⠺⠭⠽⠵';

const turn = (c: string, by: number) => { const a = c >= 'a' ? 97 : 65; return String.fromCharCode(((((c.charCodeAt(0) - a + by) % 26) + 26) % 26) + a); };
export const caesar = (t: string, shift: number) => t.replace(/[a-z]/gi, (c) => turn(c, shift));
const vigenere = (t: string, key: string, dir: number) => { const k = key.toLowerCase().replace(/[^a-z]/g, ''); let i = 0; return k ? t.replace(/[a-z]/gi, (c) => turn(c, dir * (k.charCodeAt(i++ % k.length) - 97))) : t; };
const pig = (w: string) => { const m = /^((?:[^aeiouy]*qu|[^aeiou][^aeiouy]*)?)(.*)$/i.exec(w)!; const cap = /^[A-Z]/.test(w); const out = m[1] ? m[2] + m[1].toLowerCase() + 'ay' : w + 'way'; return cap ? out[0].toUpperCase() + out.slice(1) : out; };

/** The text put into code, or taken out of it. Null when it can't be taken out. */
export function convert(q: CodeQuery): string | null {
  const { code, text, decode } = q;
  if (code === 'caesar') return caesar(text, decode ? -q.shift : q.shift);
  if (code === 'atbash') return text.replace(/[a-z]/gi, (c) => { const a = c >= 'a' ? 97 : 65; return String.fromCharCode(a + 25 - (c.charCodeAt(0) - a)); });
  if (code === 'vigenere') return vigenere(text, q.key, decode ? -1 : 1);
  if (code === 'pig') return text.replace(/[a-z]+/gi, pig);
  if (code === 'morse') {
    if (!decode) return text.toUpperCase().split(/\s+/).map((w) => [...w].map((c) => MORSE[c] ?? '').filter(Boolean).join(' ')).filter(Boolean).join(' / ');
    return text.replace(/[•·]/g, '.').replace(/[–—−_]/g, '-').trim().split(/\s*[/|]\s*|\s{3,}/).map((w) => w.split(/\s+/).map((x) => BACK[x] ?? '?').join('')).join(' ');
  }
  if (code === 'binary') {
    if (!decode) return [...new TextEncoder().encode(text)].map((b) => b.toString(2).padStart(8, '0')).join(' ');
    const bits = text.replace(/\s/g, '');
    if (bits.length % 8 || /[^01]/.test(bits) || !bits) return null;
    return new TextDecoder().decode(Uint8Array.from(bits.match(/.{8}/g)!, (b) => parseInt(b, 2)));
  }
  if (code === 'nato') return decode ? text.split(/\s+/).map((w) => { const i = NATO.findIndex((n) => n.toLowerCase().replace('-', '') === w.toLowerCase().replace('-', '').replace('alpha', 'alfa').replace(/^juliet$/, 'juliett')); return i < 0 ? '?' : String.fromCharCode(65 + i); }).join('') : [...text.toUpperCase()].map((c) => (/[A-Z]/.test(c) ? NATO[c.charCodeAt(0) - 65] : c === ' ' ? '·' : c)).join(' ');
  return decode ? [...text].map((c) => { const i = [...BRAILLE].indexOf(c); return i < 0 ? c : String.fromCharCode(97 + i); }).join('') : [...text.toLowerCase()].map((c) => (/[a-z]/.test(c) ? [...BRAILLE][c.charCodeAt(0) - 97] : c === ' ' ? ' ' : '')).join('');
}

export const CODES: Record<CodeId, { name: string; about: string; say: string }> = {
  caesar: { name: 'Caesar cipher', say: 'caesar cipher', about: 'Every letter moves the same number of places along the alphabet. Julius Caesar used 3. There are only 25 to try, so it is easy to break.' },
  morse: { name: 'Morse code', say: 'morse code', about: 'Dots and dashes, from the 1840s. A dash is as long as three dots. Common letters are shortest: E is a single dot.' },
  binary: { name: 'Binary', say: 'binary text', about: 'Each letter has a number (A is 65), and each number is eight 0s and 1s. That makes one byte a letter.' },
  nato: { name: 'NATO alphabet', say: 'phonetic alphabet', about: 'Words that can’t be mistaken for each other on a bad line. "Alfa" and "Juliett" are really spelled that way, so that everybody says them right.' },
  braille: { name: 'Braille', say: 'braille', about: 'Patterns of up to six raised dots, read with a fingertip. Louis Braille finished it at 15.' },
  atbash: { name: 'Atbash', say: 'atbash', about: 'The alphabet backward: A is Z, B is Y. It was first used for Hebrew, over 2,000 years ago. Do it twice and you are back where you started.' },
  vigenere: { name: 'Vigenère cipher', say: 'vigenere cipher', about: 'A Caesar cipher with a different shift for each letter, set by a keyword. It was called "the unbreakable cipher" for 300 years. It isn’t.' },
  pig: { name: 'Pig Latin', say: 'pig latin', about: 'Move the sounds before the first vowel to the end, and add "ay". Ideal for secrets in front of little brothers.' },
};
const START: [RegExp, CodeId][] = [[/^(?:caesar|cesar)(?: cipher| code| shift)?$|^rot ?(\d+)$/, 'caesar'], [/^morse(?: code)?$/, 'morse'], [/^(?:binary text|text (?:to|in) binary|ascii(?: code| binary)?)$/, 'binary'], [/^(?:nato|phonetic|nato phonetic)(?: alphabet)?$|^(?:spelling alphabet)$/, 'nato'], [/^braille$/, 'braille'], [/^atbash(?: cipher)?$/, 'atbash'], [/^vigen[eè]re(?: cipher)?$/, 'vigenere'], [/^pig ?latin$/, 'pig']];
const codeOf = (s: string): { code: CodeId; shift?: number } | null => { for (const [re, code] of START) { const m = re.exec(s); if (m) return { code, shift: m[1] ? Number(m[1]) % 26 : undefined }; } return null; };
const make = (c: { code: CodeId; shift?: number }, text: string, decode: boolean, shift?: number, key?: string): CodeQuery => ({ code: c.code, text, decode, shift: shift ?? c.shift ?? 3, key: key ?? 'lemon' });

export function readCode(input: string): CodeQuery | null {
  const raw = input.trim();
  if (/^[.•·\-–—−_/|\s]{3,}$/.test(raw) && /[.•·]/.test(raw) && /[-–—−_\s]/.test(raw) && raw.replace(/[•·]/g, '.').replace(/[–—−_]/g, '-').split(/[\s/|]+/).every((x) => !x || BACK[x])) return make({ code: 'morse' }, raw, true);
  if (/^(?:[01]{8})(?:\s+[01]{8})+$/.test(raw)) return make({ code: 'binary' }, raw, true);
  if (/^[\u2800-\u28ff\s]+$/.test(raw) && raw) return make({ code: 'braille' }, raw, true);
  const s = raw.replace(/\s+/g, ' ');
  // "hello in morse code", "translate hello to pig latin", "spell Theo in the phonetic alphabet"
  const into = /^(?:(?:how do you |how to )?(?:say|write|spell|translate|convert|encode|put) )?(.+?) (?:in|into|to) (?:the )?([a-z\u00e8 ]+?(?: ?\d+)?)\??$/i.exec(s);
  if (into) {
    const c = codeOf(into[2].toLowerCase()) ?? (/^(?:binary|ascii)$/i.test(into[2]) && /[a-z]/i.test(into[1]) && !/^(?:decimal|binary|hex|denary|hexadecimal|octal|text|numbers?|0?[xb][\da-f]+|.*\b(?:number|convert)\b.*|[\da-f]*\d[\da-f]*)$/i.test(into[1]) ? { code: 'binary' as const } : null);
    if (c) return make(c, into[1].replace(/^["“](.*)["”]$/, '$1'), false);
  }
  // "caesar cipher 5 hello", "decode morse ... --- ...", "vigenere key lemon attack"
  const undo = /^(?:decode|decrypt|read|crack|undo) /i.test(s);
  const t = s.replace(/^(?:decode|decrypt|read|crack|undo|encode|encrypt) (?:an? |the |this )?/i, '');
  for (const n of [3, 2, 1]) {
    const ws = t.split(' ');
    if (ws.length < n) continue;
    const c = codeOf(ws.slice(0, n).join(' ').toLowerCase().replace(/:$/, ''));
    if (!c) continue;
    let rest = ws.slice(n).join(' ').replace(/^(?:converter|translator|decoder|encoder|for|of|:)\s*/i, '').trim();
    let shift: number | undefined;
    let key: string | undefined;
    if (c.code === 'caesar') { const m = /^(?:(?:with )?(?:an? )?(?:shift|key)(?: of)? )?(-?\d{1,2})\b[:,]? ?/i.exec(rest); if (m) { shift = ((Number(m[1]) % 26) + 26) % 26; rest = rest.slice(m[0].length); } }
    if (c.code === 'vigenere') { const m = /^(?:with )?(?:the )?key(?:word)? ([a-z]+)[:,]? ?/i.exec(rest); if (m) { key = m[1]; rest = rest.slice(m[0].length); } }
    return make(c, rest, undo, shift, key);
  }
  return null;
}
/** Writing it back into the box. */
export const codeQuestion = (q: CodeQuery) => `${q.decode ? 'decode ' : ''}${CODES[q.code].say}${q.code === 'caesar' ? ` ${q.shift}` : q.code === 'vigenere' ? ` key ${q.key || 'a'}` : ''} ${q.text}`.trim();
