import { RemoteError, getJson } from '@/core/live/useRemote';

export interface Translation { text: string; from: string | null; to: string }

/** Code → name, then other names. */
const NAMES: Record<string, string> = {
  en: 'English', fr: 'French', es: 'Spanish', de: 'German', it: 'Italian', pt: 'Portuguese', nl: 'Dutch', pl: 'Polish', ro: 'Romanian', el: 'Greek', tr: 'Turkish', ru: 'Russian', uk: 'Ukrainian', ar: 'Arabic', he: 'Hebrew', fa: 'Persian', ur: 'Urdu', hi: 'Hindi', bn: 'Bengali', pa: 'Punjabi', ta: 'Tamil', 'zh-CN': 'Chinese', ja: 'Japanese', ko: 'Korean', vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', ms: 'Malay', sw: 'Swahili', sv: 'Swedish', no: 'Norwegian', da: 'Danish', fi: 'Finnish', cs: 'Czech', hu: 'Hungarian', bg: 'Bulgarian', hr: 'Croatian', sk: 'Slovak', cy: 'Welsh', ga: 'Irish', la: 'Latin',
};
export const LANGUAGES = Object.entries(NAMES).sort((a, b) => a[1].localeCompare(b[1]));
export const languageName = (code: string) => NAMES[code] ?? code;
const BY_NAME = new Map(LANGUAGES.map(([c, n]) => [n.toLowerCase(), c]));
BY_NAME.set('mandarin', 'zh-CN').set('farsi', 'fa').set('tagalog', 'tl');
const L = [...BY_NAME.keys()].join('|');

export function readTranslate(input: string): Translation | null {
  const s = input.trim().replace(/\s+/g, ' ');
  if (/^(?:translat(?:e|or|ion)|google translate)$/i.test(s)) return { text: '', from: null, to: 'fr' };
  const code = (w: string | undefined) => (w ? BY_NAME.get(w.toLowerCase())! : null);
  let m = new RegExp(`^translate(?::| )? ?(.*?) ?(?:from (${L}) )?(?:in)?to (${L})$`, 'i').exec(s);
  if (m) return { text: unquote(m[1]), from: code(m[2]), to: code(m[3])! };
  m = new RegExp(`^(${L}) to (${L})(?:: ?| |$)(.*)$`, 'i').exec(s);
  if (m) return { text: unquote(m[3]), from: code(m[1]), to: code(m[2])! };
  m = new RegExp(`^(?:how (?:do|would) (?:you|i) say |what is |what's |say )?(.+?) in (${L})\\??$`, 'i').exec(s);
  if (m && !/\d/.test(m[1])) return { text: unquote(m[1]), from: null, to: code(m[2])! };
  // Still saying which language
  m = /^translate (.+)$/i.exec(s);
  return m ? { text: unquote(m[1].replace(/ (?:in)?to(?: \p{L}*)?$/iu, '')), from: null, to: 'fr' } : null;
}
const unquote = (s: string) => s.trim().replace(/^["“'‘](.*)["”'’]$/, '$1');
/** The question that reads back as this. */
export const translateQuestion = (t: Translation) => (t.from || !t.text ? `${languageName(t.from ?? 'en')} to ${languageName(t.to)}: ${t.text}` : `translate ${t.text} to ${languageName(t.to)}`);

export const MAX_LENGTH = 450;
/** MyMemory: free, no key, a few thousand characters a day for each visitor. */
export async function translate(t: Translation, signal: AbortSignal): Promise<{ text: string; from: string | null }> {
  type Reply = { responseData?: { translatedText?: string; detectedLanguage?: string }; responseStatus: number | string; responseDetails?: string };
  const r = await getJson<Reply>(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(t.text)}&langpair=${t.from ?? 'Autodetect'}|${t.to}`, signal);
  const text = r.responseData?.translatedText;
  if (Number(r.responseStatus) === 429 || /MYMEMORY WARNING/i.test(text ?? '')) throw new RemoteError("That's all the free translations for today. Try again tomorrow.");
  if (/DISTINCT LANGUAGES/i.test(`${text} ${r.responseDetails}`)) return { text: t.text, from: t.to };
  if (Number(r.responseStatus) !== 200 || !text) throw new RemoteError("That couldn't be translated.");
  return { text: decode(text), from: r.responseData?.detectedLanguage ?? t.from };
}
/** Replies come with a few HTML codes in them, like &#39; */
const decode = (s: string) => s.replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
