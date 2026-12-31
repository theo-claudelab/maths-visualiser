export interface WordsQuery {
  text: string;
  /** Asked about letters rather than words. */
  letters: boolean;
}
export function readWords(input: string): WordsQuery | null {
  const s = input.trimStart();
  const m =
    /^(word|character|letter)s?[ -]?count(?:er)?(?:(?: of| for| in)?(?::\s*| +)([\s\S]*))?$/i.exec(s) ??
    /^count (?:the |my )?(word|character|letter)s?(?:(?: of| for| in)?(?::\s*| +)([\s\S]*))?$/i.exec(s) ??
    /^how many (word|character|letter)s(?: are)?(?: there)?(?: in)?(?:(?: the)? words?(?= ))?(?::\s*| +)([\s\S]*)$/i.exec(s);
  if (!m) return null;
  const text = (m[2] ?? '').trim();
  // "How many words in…" still being typed
  if (/^how/i.test(s) && /^(?:i|in|a|ar|are|t|th|the|ther|there)?$/i.test(text)) return { text: '', letters: !/^w/i.test(m[1]) };
  return { text: text.replace(/^(["'“])([\s\S]*)["'”]$/, '$2'), letters: !/^w/i.test(m[1]) };
}

export interface Counts {
  words: number;
  characters: number;
  /** Without spaces. */
  solid: number;
  letters: number;
  sentences: number;
  paragraphs: number;
  /** Minutes. */
  reading: number;
  speaking: number;
  common: [word: string, times: number][];
}
const DULL = new Set('the a an and or but of to in on at is it its was were are be been for with as by that this i you he she we they his her their my your our not from had has have'.split(' '));

export function count(text: string): Counts {
  // A word is a run with a letter or digit in it, so "well-known" and "don't" are one each, like in Word
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const tally = new Map<string, number>();
  for (const w of words) {
    const k = w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (k && !DULL.has(k)) tally.set(k, (tally.get(k) ?? 0) + 1);
  }
  const characters = [...text];
  return {
    words: words.length,
    characters: characters.length,
    solid: characters.filter((c) => /\S/.test(c)).length,
    letters: (text.match(/\p{L}/gu) ?? []).length,
    sentences: words.length ? Math.max(1, (text.match(/[.!?…]+(?=["'”’)]*(?:\s|$))/g) ?? []).length + (/[.!?…]["'”’)]*\s*$/.test(text) ? 0 : /[.!?…]["'”’)]*\s/.test(text) ? 1 : 0)) : 0,
    paragraphs: text.split(/\n+/).filter((p) => p.trim()).length,
    reading: words.length / 238,
    speaking: words.length / 130,
    common: [...tally].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8),
  };
}
export const duration = (minutes: number) => {
  const s = Math.round(minutes * 60);
  return s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min${s % 60 && s < 600 ? ` ${s % 60} sec` : ''}`;
};
