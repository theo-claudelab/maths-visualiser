export type Lang = 'spanish' | 'french' | 'german';
export type Tense = 'present' | 'progressive' | 'past' | 'simple' | 'imperfect' | 'perfect' | 'future' | 'conditional' | 'subjunctive';

export const PEOPLE: Record<Lang, string[]> = {
  spanish: ['yo', 'tú', 'él/ella/usted', 'nosotros', 'vosotros', 'ellos/ellas/ustedes'],
  french: ['je', 'tu', 'il/elle/on', 'nous', 'vous', 'ils/elles'],
  german: ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'],
};
/** What each tense is called, the usual class name first. */
export const TENSES: Record<Lang, Partial<Record<Tense, string[]>>> = {
  spanish: {
    present: ['present', 'presente'], progressive: ['present progressive', 'progressive', 'present continuous'], past: ['preterite', 'preterit', 'pretérito', 'past', 'simple past'], imperfect: ['imperfect', 'imperfecto'],
    perfect: ['present perfect', 'perfect'], future: ['future', 'futuro'], conditional: ['conditional', 'condicional'], subjunctive: ['present subjunctive', 'subjunctive', 'subjuntivo'],
  },
  french: {
    present: ['present', 'présent'], past: ['passé composé', 'past', 'perfect', 'present perfect'], imperfect: ['imparfait', 'imperfect'], future: ['future', 'futur', 'futur simple', 'simple future'],
    conditional: ['conditional', 'conditionnel', 'present conditional'], subjunctive: ['subjunctive', 'subjonctif', 'present subjunctive'],
  },
  german: { present: ['present', 'präsens'], past: ['perfect', 'perfekt', 'past', 'present perfect'], simple: ['simple past', 'präteritum', 'preterite', 'imperfect', 'imperfekt'], future: ['future', 'futur'], conditional: ['conditional', 'konjunktiv', 'würde form'] },
};

/** Whole sets of six for verbs that don't follow the rules, by tense; `stem` is what the future (and conditional) is built on. */
export interface Verb {
  verb: string;
  means: string;
  /** Spanish: the vowel change in the present ("e>ie"), and in the third-person preterite of -ir verbs ("e>i"). */
  change?: string;
  slip?: string;
  /** The past participle when it isn't the regular one, and (French and German) whether it goes with être/sein. */
  part?: string;
  be?: boolean;
  /** Spanish: the -ing form when it isn't the regular one. */
  ing?: string;
  /** German: the simple past for ich, like "ging" or "dachte", when it isn't regular. */
  simple?: string;
  /** German: the du and er/sie/es stem, like "fähr". */
  du?: string;
  stem?: string;
  forms?: Partial<Record<Tense, string[]>>;
}
const list = (s: string): Verb[] => s.split(',').map((x) => { const [verb, means] = x.trim().split('='); return { verb, means }; });
const f = (s: string) => s.split(' ');

