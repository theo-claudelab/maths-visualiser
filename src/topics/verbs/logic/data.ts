export type Lang = 'spanish' | 'french' | 'german';
export type Tense = 'present' | 'past' | 'imperfect' | 'future' | 'conditional';

export const PEOPLE: Record<Lang, string[]> = {
  spanish: ['yo', 'tú', 'él/ella/usted', 'nosotros', 'vosotros', 'ellos/ellas/ustedes'],
  french: ['je', 'tu', 'il/elle/on', 'nous', 'vous', 'ils/elles'],
  german: ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'],
};
/** What each tense is called, the usual class name first. */
export const TENSES: Record<Lang, Partial<Record<Tense, string[]>>> = {
  spanish: { present: ['present', 'presente'], past: ['preterite', 'preterit', 'pretérito', 'past', 'simple past'], imperfect: ['imperfect', 'imperfecto'], future: ['future', 'futuro'], conditional: ['conditional', 'condicional'] },
  french: { present: ['present', 'présent'], past: ['passé composé', 'past', 'perfect'], imperfect: ['imparfait', 'imperfect'], future: ['future', 'futur', 'futur simple', 'simple future'] },
  german: { present: ['present', 'präsens'], past: ['perfect', 'perfekt', 'past'], future: ['future', 'futur'] },
};

/** Whole sets of six for verbs that don't follow the rules, by tense; `stem` is what the future (and conditional) is built on. */
export interface Verb {
  verb: string;
  means: string;
  /** Spanish: the vowel change in the present ("e>ie"), and in the third-person preterite of -ir verbs ("e>i"). */
  change?: string;
  slip?: string;
  /** French and German: the past participle when it isn't the regular one, and whether it goes with être/sein. */
  part?: string;
  be?: boolean;
  /** German: the du and er/sie/es stem, like "fähr". */
  du?: string;
  stem?: string;
  forms?: Partial<Record<Tense, string[]>>;
}
const list = (s: string): Verb[] => s.split(',').map((x) => { const [verb, means] = x.trim().split('='); return { verb, means }; });
const f = (s: string) => s.split(' ');

