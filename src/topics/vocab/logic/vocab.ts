import { LANGS, NOTES, SETS } from './data';
import type { Lang, SetId } from './data';
export type VocabQuery = { kind: 'set'; lang: Lang; set: SetId } | { kind: 'note'; id: string } | { kind: 'number'; lang: Lang; n: number };
export const rowsOf = (set: SetId, lang: Lang): [string, string][] => SETS[set].rows.split('\n').map((r) => { const c = r.split('|'); return [c[0], c[['es', 'fr', 'de', 'it'].indexOf(lang) + 1]]; });

const ES1 = ' uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const ES10 = '- - - treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ');
const ES100 = ' ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ');
const FR1 = ' un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' ');
const FR10 = '- - vingt trente quarante cinquante soixante'.split(' ');
const DE1 = ' eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split(' ');
const DE10 = '- - zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split(' ');
const IT1 = ' uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove'.split(' ');
const IT10 = '- - venti trenta quaranta cinquanta sessanta settanta ottanta novanta'.split(' ');
/** Under 1,000 in words. `last` is whether nothing follows, which changes some endings. */
const small: Record<Lang, (n: number, last: boolean) => string> = {
  es: (n, last) => {
    if (n === 100) return 'cien';
    const [h, t] = [Math.floor(n / 100), n % 100];
    const end = t < 30 ? ES1[t] : ES10[Math.floor(t / 10)] + (t % 10 ? ` y ${ES1[t % 10]}` : '');
    return [ES100[h], last ? end : end.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')].filter(Boolean).join(' ');
  },
  fr: (n, last) => {
    const [h, t] = [Math.floor(n / 100), n % 100];
    const hundred = h ? (h > 1 ? `${FR1[h]} ` : '') + (h > 1 && !t && last ? 'cents' : 'cent') : '';
    let end = '';
    if (t < 20) end = FR1[t];
    else if (t < 70) end = FR10[Math.floor(t / 10)] + (t % 10 === 1 ? ' et un' : t % 10 ? `-${FR1[t % 10]}` : '');
    else if (t < 80) end = t === 71 ? 'soixante et onze' : `soixante-${FR1[t - 60]}`;
    else end = t === 80 ? (last ? 'quatre-vingts' : 'quatre-vingt') : `quatre-vingt-${FR1[t - 80]}`;
    return [hundred, end].filter(Boolean).join(' ');
  },
  de: (n, last) => {
    const [h, t] = [Math.floor(n / 100), n % 100];
    const one = (k: number) => (k === 1 ? 'ein' : DE1[k]);
    const end = t < 20 ? (t === 1 && !last ? 'ein' : DE1[t]) : (t % 10 ? `${one(t % 10)}und` : '') + DE10[Math.floor(t / 10)];
    return (h ? `${one(h)}hundert` : '') + end;
  },
  it: (n, last) => {
    const [h, t] = [Math.floor(n / 100), n % 100];
    const u = t % 10;
    const ten = IT10[Math.floor(t / 10)];
    const end = t < 20 ? IT1[t] : (u === 1 || u === 8 ? ten.slice(0, -1) : ten) + (u === 3 && last ? 'tré' : IT1[u]);
    return (h ? (h > 1 ? IT1[h] : '') + 'cento' : '') + end;
  },
};
export function numberIn(lang: Lang, n: number): string {
  if (n === 0) return { es: 'cero', fr: 'zéro', de: 'null', it: 'zero' }[lang];
  const [k, rest] = [Math.floor(n / 1000), n % 1000];
  const end = rest ? small[lang](rest, true) : '';
  if (!k) return lang === 'it' ? end.replace(/(?<=cento)tre$/, 'tré') : end;
  const thousands = lang === 'de' ? (k === 1 ? 'ein' : small.de(k, false)) + 'tausend' : lang === 'it' ? (k === 1 ? 'mille' : `${small.it(k, false)}mila`) : (k === 1 ? '' : `${small[lang](k, false)} `) + (lang === 'es' ? 'mil' : 'mille');
  return lang === 'de' || lang === 'it' ? (thousands + end).replace(/(?<=mil\w*|cento)tre$/, 'tré') : [thousands, end].filter(Boolean).join(' ');
}

const L = Object.entries(LANGS).map(([id, l]) => [id as Lang, l.name.toLowerCase()] as const);
const ANY = L.map(([, n]) => n).join('|');
const langOf = (s: string) => L.find(([, n]) => n === s)![0];
export function readVocab(input: string): VocabQuery | null {
  const s = input.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ').replace(/^what(?:'s| is| are) (?:the )?/, '');
  const note = Object.keys(NOTES).find((k) => NOTES[k].names.test(s.replace(/^when to use |^difference between /, '')));
  if (note) return { kind: 'note', id: note };
  let m = new RegExp(`^(?:how do you (?:say|write) |say |write )?(\\d[\\d,]*) in (${ANY})$`).exec(s);
  if (m) { const n = Number(m[1].replace(/,/g, '')); return n < 1e6 ? { kind: 'number', lang: langOf(m[2]), n } : null; }
  m = new RegExp(`^(${ANY}) (?:vocab(?:ulary)?(?: (?:for|about|on))? ?)?(.*)$`).exec(s);
  let words = m?.[2];
  let lang = m?.[1];
  if (!m) { const r = new RegExp(`^(.+?)(?: vocab(?:ulary)?| words)? in (${ANY})$`).exec(s); words = r?.[1]; lang = r?.[2]; }
  if (!lang || words === undefined) return null;
  words = words.replace(/ (?:words|vocab(?:ulary)?)$/, (x) => (words === 'question words' ? x : ''));
  if (m && !words && /vocab/.test(s)) return { kind: 'set', lang: langOf(lang), set: 'greetings' };
  const set = (Object.keys(SETS) as SetId[]).find((k) => SETS[k].names.test(words));
  return set ? { kind: 'set', lang: langOf(lang), set } : null;
}
