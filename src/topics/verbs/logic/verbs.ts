import type { CheckResult, Step } from '@/core/steps/types';
import type { Worked } from '@/core/worked';
import { nearly, pickFrom, right, unclear, words, wrong } from '@/core/worked';
import { PEOPLE, TENSES, VERBS } from './data';
import type { Lang, Tense, Verb } from './data';

export interface VerbProblem extends Worked {
  lang: Lang;
  verb: Verb;
  tense: Tense;
  /** Just one of the six, or null for all of them. */
  person: number | null;
  forms: string[];
  /** The last few letters of each that were added, to color in; '' when it has to be learned. */
  endings: string[];
}
export class VerbError extends Error {}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').toLowerCase();
export const tenseName = (lang: Lang, t: Tense) => TENSES[lang][t]![0];
export const NAMES: Record<Lang, string> = { spanish: 'Spanish', french: 'French', german: 'German' };
const vowel = (s: string) => /^[aeiouh]/.test(plain(s));

/** Spanish spelling keeps the sound the same: buscar → busqué, pagar → pagué, empezar → empecé. */
const beforeE = (stem: string) => (stem.endsWith('c') ? `${stem.slice(0, -1)}qu` : stem.endsWith('g') ? `${stem}u` : stem.endsWith('z') ? `${stem.slice(0, -1)}c` : stem);
const swapLast = (stem: string, rule: string) => { const [a, b] = rule.split('>'); const i = stem.lastIndexOf(a); return stem.slice(0, i) + b + stem.slice(i + a.length); };

interface Made {
  forms: string[];
  endings: string[];
  steps: Step[];
}
const six = (s: string) => s.split(' ').map((e) => (e === '_' ? '' : e));
const list = (xs: string[]) => xs.map((x) => (x ? `**-${x}**` : '(nothing)')).join(', ');

const ES: Partial<Record<Tense, Record<string, string[]>>> = {
  present: { ar: six('o as a amos áis an'), er: six('o es e emos éis en'), ir: six('o es e imos ís en') },
  past: { ar: six('é aste ó amos asteis aron'), er: six('í iste ió imos isteis ieron'), ir: six('í iste ió imos isteis ieron') },
  imperfect: { ar: six('aba abas aba ábamos abais aban'), er: six('ía ías ía íamos íais ían'), ir: six('ía ías ía íamos íais ían') },
};
const learned = (lang: Lang, v: Verb, forms: string[], tense: Tense): Made => ({
  forms,
  endings: forms.map(() => ''),
  steps: [{ title: `**${v.verb}** is irregular here`, latex: words(v.verb), explanation: `It doesn't follow the ${tenseName(lang, tense)} pattern, so this set has to be learned by heart. It's one of the most common verbs, so it's worth it.`, hint: 'Does this verb follow the usual pattern?', tone: 'key' }],
});
const takeOff = (whole: string, ending: string, stem: string): Step => ({ title: `Take off the -${ending}`, latex: `${words(whole)} \\rightarrow ${words(`${stem}-`)}`, explanation: `What's left, **${stem}-**, is the stem.`, hint: 'What are the last two letters?' });