const SPANISH: Verb[] = [
  ...list('hablar=to speak,trabajar=to work,estudiar=to study,comprar=to buy,bailar=to dance,cantar=to sing,escuchar=to listen,mirar=to watch,viajar=to travel,cocinar=to cook,nadar=to swim,ayudar=to help,llamar=to call,llevar=to wear or carry,tomar=to take,caminar=to walk,limpiar=to clean,preparar=to prepare,visitar=to visit,esperar=to wait or hope,buscar=to look for,tocar=to touch or play,sacar=to take out,practicar=to practice,llegar=to arrive,pagar=to pay,organizar=to organize,cruzar=to cross'),
  ...list('comer=to eat,beber=to drink,aprender=to learn,vender=to sell,correr=to run,comprender=to understand,deber=to owe or must,vivir=to live,escribir=to write,abrir=to open,recibir=to receive,subir=to go up,decidir=to decide,compartir=to share,asistir=to attend'),
  ...list('pensar=to think,cerrar=to close,perder=to lose,entender=to understand,empezar=to begin,comenzar=to begin').map((v) => ({ ...v, change: 'e>ie' })),
  ...list('volver=to return,encontrar=to find,almorzar=to have lunch,contar=to count or tell,recordar=to remember').map((v) => ({ ...v, change: 'o>ue' })),
  { verb: 'jugar', means: 'to play', change: 'u>ue' },
  { verb: 'dormir', means: 'to sleep', change: 'o>ue', slip: 'o>u' },
  ...list('preferir=to prefer,sentir=to feel').map((v) => ({ ...v, change: 'e>ie', slip: 'e>i' })),
  ...list('pedir=to ask for,servir=to serve,repetir=to repeat').map((v) => ({ ...v, change: 'e>i', slip: 'e>i' })),
  { verb: 'ser', means: 'to be', forms: { present: f('soy eres es somos sois son'), past: f('fui fuiste fue fuimos fuisteis fueron'), imperfect: f('era eras era éramos erais eran') } },
  { verb: 'estar', means: 'to be', forms: { present: f('estoy estás está estamos estáis están'), past: f('estuve estuviste estuvo estuvimos estuvisteis estuvieron') } },
  { verb: 'ir', means: 'to go', forms: { present: f('voy vas va vamos vais van'), past: f('fui fuiste fue fuimos fuisteis fueron'), imperfect: f('iba ibas iba íbamos ibais iban') } },
  { verb: 'tener', means: 'to have', stem: 'tendr', forms: { present: f('tengo tienes tiene tenemos tenéis tienen'), past: f('tuve tuviste tuvo tuvimos tuvisteis tuvieron') } },
  { verb: 'hacer', means: 'to do or make', stem: 'har', forms: { present: f('hago haces hace hacemos hacéis hacen'), past: f('hice hiciste hizo hicimos hicisteis hicieron') } },
  { verb: 'poder', means: 'to be able to', change: 'o>ue', stem: 'podr', forms: { past: f('pude pudiste pudo pudimos pudisteis pudieron') } },
  { verb: 'querer', means: 'to want', change: 'e>ie', stem: 'querr', forms: { past: f('quise quisiste quiso quisimos quisisteis quisieron') } },
  { verb: 'decir', means: 'to say', stem: 'dir', forms: { present: f('digo dices dice decimos decís dicen'), past: f('dije dijiste dijo dijimos dijisteis dijeron') } },
  { verb: 'venir', means: 'to come', stem: 'vendr', forms: { present: f('vengo vienes viene venimos venís vienen'), past: f('vine viniste vino vinimos vinisteis vinieron') } },
  { verb: 'poner', means: 'to put', stem: 'pondr', forms: { present: f('pongo pones pone ponemos ponéis ponen'), past: f('puse pusiste puso pusimos pusisteis pusieron') } },
  { verb: 'salir', means: 'to leave', stem: 'saldr', forms: { present: f('salgo sales sale salimos salís salen') } },
  { verb: 'saber', means: 'to know a fact', stem: 'sabr', forms: { present: f('sé sabes sabe sabemos sabéis saben'), past: f('supe supiste supo supimos supisteis supieron') } },
  { verb: 'conocer', means: 'to know a person or place', forms: { present: f('conozco conoces conoce conocemos conocéis conocen') } },
  { verb: 'ver', means: 'to see', forms: { present: f('veo ves ve vemos veis ven'), past: f('vi viste vio vimos visteis vieron'), imperfect: f('veía veías veía veíamos veíais veían') } },
  { verb: 'dar', means: 'to give', forms: { present: f('doy das da damos dais dan'), past: f('di diste dio dimos disteis dieron') } },
  { verb: 'leer', means: 'to read', forms: { past: f('leí leíste leyó leímos leísteis leyeron') } },
  { verb: 'traer', means: 'to bring', forms: { present: f('traigo traes trae traemos traéis traen'), past: f('traje trajiste trajo trajimos trajisteis trajeron') } },
];
const FRENCH: Verb[] = [
  ...list('parler=to speak,aimer=to like or love,regarder=to watch,écouter=to listen,jouer=to play,travailler=to work,habiter=to live,danser=to dance,chanter=to sing,donner=to give,trouver=to find,étudier=to study,visiter=to visit,demander=to ask,penser=to think,manger=to eat,voyager=to travel,nager=to swim,commencer=to begin'),
  ...list('finir=to finish,choisir=to choose,réussir=to succeed,remplir=to fill,grandir=to grow'),
  ...list('vendre=to sell,attendre=to wait,perdre=to lose,répondre=to answer,entendre=to hear'),
  ...list('arriver=to arrive,rester=to stay,tomber=to fall,entrer=to enter,rentrer=to go home').map((v) => ({ ...v, be: true })),
  { verb: 'descendre', means: 'to go down', be: true },
  { verb: 'acheter', means: 'to buy', stem: 'achèter', forms: { present: f('achète achètes achète achetons achetez achètent') } },
  { verb: 'appeler', means: 'to call', stem: 'appeller', forms: { present: f('appelle appelles appelle appelons appelez appellent') } },
  { verb: 'être', means: 'to be', part: 'été', stem: 'ser', forms: { present: f('suis es est sommes êtes sont'), imperfect: f('étais étais était étions étiez étaient') } },
  { verb: 'avoir', means: 'to have', part: 'eu', stem: 'aur', forms: { present: f('ai as a avons avez ont') } },
  { verb: 'aller', means: 'to go', be: true, stem: 'ir', forms: { present: f('vais vas va allons allez vont') } },
  { verb: 'faire', means: 'to do or make', part: 'fait', stem: 'fer', forms: { present: f('fais fais fait faisons faites font') } },
  { verb: 'pouvoir', means: 'to be able to', part: 'pu', stem: 'pourr', forms: { present: f('peux peux peut pouvons pouvez peuvent') } },
  { verb: 'vouloir', means: 'to want', part: 'voulu', stem: 'voudr', forms: { present: f('veux veux veut voulons voulez veulent') } },
  { verb: 'devoir', means: 'to have to', part: 'dû', stem: 'devr', forms: { present: f('dois dois doit devons devez doivent') } },
  { verb: 'savoir', means: 'to know', part: 'su', stem: 'saur', forms: { present: f('sais sais sait savons savez savent') } },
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
];
const GERMAN: Verb[] = [
  ...list('machen=to do or make,spielen=to play,lernen=to learn,wohnen=to live,kaufen=to buy,hören=to hear,sagen=to say,fragen=to ask,kochen=to cook,tanzen=to dance,arbeiten=to work,warten=to wait,brauchen=to need,lieben=to love,glauben=to believe,leben=to live,antworten=to answer'),
  { verb: 'reisen', means: 'to travel', be: true },
  { verb: 'besuchen', means: 'to visit', part: 'besucht' },
  { verb: 'gehen', means: 'to go', part: 'gegangen', be: true },
  { verb: 'kommen', means: 'to come', part: 'gekommen', be: true },
  { verb: 'bleiben', means: 'to stay', part: 'geblieben', be: true },
  { verb: 'schwimmen', means: 'to swim', part: 'geschwommen', be: true },
  { verb: 'trinken', means: 'to drink', part: 'getrunken' },
  { verb: 'singen', means: 'to sing', part: 'gesungen' },
  { verb: 'schreiben', means: 'to write', part: 'geschrieben' },
  { verb: 'finden', means: 'to find', part: 'gefunden' },
  { verb: 'fahren', means: 'to drive or go', part: 'gefahren', be: true, du: 'fähr' },
  { verb: 'laufen', means: 'to run', part: 'gelaufen', be: true, du: 'läuf' },
  { verb: 'schlafen', means: 'to sleep', part: 'geschlafen', du: 'schläf' },
  { verb: 'sehen', means: 'to see', part: 'gesehen', du: 'sieh' },
  { verb: 'lesen', means: 'to read', part: 'gelesen', du: 'lies' },
  { verb: 'essen', means: 'to eat', part: 'gegessen', du: 'iss' },
  { verb: 'sprechen', means: 'to speak', part: 'gesprochen', du: 'sprich' },
  { verb: 'geben', means: 'to give', part: 'gegeben', du: 'gib' },
  { verb: 'nehmen', means: 'to take', part: 'genommen', du: 'nimm' },
  { verb: 'helfen', means: 'to help', part: 'geholfen', du: 'hilf' },
  { verb: 'treffen', means: 'to meet', part: 'getroffen', du: 'triff' },
  { verb: 'sein', means: 'to be', part: 'gewesen', be: true, forms: { present: f('bin bist ist sind seid sind') } },
  { verb: 'haben', means: 'to have', part: 'gehabt', forms: { present: f('habe hast hat haben habt haben') } },
  { verb: 'werden', means: 'to become', part: 'geworden', be: true, forms: { present: f('werde wirst wird werden werdet werden') } },
  { verb: 'wissen', means: 'to know', part: 'gewusst', forms: { present: f('weiß weißt weiß wissen wisst wissen') } },
  { verb: 'können', means: 'to be able to', part: 'gekonnt', forms: { present: f('kann kannst kann können könnt können') } },
  { verb: 'müssen', means: 'to have to', part: 'gemusst', forms: { present: f('muss musst muss müssen müsst müssen') } },
  { verb: 'wollen', means: 'to want', part: 'gewollt', forms: { present: f('will willst will wollen wollt wollen') } },
];
export const VERBS: Record<Lang, Verb[]> = { spanish: SPANISH, french: FRENCH, german: GERMAN };
