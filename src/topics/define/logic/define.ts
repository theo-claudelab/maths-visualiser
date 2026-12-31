import { RemoteError } from '@/core/live/useRemote';

export function readDefine(input: string): string | null {
  const s = input.trim().toLowerCase().replace(/[?!."“”]+/g, '').replace(/\s+/g, ' ');
  const m = /^(?:define|definition of|meaning of|dictionary|synonyms? (?:of|for)|what(?:'s| is) the (?:definition|meaning) of) (.+)$/.exec(s) ?? /^what does (.+) mean$/.exec(s) ?? /^(.+) (?:definition|meaning|synonyms?)$/.exec(s);
  const word = m?.[1].replace(/^(?:the word|an?) /, '');
  return word && /^\p{L}[\p{L}' -]*$/u.test(word) ? word : null;
}

export interface Entry {
  word: string;
  phonetic: string | null;
  audio: string | null;
  meanings: { part: string; definitions: { text: string; example?: string }[]; synonyms: string[] }[];
}
type Raw = { word: string; phonetic?: string; phonetics?: { text?: string; audio?: string }[]; meanings: { partOfSpeech: string; definitions: { definition: string; example?: string; synonyms?: string[] }[]; synonyms?: string[] }[] };

/** Look a word up in the Free Dictionary (Wiktionary's data, no key). */
export async function fetchWord(word: string, signal: AbortSignal): Promise<Entry> {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { signal });
  if (res.status === 404) throw new RemoteError(`"${word}" isn't in the dictionary.`);
  if (!res.ok) throw new RemoteError(`The dictionary had a problem (${res.status}).`);
  return readEntry((await res.json()) as Raw[]);
}
export function readEntry(raw: Raw[]): Entry {
  const sounds = raw.flatMap((r) => r.phonetics ?? []);
  return {
    word: raw[0].word,
    phonetic: raw.find((r) => r.phonetic)?.phonetic ?? sounds.find((p) => p.text)?.text ?? null,
    audio: sounds.find((p) => p.audio)?.audio || null,
    meanings: raw.flatMap((r) => r.meanings).slice(0, 5).map((m) => ({
      part: m.partOfSpeech,
      definitions: m.definitions.slice(0, 3).map((d) => ({ text: d.definition, example: d.example })),
      synonyms: [...new Set([...(m.synonyms ?? []), ...m.definitions.flatMap((d) => d.synonyms ?? [])])].slice(0, 8),
    })),
  };
}