function spanish(v: Verb, tense: Tense): Made {
  const irregular = v.forms?.[tense];
  if (irregular) return learned('spanish', v, irregular, tense);
  const type = plain(v.verb).slice(-2);
  if (tense === 'future' || tense === 'conditional') {
    const base = v.stem ?? v.verb;
    const e = tense === 'future' ? six('é ás á emos éis án') : six('ía ías ía íamos íais ían');
    return {
      forms: e.map((x) => base + x), endings: e,
      steps: [
        v.stem ? { title: `Use the special stem **${v.stem}-**`, latex: `${words(v.verb)} \\rightarrow ${words(`${v.stem}-`)}`, explanation: 'A few common verbs shorten or change here. The endings are still the normal ones.', hint: 'Is this one of the verbs with its own future stem?' } : { title: 'Keep the whole verb', latex: words(`${v.verb}-`), explanation: `The ${tense} is built on the full infinitive. Nothing comes off.`, hint: 'Do you take anything off this time?' },
        { title: 'Choose the endings', explanation: `They're the same for -ar, -er and -ir verbs: ${list(e)}.`, hint: 'All three kinds of verb share these endings.' },
      ],
    };
  }
  if (tense === 'perfect' || tense === 'progressive') {
    const perfect = tense === 'perfect';
    const helper = perfect ? six('he has ha hemos habéis han') : find('spanish', 'estar').forms!.present!;
    const root = v.verb.slice(0, -2);
    const word = perfect ? (v.part ?? root + (type === 'ar' ? 'ado' : 'ido')) : (v.ing ?? (v.slip ? swapLast(root, v.slip) : root) + (type === 'ar' ? 'ando' : 'iendo'));
    const odd = perfect ? !!v.part : !!v.ing || !!v.slip;
    return {
      forms: helper.map((h) => `${h} ${word}`), endings: helper.map(() => word),
      steps: [
        { title: `Use the present of **${perfect ? 'haber' : 'estar'}**`, latex: words(helper.join(', ')), explanation: perfect ? 'It means "have" here, as in "I have eaten". (It is not the same as tener.)' : 'Always **estar**, never ser: it is happening right now.', hint: perfect ? 'Which verb means "have" when it is only a helper?' : 'Ser or estar?', tone: 'key' },
        { title: perfect ? 'Make the past participle' : 'Make the -ing form', latex: `${words(v.verb)} \\rightarrow ${words(word)}`, explanation: odd ? (!perfect && v.slip && !v.ing ? `The vowel changes, ${v.slip.replace('>', ' → ')}, just as it does in the preterite.` : 'This one is irregular, so it has to be learned.') : perfect ? '-ar verbs end in **-ado**, and -er and -ir verbs in **-ido**. It never changes to agree.' : '-ar verbs end in **-ando**, and -er and -ir verbs in **-iendo**.', hint: perfect ? 'The -ed form: -ado or -ido.' : 'The -ing form: -ando or -iendo.' },
      ],
    };
  }
  const stem = v.verb.slice(0, -2);
  if (tense === 'subjunctive') {
    const yo = spanish(v, 'present').forms[0];
    const base = yo.slice(0, -1);
    // Stem-changers go back to the plain vowel for nosotros and vosotros, except -ir ones, which slip
    const us = v.change ? (v.slip ? swapLast(stem, v.slip) : stem) : base;
    const ar = type === 'ar';
    const e = ar ? six('e es e emos éis en') : six('a as a amos áis an');
    const fix = (s: string) => (ar ? beforeE(s) : s);
    const steps: Step[] = [
      { title: 'Start from the present **yo** form', latex: `${words(yo)} \\rightarrow ${words(`${base}-`)}`, explanation: 'Take off the **-o**. Starting here brings any irregular yo form along with it.', hint: 'Which form do you always start from?', tone: 'key' },
      { title: 'Use the opposite endings', explanation: `-ar verbs borrow the **e** endings, and -er and -ir verbs the **a** endings: ${list(e)}.`, hint: '-ar verbs swap to e, and the others swap to a.' },
    ];
    if (us !== base) steps.push({ title: 'Watch **nosotros** and **vosotros**', latex: `${words(`${base}-`)} \\rightarrow ${words(`${fix(us)}-`)}`, explanation: v.slip ? `-ir verbs that change also change here, but only ${v.slip.replace('>', ' → ')}.` : 'The vowel goes back to normal, as in the present.', hint: 'Do these two change like the others?' });
    if (fix(base) !== base) steps.push({ title: 'Fix the spelling', latex: `${words(`${base}e`)} \\rightarrow ${words(`${fix(base)}e`)}`, explanation: 'Before an **e**, the spelling changes so it still sounds the same: c → qu, g → gu, z → c.', hint: 'Would it still sound the same before an e?' });
    return { forms: e.map((x, i) => fix(i === 3 || i === 4 ? us : base) + x), endings: e, steps };
  }
  const e = ES[tense]![type];
  const steps: Step[] = [takeOff(v.verb, type, stem), { title: `Choose the ${tenseName('spanish', tense)} endings for -${type} verbs`, explanation: `${list(e)}.`, hint: `Which endings go with -${type}?` }];
  const forms = e.map((x, i) => {
    let s = stem;
    if (tense === 'present' && v.change && i !== 3 && i !== 4) s = swapLast(stem, v.change);
    if (tense === 'past' && v.slip && (i === 2 || i === 5)) s = swapLast(stem, v.slip);
    if (tense === 'past' && type === 'ar' && i === 0) s = beforeE(s);
    return s + x;
  });
  if (tense === 'present' && v.change) steps.push({ title: `Change the vowel: ${v.change.replace('>', ' → ')}`, latex: `${words(`${stem}-`)} \\rightarrow ${words(`${swapLast(stem, v.change)}-`)}`, explanation: "It changes in every form except **nosotros** and **vosotros**. It's called a boot verb, because the ones that change make a boot shape in the table.", hint: 'This is a stem-changing verb.', tone: 'key' });
  if (tense === 'past' && v.slip) steps.push({ title: `Change the vowel: ${v.slip.replace('>', ' → ')}`, latex: `${words(`${stem}-`)} \\rightarrow ${words(`${swapLast(stem, v.slip)}-`)}`, explanation: 'Only in the **él/ella/usted** and **ellos/ellas/ustedes** forms.', hint: 'Which forms of an -ir stem-changer change in the preterite?', tone: 'key' });
  if (tense === 'past' && type === 'ar' && beforeE(stem) !== stem) steps.push({ title: 'Fix the spelling for **yo**', latex: `${words(`${stem}é`)} \\rightarrow ${words(forms[0])}`, explanation: 'Before an **e**, the spelling changes so it still sounds the same: c → qu, g → gu, z → c.', hint: 'How would the yo form sound if you left the spelling alone?', tone: 'key' });
  return { forms, endings: e, steps };
}

