import { describe, expect, it } from 'vitest';
import { TENSES, VERBS } from './data';
import type { Lang, Tense } from './data';
import { readVerb, solveVerb } from './verbs';

const forms = (lang: Lang, verb: string, tense: Tense) => solveVerb(lang, VERBS[lang].find((v) => v.verb === verb)!, tense, null).forms.join(' ');
/** From standard conjugation tables. */
const KNOWN: [Lang, string, Tense, string][] = [
  ['spanish', 'hablar', 'subjunctive', 'hable hables hable hablemos habléis hablen'],
  ['spanish', 'comer', 'subjunctive', 'coma comas coma comamos comáis coman'],
  ['spanish', 'tener', 'subjunctive', 'tenga tengas tenga tengamos tengáis tengan'],
  ['spanish', 'pensar', 'subjunctive', 'piense pienses piense pensemos penséis piensen'],
  ['spanish', 'empezar', 'subjunctive', 'empiece empieces empiece empecemos empecéis empiecen'],
  ['spanish', 'jugar', 'subjunctive', 'juegue juegues juegue juguemos juguéis jueguen'],
  ['spanish', 'dormir', 'subjunctive', 'duerma duermas duerma durmamos durmáis duerman'],
  ['spanish', 'preferir', 'subjunctive', 'prefiera prefieras prefiera prefiramos prefiráis prefieran'],
  ['spanish', 'pedir', 'subjunctive', 'pida pidas pida pidamos pidáis pidan'],
  ['spanish', 'seguir', 'subjunctive', 'siga sigas siga sigamos sigáis sigan'],
  ['spanish', 'buscar', 'subjunctive', 'busque busques busque busquemos busquéis busquen'],
  ['spanish', 'conocer', 'subjunctive', 'conozca conozcas conozca conozcamos conozcáis conozcan'],
  ['spanish', 'ver', 'subjunctive', 'vea veas vea veamos veáis vean'],
  ['spanish', 'poder', 'subjunctive', 'pueda puedas pueda podamos podáis puedan'],
  ['spanish', 'oír', 'imperfect', 'oía oías oía oíamos oíais oían'],
  ['spanish', 'oír', 'future', 'oiré oirás oirá oiremos oiréis oirán'],
  ['spanish', 'seguir', 'past', 'seguí seguiste siguió seguimos seguisteis siguieron'],
  ['spanish', 'morir', 'past', 'morí moriste murió morimos moristeis murieron'],
  ['spanish', 'mentir', 'present', 'miento mientes miente mentimos mentís mienten'],
  ['spanish', 'escribir', 'perfect', 'he escrito has escrito ha escrito hemos escrito habéis escrito han escrito'],
  ['spanish', 'comer', 'progressive', 'estoy comiendo estás comiendo está comiendo estamos comiendo estáis comiendo están comiendo'],
  ['french', 'parler', 'subjunctive', 'parle parles parle parlions parliez parlent'],
  ['french', 'finir', 'subjunctive', 'finisse finisses finisse finissions finissiez finissent'],
  ['french', 'prendre', 'subjunctive', 'prenne prennes prenne prenions preniez prennent'],
  ['french', 'venir', 'subjunctive', 'vienne viennes vienne venions veniez viennent'],
  ['french', 'boire', 'subjunctive', 'boive boives boive buvions buviez boivent'],
  ['french', 'voir', 'subjunctive', 'voie voies voie voyions voyiez voient'],
  ['french', 'manger', 'subjunctive', 'mange manges mange mangions mangiez mangent'],
  ['french', 'étudier', 'subjunctive', 'étudie étudies étudie étudiions étudiiez étudient'],
  ['french', 'rire', 'imperfect', 'riais riais riait riions riiez riaient'],
  ['french', 'vouloir', 'conditional', 'voudrais voudrais voudrait voudrions voudriez voudraient'],
  ['french', 'vendre', 'conditional', 'vendrais vendrais vendrait vendrions vendriez vendraient'],
  ['french', 'connaître', 'future', 'connaîtrai connaîtras connaîtra connaîtrons connaîtrez connaîtront'],
  ['french', 'envoyer', 'future', 'enverrai enverras enverra enverrons enverrez enverront'],
  ['german', 'spielen', 'simple', 'spielte spieltest spielte spielten spieltet spielten'],
  ['german', 'arbeiten', 'simple', 'arbeitete arbeitetest arbeitete arbeiteten arbeitetet arbeiteten'],
  ['german', 'gehen', 'simple', 'ging gingst ging gingen gingt gingen'],
  ['german', 'finden', 'simple', 'fand fandest fand fanden fandet fanden'],
  ['german', 'halten', 'simple', 'hielt hieltest hielt hielten hieltet hielten'],
  ['german', 'haben', 'simple', 'hatte hattest hatte hatten hattet hatten'],
  ['german', 'werden', 'simple', 'wurde wurdest wurde wurden wurdet wurden'],
  ['german', 'sein', 'simple', 'war warst war waren wart waren'],
  ['german', 'schließen', 'present', 'schließe schließt schließt schließen schließt schließen'],
  ['german', 'waschen', 'present', 'wasche wäschst wäscht waschen wascht waschen'],
];
describe('verbs', () => {
  it.each(KNOWN)('%s %s, %s', (lang, verb, tense, want) => expect(forms(lang, verb, tense)).toBe(want));
  it('makes six forms of every verb in every tense, with none twice in the list', () => {
    for (const lang of Object.keys(VERBS) as Lang[]) {
      const all = VERBS[lang].map((v) => v.verb);
      expect(new Set(all).size, lang).toBe(all.length);
      for (const v of VERBS[lang]) for (const t of Object.keys(TENSES[lang]) as Tense[]) {
        const p = solveVerb(lang, v, t, null);
        expect(p.forms, `${v.verb} ${t}`).toHaveLength(6);
        expect(p.forms.join(' '), `${v.verb} ${t}`).not.toMatch(/undefined|  /);
      }
    }
  });
  it('tells the tenses apart by name', () => {
    const tense = (q: string, lang: Lang) => readVerb(q, lang)?.tense;
    expect(tense('conjugate hacer in the present perfect', 'spanish')).toBe('perfect');
    expect(tense('conjugate hacer in the present subjunctive', 'spanish')).toBe('subjunctive');
    expect(tense('conjugate hacer in the present', 'spanish')).toBe('present');
    expect(tense('conjugate gehen in the simple past', 'german')).toBe('simple');
    expect(tense('conjugate gehen in the past', 'german')).toBe('past');
    expect(tense('conjugate parler in the conditional', 'french')).toBe('conditional');
  });
});