const SPANISH: Verb[] = [
  ...list('hablar=to speak,trabajar=to work,estudiar=to study,comprar=to buy,bailar=to dance,cantar=to sing,escuchar=to listen,mirar=to watch,viajar=to travel,cocinar=to cook,nadar=to swim,ayudar=to help,llamar=to call,llevar=to wear or carry,tomar=to take,caminar=to walk,limpiar=to clean,preparar=to prepare,visitar=to visit,esperar=to wait or hope,buscar=to look for,tocar=to touch or play,sacar=to take out,practicar=to practice,llegar=to arrive,pagar=to pay,organizar=to organize,cruzar=to cross,ganar=to win or earn,terminar=to finish,usar=to use,dibujar=to draw,cenar=to have dinner,desayunar=to have breakfast,descansar=to rest,enseñar=to teach,necesitar=to need'),
  ...list('comer=to eat,beber=to drink,aprender=to learn,vender=to sell,correr=to run,comprender=to understand,deber=to owe or must,vivir=to live,recibir=to receive,subir=to go up,decidir=to decide,compartir=to share,asistir=to attend'),
  ...list('pensar=to think,cerrar=to close,perder=to lose,entender=to understand,empezar=to begin,comenzar=to begin,despertar=to wake up,recomendar=to recommend').map((v) => ({ ...v, change: 'e>ie' })),
  { verb: 'volver', means: 'to return', part: 'vuelto', change: 'o>ue' },
  ...list('encontrar=to find,almorzar=to have lunch,contar=to count or tell,recordar=to remember,mostrar=to show,costar=to cost,probar=to try').map((v) => ({ ...v, change: 'o>ue' })),
  { verb: 'jugar', means: 'to play', change: 'u>ue' },
  { verb: 'dormir', means: 'to sleep', change: 'o>ue', slip: 'o>u' },
  ...list('preferir=to prefer,sentir=to feel,mentir=to lie').map((v) => ({ ...v, change: 'e>ie', slip: 'e>i' })),
  ...list('pedir=to ask for,servir=to serve,repetir=to repeat,vestir=to dress').map((v) => ({ ...v, change: 'e>i', slip: 'e>i' })),
  { verb: 'ser', means: 'to be', forms: { subjunctive: f('sea seas sea seamos seáis sean'), present: f('soy eres es somos sois son'), past: f('fui fuiste fue fuimos fuisteis fueron'), imperfect: f('era eras era éramos erais eran') } },
  { verb: 'estar', means: 'to be', forms: { subjunctive: f('esté estés esté estemos estéis estén'), present: f('estoy estás está estamos estáis están'), past: f('estuve estuviste estuvo estuvimos estuvisteis estuvieron') } },
  { verb: 'ir', means: 'to go', ing: 'yendo', forms: { subjunctive: f('vaya vayas vaya vayamos vayáis vayan'), present: f('voy vas va vamos vais van'), past: f('fui fuiste fue fuimos fuisteis fueron'), imperfect: f('iba ibas iba íbamos ibais iban') } },
  { verb: 'tener', means: 'to have', stem: 'tendr', forms: { present: f('tengo tienes tiene tenemos tenéis tienen'), past: f('tuve tuviste tuvo tuvimos tuvisteis tuvieron') } },
  { verb: 'hacer', means: 'to do or make', part: 'hecho', stem: 'har', forms: { present: f('hago haces hace hacemos hacéis hacen'), past: f('hice hiciste hizo hicimos hicisteis hicieron') } },
  { verb: 'poder', means: 'to be able to', ing: 'pudiendo', change: 'o>ue', stem: 'podr', forms: { past: f('pude pudiste pudo pudimos pudisteis pudieron') } },
  { verb: 'querer', means: 'to want', change: 'e>ie', stem: 'querr', forms: { past: f('quise quisiste quiso quisimos quisisteis quisieron') } },
  { verb: 'decir', means: 'to say', part: 'dicho', ing: 'diciendo', stem: 'dir', forms: { present: f('digo dices dice decimos decís dicen'), past: f('dije dijiste dijo dijimos dijisteis dijeron') } },
  { verb: 'venir', means: 'to come', ing: 'viniendo', stem: 'vendr', forms: { present: f('vengo vienes viene venimos venís vienen'), past: f('vine viniste vino vinimos vinisteis vinieron') } },
  { verb: 'poner', means: 'to put', part: 'puesto', stem: 'pondr', forms: { present: f('pongo pones pone ponemos ponéis ponen'), past: f('puse pusiste puso pusimos pusisteis pusieron') } },
  { verb: 'salir', means: 'to leave', stem: 'saldr', forms: { present: f('salgo sales sale salimos salís salen') } },
  { verb: 'saber', means: 'to know a fact', stem: 'sabr', forms: { subjunctive: f('sepa sepas sepa sepamos sepáis sepan'), present: f('sé sabes sabe sabemos sabéis saben'), past: f('supe supiste supo supimos supisteis supieron') } },
  { verb: 'conocer', means: 'to know a person or place', forms: { present: f('conozco conoces conoce conocemos conocéis conocen') } },
  { verb: 'ver', means: 'to see', part: 'visto', forms: { present: f('veo ves ve vemos veis ven'), past: f('vi viste vio vimos visteis vieron'), imperfect: f('veía veías veía veíamos veíais veían') } },
  { verb: 'dar', means: 'to give', forms: { subjunctive: f('dé des dé demos deis den'), present: f('doy das da damos dais dan'), past: f('di diste dio dimos disteis dieron') } },
  { verb: 'leer', means: 'to read', part: 'leído', ing: 'leyendo', forms: { past: f('leí leíste leyó leímos leísteis leyeron') } },
  { verb: 'traer', means: 'to bring', part: 'traído', ing: 'trayendo', forms: { present: f('traigo traes trae traemos traéis traen'), past: f('traje trajiste trajo trajimos trajisteis trajeron') } },
  { verb: 'escribir', means: 'to write', part: 'escrito' },
  { verb: 'abrir', means: 'to open', part: 'abierto' },
  { verb: 'romper', means: 'to break', part: 'roto' },
  { verb: 'devolver', means: 'to give back', part: 'devuelto', change: 'o>ue' },
  { verb: 'morir', means: 'to die', part: 'muerto', change: 'o>ue', slip: 'o>u' },
  { verb: 'seguir', means: 'to follow or continue', slip: 'e>i', forms: { present: f('sigo sigues sigue seguimos seguís siguen') } },
  { verb: 'creer', means: 'to believe', part: 'creído', ing: 'creyendo', forms: { past: f('creí creíste creyó creímos creísteis creyeron') } },
  { verb: 'oír', means: 'to hear', part: 'oído', ing: 'oyendo', stem: 'oir', forms: { present: f('oigo oyes oye oímos oís oyen'), past: f('oí oíste oyó oímos oísteis oyeron') } },
  { verb: 'caer', means: 'to fall', part: 'caído', ing: 'cayendo', forms: { present: f('caigo caes cae caemos caéis caen'), past: f('caí caíste cayó caímos caísteis cayeron') } },
  { verb: 'conducir', means: 'to drive', forms: { present: f('conduzco conduces conduce conducimos conducís conducen'), past: f('conduje condujiste condujo condujimos condujisteis condujeron') } },
];
const FRENCH: Verb[] = [
  ...list('parler=to speak,aimer=to like or love,regarder=to watch,écouter=to listen,jouer=to play,travailler=to work,habiter=to live,danser=to dance,chanter=to sing,donner=to give,trouver=to find,étudier=to study,visiter=to visit,demander=to ask,penser=to think,manger=to eat,voyager=to travel,nager=to swim,commencer=to begin,oublier=to forget,montrer=to show,laver=to wash,cuisiner=to cook,porter=to wear or carry,chercher=to look for,fermer=to close,gagner=to win or earn,adorer=to love,partager=to share'),
  ...list('finir=to finish,choisir=to choose,réussir=to succeed,remplir=to fill,grandir=to grow,réfléchir=to think about,obéir=to obey'),
  ...list('vendre=to sell,attendre=to wait,perdre=to lose,répondre=to answer,entendre=to hear'),
  ...list('arriver=to arrive,rester=to stay,tomber=to fall,entrer=to enter,rentrer=to go home').map((v) => ({ ...v, be: true })),
  { verb: 'descendre', means: 'to go down', be: true },
  { verb: 'acheter', means: 'to buy', stem: 'achèter', forms: { present: f('achète achètes achète achetons achetez achètent') } },
  { verb: 'appeler', means: 'to call', stem: 'appeller', forms: { present: f('appelle appelles appelle appelons appelez appellent') } },
  { verb: 'être', means: 'to be', part: 'été', stem: 'ser', forms: { subjunctive: f('sois sois soit soyons soyez soient'), present: f('suis es est sommes êtes sont'), imperfect: f('étais étais était étions étiez étaient') } },
  { verb: 'avoir', means: 'to have', part: 'eu', stem: 'aur', forms: { subjunctive: f('aie aies ait ayons ayez aient'), present: f('ai as a avons avez ont') } },
  { verb: 'aller', means: 'to go', be: true, stem: 'ir', forms: { subjunctive: f('aille ailles aille allions alliez aillent'), present: f('vais vas va allons allez vont') } },
  { verb: 'faire', means: 'to do or make', part: 'fait', stem: 'fer', forms: { subjunctive: f('fasse fasses fasse fassions fassiez fassent'), present: f('fais fais fait faisons faites font') } },
  { verb: 'pouvoir', means: 'to be able to', part: 'pu', stem: 'pourr', forms: { subjunctive: f('puisse puisses puisse puissions puissiez puissent'), present: f('peux peux peut pouvons pouvez peuvent') } },
  { verb: 'vouloir', means: 'to want', part: 'voulu', stem: 'voudr', forms: { subjunctive: f('veuille veuilles veuille voulions vouliez veuillent'), present: f('veux veux veut voulons voulez veulent') } },
  { verb: 'devoir', means: 'to have to', part: 'dû', stem: 'devr', forms: { present: f('dois dois doit devons devez doivent') } },
  { verb: 'savoir', means: 'to know', part: 'su', stem: 'saur', forms: { subjunctive: f('sache saches sache sachions sachiez sachent'), present: f('sais sais sait savons savez savent') } },
  { verb: 'venir', means: 'to come', part: 'venu', be: true, stem: 'viendr', forms: { present: f('viens viens vient venons venez viennent') } },
  { verb: 'prendre', means: 'to take', part: 'pris', forms: { present: f('prends prends prend prenons prenez prennent') } },
  { verb: 'voir', means: 'to see', part: 'vu', stem: 'verr', forms: { present: f('vois vois voit voyons voyez voient') } },
  { verb: 'dire', means: 'to say', part: 'dit', forms: { present: f('dis dis dit disons dites disent') } },
  { verb: 'mettre', means: 'to put', part: 'mis', forms: { present: f('mets mets met mettons mettez mettent') } },
  { verb: 'partir', means: 'to leave', part: 'parti', be: true, forms: { present: f('pars pars part partons partez partent') } },
  { verb: 'sortir', means: 'to go out', part: 'sorti', be: true, forms: { present: f('sors sors sort sortons sortez sortent') } },
  { verb: 'lire', means: 'to read', part: 'lu', forms: { present: f('lis lis lit lisons lisez lisent') } },
  { verb: 'écrire', means: 'to write', part: 'écrit', forms: { present: f('écris écris écrit écrivons écrivez écrivent') } },
  { verb: 'boire', means: 'to drink', part: 'bu', forms: { present: f('bois bois boit buvons buvez boivent') } },
  { verb: 'connaître', means: 'to know a person or place', part: 'connu', forms: { present: f('connais connais connaît connaissons connaissez connaissent') } },
  { verb: 'croire', means: 'to believe', part: 'cru', forms: { present: f('crois crois croit croyons croyez croient') } },
  { verb: 'recevoir', means: 'to receive', part: 'reçu', stem: 'recevr', forms: { present: f('reçois reçois reçoit recevons recevez reçoivent') } },
  { verb: 'ouvrir', means: 'to open', part: 'ouvert', forms: { present: f('ouvre ouvres ouvre ouvrons ouvrez ouvrent') } },
  { verb: 'courir', means: 'to run', part: 'couru', stem: 'courr', forms: { present: f('cours cours court courons courez courent') } },
  { verb: 'dormir', means: 'to sleep', part: 'dormi', forms: { present: f('dors dors dort dormons dormez dorment') } },
  { verb: 'servir', means: 'to serve', part: 'servi', forms: { present: f('sers sers sert servons servez servent') } },
  { verb: 'suivre', means: 'to follow', part: 'suivi', forms: { present: f('suis suis suit suivons suivez suivent') } },
  { verb: 'vivre', means: 'to live', part: 'vécu', forms: { present: f('vis vis vit vivons vivez vivent') } },
  { verb: 'comprendre', means: 'to understand', part: 'compris', forms: { present: f('comprends comprends comprend comprenons comprenez comprennent') } },
  { verb: 'apprendre', means: 'to learn', part: 'appris', forms: { present: f('apprends apprends apprend apprenons apprenez apprennent') } },
  { verb: 'devenir', means: 'to become', part: 'devenu', be: true, stem: 'deviendr', forms: { present: f('deviens deviens devient devenons devenez deviennent') } },
  { verb: 'revenir', means: 'to come back', part: 'revenu', be: true, stem: 'reviendr', forms: { present: f('reviens reviens revient revenons revenez reviennent') } },
  { verb: 'conduire', means: 'to drive', part: 'conduit', forms: { present: f('conduis conduis conduit conduisons conduisez conduisent') } },
  { verb: 'rire', means: 'to laugh', part: 'ri', forms: { present: f('ris ris rit rions riez rient') } },
  { verb: 'naître', means: 'to be born', part: 'né', be: true, forms: { present: f('nais nais naît naissons naissez naissent') } },
  { verb: 'mourir', means: 'to die', part: 'mort', be: true, stem: 'mourr', forms: { present: f('meurs meurs meurt mourons mourez meurent') } },
  { verb: 'envoyer', means: 'to send', stem: 'enverr', forms: { present: f('envoie envoies envoie envoyons envoyez envoient') } },
  { verb: 'préférer', means: 'to prefer', forms: { present: f('préfère préfères préfère préférons préférez préfèrent') } },
  { verb: 'espérer', means: 'to hope', forms: { present: f('espère espères espère espérons espérez espèrent') } },
];
const GERMAN: Verb[] = [
  ...list('machen=to do or make,spielen=to play,lernen=to learn,wohnen=to live,kaufen=to buy,hören=to hear,sagen=to say,fragen=to ask,kochen=to cook,tanzen=to dance,arbeiten=to work,warten=to wait,brauchen=to need,lieben=to love,glauben=to believe,leben=to live,antworten=to answer'),
  { verb: 'reisen', means: 'to travel', be: true },
  { verb: 'besuchen', means: 'to visit', part: 'besucht' },
  { verb: 'gehen', means: 'to go', simple: 'ging', part: 'gegangen', be: true },
  { verb: 'kommen', means: 'to come', simple: 'kam', part: 'gekommen', be: true },
  { verb: 'bleiben', means: 'to stay', simple: 'blieb', part: 'geblieben', be: true },
  { verb: 'schwimmen', means: 'to swim', simple: 'schwamm', part: 'geschwommen', be: true },
  { verb: 'trinken', means: 'to drink', simple: 'trank', part: 'getrunken' },
  { verb: 'singen', means: 'to sing', simple: 'sang', part: 'gesungen' },
  { verb: 'schreiben', means: 'to write', simple: 'schrieb', part: 'geschrieben' },
  { verb: 'finden', means: 'to find', simple: 'fand', part: 'gefunden' },
  { verb: 'fahren', means: 'to drive or go', simple: 'fuhr', part: 'gefahren', be: true, du: 'fähr' },
  { verb: 'laufen', means: 'to run', simple: 'lief', part: 'gelaufen', be: true, du: 'läuf' },
  { verb: 'schlafen', means: 'to sleep', simple: 'schlief', part: 'geschlafen', du: 'schläf' },
  { verb: 'sehen', means: 'to see', simple: 'sah', part: 'gesehen', du: 'sieh' },
  { verb: 'lesen', means: 'to read', simple: 'las', part: 'gelesen', du: 'lies' },
  { verb: 'essen', means: 'to eat', simple: 'aß', part: 'gegessen', du: 'iss' },
  { verb: 'sprechen', means: 'to speak', simple: 'sprach', part: 'gesprochen', du: 'sprich' },
  { verb: 'geben', means: 'to give', simple: 'gab', part: 'gegeben', du: 'gib' },
  { verb: 'nehmen', means: 'to take', simple: 'nahm', part: 'genommen', du: 'nimm' },
  { verb: 'helfen', means: 'to help', simple: 'half', part: 'geholfen', du: 'hilf' },
  { verb: 'treffen', means: 'to meet', simple: 'traf', part: 'getroffen', du: 'triff' },
  { verb: 'sein', means: 'to be', simple: 'war', part: 'gewesen', be: true, forms: { present: f('bin bist ist sind seid sind') } },
  { verb: 'haben', means: 'to have', simple: 'hatte', part: 'gehabt', forms: { present: f('habe hast hat haben habt haben') } },
  { verb: 'werden', means: 'to become', simple: 'wurde', part: 'geworden', be: true, forms: { present: f('werde wirst wird werden werdet werden') } },
  { verb: 'wissen', means: 'to know', simple: 'wusste', part: 'gewusst', forms: { present: f('weiß weißt weiß wissen wisst wissen') } },
  { verb: 'können', means: 'to be able to', simple: 'konnte', part: 'gekonnt', forms: { present: f('kann kannst kann können könnt können') } },
  { verb: 'müssen', means: 'to have to', simple: 'musste', part: 'gemusst', forms: { present: f('muss musst muss müssen müsst müssen') } },
  { verb: 'wollen', means: 'to want', simple: 'wollte', part: 'gewollt', forms: { present: f('will willst will wollen wollt wollen') } },
  { verb: 'stehen', means: 'to stand', part: 'gestanden', simple: 'stand' },
  { verb: 'sitzen', means: 'to sit', part: 'gesessen', simple: 'saß' },
  { verb: 'liegen', means: 'to lie', part: 'gelegen', simple: 'lag' },
  { verb: 'beginnen', means: 'to begin', part: 'begonnen', simple: 'begann' },
  { verb: 'verstehen', means: 'to understand', part: 'verstanden', simple: 'verstand' },
  { verb: 'denken', means: 'to think', part: 'gedacht', simple: 'dachte' },
  { verb: 'bringen', means: 'to bring', part: 'gebracht', simple: 'brachte' },
  { verb: 'kennen', means: 'to know a person or place', part: 'gekannt', simple: 'kannte' },
  { verb: 'vergessen', means: 'to forget', part: 'vergessen', simple: 'vergaß', du: 'vergiss' },
  { verb: 'tragen', means: 'to wear or carry', part: 'getragen', simple: 'trug', du: 'träg' },
  { verb: 'waschen', means: 'to wash', part: 'gewaschen', simple: 'wusch', du: 'wäsch' },
  { verb: 'fallen', means: 'to fall', part: 'gefallen', simple: 'fiel', be: true, du: 'fäll' },
  { verb: 'halten', means: 'to hold or stop', part: 'gehalten', simple: 'hielt', forms: { present: f('halte hältst hält halten haltet halten') } },
  { verb: 'fliegen', means: 'to fly', part: 'geflogen', simple: 'flog', be: true },
  { verb: 'verlieren', means: 'to lose', part: 'verloren', simple: 'verlor' },
  { verb: 'gewinnen', means: 'to win', part: 'gewonnen', simple: 'gewann' },
  { verb: 'heißen', means: 'to be called', part: 'geheißen', simple: 'hieß' },
  { verb: 'rufen', means: 'to call', part: 'gerufen', simple: 'rief' },
  { verb: 'schließen', means: 'to close', part: 'geschlossen', simple: 'schloss' },
  { verb: 'werfen', means: 'to throw', part: 'geworfen', simple: 'warf', du: 'wirf' },
  { verb: 'sterben', means: 'to die', part: 'gestorben', simple: 'starb', be: true, du: 'stirb' },
  { verb: 'mögen', means: 'to like', part: 'gemocht', simple: 'mochte', forms: { present: f('mag magst mag mögen mögt mögen') } },
  { verb: 'dürfen', means: 'to be allowed to', part: 'gedurft', simple: 'durfte', forms: { present: f('darf darfst darf dürfen dürft dürfen') } },
  { verb: 'sollen', means: 'to be supposed to', part: 'gesollt', simple: 'sollte', forms: { present: f('soll sollst soll sollen sollt sollen') } },
  { verb: 'studieren', means: 'to study at college', part: 'studiert' },
  { verb: 'erzählen', means: 'to tell', part: 'erzählt' },
  { verb: 'bezahlen', means: 'to pay', part: 'bezahlt' },
  { verb: 'verkaufen', means: 'to sell', part: 'verkauft' },
];
export const VERBS: Record<Lang, Verb[]> = { spanish: SPANISH, french: FRENCH, german: GERMAN };