const FR: Record<string, string[]> = { er: six('e es e ons ez ent'), ir: six('is is it issons issez issent'), re: six('s s _ ons ez ent') };
/** "mang" + "ons" needs an e to stay soft, and "commenc" a cedilla. */
const soft = (stem: string, end: string) => (/^[aoâ]/.test(end) ? (stem.endsWith('g') ? `${stem}e` : stem.endsWith('c') ? `${stem.slice(0, -1)}ç` : stem) : stem) + end;
const participle = (v: Verb) => v.part ?? (v.verb.endsWith('er') ? `${v.verb.slice(0, -2)}é` : v.verb.endsWith('ir') ? v.verb.slice(0, -1) : `${v.verb.slice(0, -2)}u`);
const find = (lang: Lang, verb: string) => VERBS[lang].find((v) => v.verb === verb)!;

function french(v: Verb, tense: Tense): Made {
  const irregular = v.forms?.[tense];
  if (irregular) return learned('french', v, irregular, tense);
  const type = v.verb.slice(-2);
  const stem = v.verb.slice(0, -2);
  if (tense === 'present') {
    const e = FR[type];
    const steps: Step[] = [takeOff(v.verb, type, stem), { title: `Choose the endings for -${type} verbs`, explanation: `${list(e)}.${type === 'er' ? ' Most of these sound the same: the -e, -es and -ent are silent.' : ''}`, hint: `Which endings go with -${type}?` }];
    const forms = e.map((x) => soft(stem, x));
    if (forms[3] !== stem + e[3]) steps.push({ title: 'Keep the **nous** form soft', latex: `${words(`${stem}ons`)} \\rightarrow ${words(forms[3])}`, explanation: stem.endsWith('g') ? 'Before an **o**, add an **e** so the g still sounds like a j.' : 'Before an **o**, the c gets a cedilla so it still sounds like an s.', hint: 'How would it sound without a change?', tone: 'key' });
    return { forms, endings: e, steps };
  }
  if (tense === 'imperfect') {
    const nous = french(v, 'present').forms[3];
    const base = nous.slice(0, -3);
    const e = six('ais ais ait ions iez aient');
    // The softening letter goes again before an i
    const forms = e.map((x) => (x.startsWith('i') ? base.replace(/ge$/, 'g').replace(/ç$/, 'c') : base) + x);
    return { forms, endings: e, steps: [{ title: 'Start from the present **nous** form', latex: `${words(nous)} \\rightarrow ${words(`${base}-`)}`, explanation: 'Take off the **-ons**. This works for every verb except être.', hint: 'Which present-tense form do you build this on?', tone: 'key' }, { title: 'Choose the endings', explanation: `They're the same for every verb: ${list(e)}.`, hint: 'All verbs share these endings.' }] };
  }
  if (tense === 'subjunctive') {
    const present = french(v, 'present').forms;
    const base = present[5].slice(0, -3);
    const e = six('e es e ions iez ent');
    const usual = french(v, 'imperfect').forms;
    const forms = e.map((x, i) => (i === 3 || i === 4 ? usual[i] : base + x));
    return { forms, endings: e, steps: [
      { title: 'Start from the present **ils** form', latex: `${words(present[5])} \\rightarrow ${words(`${base}-`)}`, explanation: 'Take off the **-ent**.', hint: 'Which present-tense form does it come from?', tone: 'key' },
      { title: 'Add the endings', explanation: `They're the same for nearly every verb: ${list(e)}.`, hint: 'Mostly like -er verbs in the present, but look at nous and vous.' },
      { title: 'Check **nous** and **vous**', latex: words(`${forms[3]}, ${forms[4]}`), explanation: 'These two are the same as the imparfait.', hint: 'Which other tense has -ions and -iez?' },
    ] };
  }
  if (tense === 'future' || tense === 'conditional') {
    const base = v.stem ?? v.verb.replace(/e$/, '');
    const e = tense === 'future' ? six('ai as a ons ez ont') : six('ais ais ait ions iez aient');
    return { forms: e.map((x) => base + x), endings: e, steps: [v.stem ? { title: `Use the special stem **${v.stem}-**`, latex: `${words(v.verb)} \\rightarrow ${words(`${v.stem}-`)}`, explanation: 'Some common verbs have their own future stem. The endings are still the normal ones.', hint: 'Is this one of the verbs with its own future stem?' } : { title: type === 're' ? 'Take off just the last **e**' : 'Keep the whole verb', latex: words(`${base}-`), explanation: 'The future is built on the infinitive, and its stem always ends in **r**.', hint: 'The stem always ends in r.' }, { title: 'Choose the endings', explanation: `${list(e)}. They look a lot like the present of **avoir**.`, hint: 'Think of avoir.' }] };
  }
  const helper = find('french', v.be ? 'être' : 'avoir');
  const p = participle(v);
  // With être the ending agrees with who did it
  const agree = v.be ? ['(e)', '(e)', '(e)', '(e)s', '(e)(s)', '(e)s'] : ['', '', '', '', '', ''];
  return {
    forms: helper.forms!.present!.map((h, i) => `${h} ${p}${agree[i]}`), endings: agree.map((a) => p + a),
    steps: [
      { title: `Choose the helper: **${helper.verb}**`, latex: words(helper.forms!.present!.join(', ')), explanation: v.be ? 'A short list of verbs, mostly about coming, going and staying, use **être**.' : 'Most verbs use the present of **avoir**.', hint: 'Avoir or être?', tone: 'key' },
      { title: 'Make the past participle', latex: `${words(v.verb)} \\rightarrow ${words(p)}`, explanation: v.part ? 'This one is irregular, so it has to be learned.' : `For regular verbs, -${type} becomes **-${{ er: 'é', ir: 'i', re: 'u' }[type]}**.`, hint: 'What does the ending change to?' },
      ...(v.be ? [{ title: 'Make it agree', explanation: 'With être, add **-e** for a female and **-s** for more than one: elle est ' + `${p}e, ils sont ${p}s, elles sont ${p}es.`, hint: 'Who did it?' }] : []),
    ],
  };
}

function german(v: Verb, tense: Tense): Made {
  const irregular = v.forms?.[tense];
  if (irregular) return learned('german', v, irregular, tense);
  if (tense === 'present') {
    const stem = v.verb.replace(/e?n$/, '');
    const extra = /[td]$/.test(stem) && !v.du;
    const hiss = (s: string) => /(?:s|ß|z|x)$/.test(s);
    const e = extra ? six('e est et en et en') : six('e st t en t en');
    const ends = e.map((x, i) => (i === 1 && hiss(v.du ?? stem) ? 't' : x));
    const forms = ends.map((x, i) => (v.du && (i === 1 || i === 2) ? v.du : stem) + x);
    const steps: Step[] = [takeOff(v.verb, 'en', stem), { title: 'Choose the endings', explanation: `${list(ends)}.${extra ? ' The stem ends in t or d, so an extra **e** makes it easier to say.' : hiss(v.du ?? stem) ? ' The stem already ends in an s sound, so **du** only adds a t.' : ''}`, hint: 'ich, du, er/sie/es, wir, ihr, sie: what does each one add?' }];
    if (v.du) steps.push({ title: 'Change the vowel for **du** and **er/sie/es**', latex: `${words(`${stem}-`)} \\rightarrow ${words(`${v.du}-`)}`, explanation: 'This is a stem-changing verb. All the other forms keep the normal stem.', hint: 'Which two forms change?', tone: 'key' });
    return { forms, endings: ends, steps };
  }
  if (tense === 'simple') {
    const root = v.verb.replace(/e?n$/, '');
    const past = v.simple ?? `${root}${/[td]$/.test(root) ? 'ete' : 'te'}`;
    const weak = /[td]e$/.test(past);
    const e = weak ? ['', 'st', '', 'n', 't', 'n'] : ['', /[tdsß]$/.test(past) ? 'est' : 'st', '', 'en', /[td]$/.test(past) ? 'et' : 't', 'en'];
    return { forms: e.map((x) => past + x), endings: e, steps: [
      { title: v.simple ? `Learn the past stem: **${past}**` : 'Add **-te** to the stem', latex: `${words(v.verb)} \\rightarrow ${words(past)}`, explanation: v.simple ? (weak ? 'It has the -te of a regular verb, but the stem changes too.' : 'Strong verbs change their vowel, so this has to be learned.') : `Take off -en, then add **${/[td]$/.test(root) ? '-ete' : '-te'}**.`, hint: 'Is it a regular verb, or a strong one that changes its vowel?', tone: 'key' },
      { title: 'Choose the endings', explanation: `${list(e)}. **ich** and **er/sie/es** are always the same.`, hint: 'Which two forms get no ending?' },
    ] };
  }
  if (tense === 'conditional') {
    const w = six('würde würdest würde würden würdet würden');
    return { forms: w.map((x) => `${x} … ${v.verb}`), endings: w.map(() => v.verb), steps: [{ title: 'Use **würde**', latex: words(w.join(', ')), explanation: 'It does the job of "would".', hint: 'Which helper means "would"?', tone: 'key' }, { title: 'Put the whole verb at the end', explanation: `**${v.verb}** doesn't change, and goes at the end of the sentence.${{ sein: ' In practice people usually say **wäre** instead.', haben: ' In practice people usually say **hätte** instead.', 'können': ' In practice people usually say **könnte** instead.', 'müssen': ' In practice people usually say **müsste** instead.', 'dürfen': ' In practice people usually say **dürfte** instead.', 'mögen': ' In practice people usually say **möchte** instead.' }[v.verb] ?? ''}`, hint: 'Where does the second verb go in German?' }] };
  }
  if (tense === 'future') {
    const w = find('german', 'werden').forms!.present!;
    return { forms: w.map((x) => `${x} … ${v.verb}`), endings: w.map(() => v.verb), steps: [{ title: 'Use the present of **werden**', latex: words(w.join(', ')), explanation: 'It does the job of "will".', hint: 'Which helper means "will"?', tone: 'key' }, { title: 'Put the infinitive at the end', latex: words(`ich werde … ${v.verb}`), explanation: `**${v.verb}** doesn't change, and goes at the very end of the sentence.`, hint: 'Where does the main verb go?' }] };
  }
  const helper = find('german', v.be ? 'sein' : 'haben');
  const stem = v.verb.replace(/e?n$/, '');
  const p = v.part ?? `ge${stem}${/[td]$/.test(stem) ? 'et' : 't'}`;
  return {
    forms: helper.forms!.present!.map((h) => `${h} … ${p}`), endings: helper.forms!.present!.map(() => p),
    steps: [
      { title: `Choose the helper: **${helper.verb}**`, latex: words(helper.forms!.present!.join(', ')), explanation: v.be ? 'Verbs about moving from place to place, or changing, use **sein** (and so do bleiben and sein itself).' : 'Most verbs use the present of **haben**.', hint: 'Haben or sein?', tone: 'key' },
      { title: 'Make the past participle', latex: `${words(v.verb)} \\rightarrow ${words(p)}`, explanation: `${v.part ? 'This one has to be learned.' : 'Put **ge-** on the front and **-t** on the end of the stem.'} It goes at the end of the sentence.`, hint: 'What goes on the front?' },
    ],
  };
}
const MAKE = { spanish, french, german };

/** With who's doing it in front: "yo hablo", "j'aime". */
export const withPerson = (lang: Lang, i: number, form: string) => (lang === 'french' && i === 0 && vowel(form) ? `j'${form}` : `${PEOPLE[lang][i]} ${form}`);

export function solveVerb(lang: Lang, verb: Verb, tense: Tense, person: number | null): VerbProblem {
  const { forms, endings, steps } = MAKE[lang](verb, tense);
  const wanted = person === null ? forms : [forms[person]];
  steps.push({
    title: 'Answer',
    latex: person === null ? `\\begin{array}{ll} ${forms.map((x, i) => (lang === 'french' && i === 0 && vowel(x) ? `& ${words(`j'${x}`)}` : `${words(PEOPLE[lang][i])} & ${words(x)}`)).join(' \\\\ ')} \\end{array}` : words(withPerson(lang, person, forms[person])),
    tone: 'result',
  });
  return {
    lang, verb, tense, person, forms, endings, steps,
    start: [{ id: 'v', tex: words(verb.verb) }],
    say: person === null ? undefined : 'Write the',
    like: person === null ? `${forms.slice(0, 2).map((_, i) => PEOPLE[lang][i].split('/')[0]).join(' …, ')} …, and so on` : 'just the verb',
    check: (s) => mark(s, wanted, lang),
  };
}

/** Marks one form, or all six in order. Missing accents get told so. */
function mark(answer: string, want: string[], lang: Lang): CheckResult {
  const people = new Set(['j', 'que', 'qu', 'el', 'ella', 'usted', 'ellos', 'ellas', 'ustedes', 'nosotras', 'vosotras', 'elle', 'on', 'elles', 'er', 'es', ...PEOPLE[lang].flatMap((p) => p.split('/')).map(plain)]);
  const tidy = (s: string) => {
    let t = s.toLowerCase().replace(/[’']/g, ' ').replace(/[().…]/g, '').replace(/\s+/g, ' ').trim().split(' ');
    while (t.length > 1 && t[0].split('/').every((x) => people.has(plain(x)))) t = t.slice(1);
    return t.join(' ');
  };
  // allé(e)s can be written allé, allée, allés or allées
  const ways = (f: string) => [...new Set([f.replace(/\((.)\)/g, ''), f.replace(/[()]/g, ''), f.replace('(e)', ''), f.replace('(e)', 'e').replace('(s)', '')])].map(tidy);
  const parts = want.length === 1 ? [answer] : answer.split(/[,;\n]+/).filter((x) => x.trim());
  if (!parts.some((x) => tidy(x))) return unclear('Type the verb form.');
  if (parts.length !== want.length) return want.length === 6 ? unclear('Type all six forms with commas between them.') : unclear('Just the one form, please.');
  const how = want.map((f, i) => { const got = tidy(parts[i]); return ways(f).includes(got) ? 'yes' : ways(f).some((w) => plain(w) === plain(got)) ? 'accent' : 'no'; });
  if (how.every((h) => h === 'yes')) return right();
  const miss = how.filter((h) => h === 'no').length;
  if (!miss) return nearly(`Nearly: check the accents. ${want.length === 1 ? 'The letters are right.' : 'The letters are all right.'}`);
  return want.length > 1 && miss < 6 ? nearly(`${6 - miss} out of 6 right.`) : wrong('Not quite. Check the stem, then the ending.');
}

const ENGLISH = new Set(['dire', 'mirar']);
export function readVerb(input: string, lang: Lang): VerbProblem | null {
  const s = input.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const asked = /^(?:(?:how (?:do|to) (?:you |i )?)?conjugate|conjugation of|conjugating)\b/.test(s);
  let t = ` ${plain(s)} `.replace(/^ (?:(?:how (?:do|to) (?:you |i )?)?conjugate|conjugation of|conjugating) /, ' ');
  const other = (Object.keys(NAMES) as Lang[]).find((l) => l !== lang && new RegExp(`\\b${l}\\b`).test(t));
  if (other) return null;
  const named = new RegExp(`\\b${lang}\\b`).test(t);
  t = t.replace(new RegExp(` (?:in |from )?${lang} `), ' ');
  let person: number | null = null;
  const p = / (?:the )?([a-z/]+)[- ]form (?:of |for )?/.exec(t);
  if (p) {
    person = PEOPLE[lang].findIndex((x) => plain(x) === p[1] || plain(x).split('/').includes(p[1]));
    if (person < 0) return null;
    t = t.replace(p[0], ' ');
  }
  let tense: Tense | null = null;
  const names = (Object.entries(TENSES[lang]) as [Tense, string[]][]).flatMap(([k, ns]) => ns.map((n) => [plain(n), k] as const)).sort((a, b) => b[0].length - a[0].length);
  for (const [n, k] of names) {
    const m = new RegExp(` (?:in |for )?(?:the )?${n}(?: tense)? `).exec(t);
    if (m) {
      tense = k;
      t = t.replace(m[0], ' ');
      break;
    }
  }
  const word = t.replace(/ (?:the )?verb /, ' ').trim();
  if (!/^[a-z]+$/.test(word)) return null;
  const verb = VERBS[lang].find((v) => plain(v.verb) === word);
  if (!verb) {
    if (named && (asked || tense || p)) throw new VerbError(`I only know the most common ${NAMES[lang]} verbs, and "${word}" isn't one of them. Is it the whole verb, like "${VERBS[lang][0].verb}"?`);
    return null;
  }
  // A word on its own might be English
  if (!asked && !tense && !p && !named && ENGLISH.has(word)) return null;
  // sein, venir: the same letters in two languages go to whichever was named, or comes first
  return solveVerb(lang, verb, tense ?? 'present', person);
}
export function similarVerb(p: VerbProblem, rand: () => number): string {
  const v = pickFrom(VERBS[p.lang], rand);
  const t = tenseName(p.lang, p.tense);
  // American classes usually leave vosotros out
  const i = pickFrom(p.lang === 'spanish' ? [0, 1, 2, 3, 5] : [0, 1, 2, 3, 4, 5], rand);
  // German sie is she and they, so the last one is written out
  const who = p.lang === 'german' && i === 5 ? PEOPLE.german[5] : PEOPLE[p.lang][i].split('/')[0];
  return p.person === null ? `conjugate ${v.verb} in the ${t}${p.lang === 'french' ? ' in French' : ''}` : `${who} form of ${v.verb} in the ${t}${p.lang === 'french' ? ' in French' : ''}`;
}
