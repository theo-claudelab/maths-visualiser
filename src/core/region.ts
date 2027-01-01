/**
 * American or British: spellings, units, dates, holidays, and what things are called in class. Everything in
 * the code is written the American way, and `say` turns it British on its way to the screen. Questions are
 * understood either way whichever is chosen.
 *
 * It's fixed while the page is open, so it can be used anywhere without anything having to listen for it:
 * switching starts the page again.
 */
export type Region = 'us' | 'uk';

function chosen(): Region {
  try {
    const kept = localStorage.getItem('region');
    if (kept === 'us' || kept === 'uk') return kept;
  } catch {
    /* storage unavailable: go by the browser */
  }
  return typeof navigator !== 'undefined' && /^en-(?:GB|IE|AU|NZ|ZA|IN)\b/i.test(navigator.language ?? '') ? 'uk' : 'us';
}
export const region: Region = chosen();
export const uk = region === 'uk';
/** For dates and numbers. */
export const LOCALE = uk ? 'en-GB' : 'en-US';
/** Whichever of the two applies. */
export const by = <T, U = T>(us: T, british: U): T | U => (uk ? british : us);

export function setRegion(r: Region) {
  try {
    localStorage.setItem('region', r);
  } catch {
    return; // it couldn't be remembered past the restart
  }
  sessionStorage.setItem('flip', '1');
  // The copy of the page that's kept here will do (src/sw.js), so there's no waiting for the internet
  const url = new URL(location.href);
  url.hash = '';
  url.searchParams.set('again', '1');
  location.replace(url);
}

/** `was` with the capitals of `like`: Color → Colour, GCF → HCF. */
const cased = (like: string, word: string) => (like.length > 1 && like === like.toUpperCase() ? word.toUpperCase() : like[0] === like[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word);

const NOT_VERB = '(?<!\\b(?:common|a|an|the|each|this|that|same|simple|one|scale|every|prime|whole|which|squared|is|two|other|repeated) )';
/** American on the left, British on the right, longest wording first. Matched as whole words, in any case. */
const WORDS: [string, string][] = [
  // What things are called in math
  ['Derivatives', 'Differentiation'],
  ['Integrals', 'Integration'],
  ['the greatest common factor', 'the highest common factor'],
  ['greatest common factor', 'highest common factor'],
  ['least common multiple', 'lowest common multiple'],
  ['GCF', 'HCF'],
  ['first parentheses', 'first bracket'],
  ['sets of parentheses', 'brackets'],
  ['outside parentheses', 'outside a bracket'],
  ['squaring parentheses', 'squaring a bracket'],
  ['its own parentheses', 'its own bracket'],
  ['parentheses', 'brackets'],
  ['parenthesis', 'bracket'],
  ['squared binomial', 'squared bracket'],
  ['PEMDAS', 'BIDMAS'],
  ['in standard notation', 'as an ordinary number'],
  ['scientific notation', 'standard form'],
  ['the pythagorean theorem', "Pythagoras' theorem"],
  ['pythagorean theorem', 'Pythagoras'],
  ['a system of equations needs', 'simultaneous equations need'],
  ['a system of equations', 'simultaneous equations'],
  ['systems of equations', 'simultaneous equations'],
  ['system ·', 'simultaneous ·'],
  ['a right triangle', 'a right-angled triangle'],
  ['right triangle', 'right-angled triangle'],
  ['rectangular prism', 'cuboid'],
  ['trapezoid', 'trapezium'],
  ['slopes', 'gradients'],
  ['slope', 'gradient'],
  ['radicals', 'surds'],
  ['radical', 'surd'],
  ['solve for a letter', 'change the subject'],
  ['high school course', 'GCSE course'],
  ['factored', 'factorised'],
  ['factoring', 'factorising'],
  ['formulas', 'formulae'],
  ['antiderivative', 'integral'],
  // Physics, chemistry, computing
  ['torque', 'moment'],
  ['stoichiometry', 'reacting masses'],
  ['aluminum', 'aluminium'],
  ['hemoglobin', 'haemoglobin'],
  ['cesium', 'caesium'],
  // Spellings
  ['colored', 'coloured'],
  ['colors', 'colours'],
  ['color', 'colour'],
  ['math', 'maths'],
  ['rationalizing', 'rationalising'],
  ['rationalize', 'rationalise'],
  ['recognize', 'recognise'],
  ['recognized', 'recognised'],
  ['memorize', 'memorise'],
  ['organize', 'organise'],
  ['organized', 'organised'],
  ['labeled', 'labelled'],
  ['traveled', 'travelled'],
  ['traveling', 'travelling'],
  ['canceled', 'cancelled'],
  ['canceling', 'cancelling'],
  ['center', 'centre'],
  ['centered', 'centred'],
  ['gray', 'grey'],
  ['favorite', 'favourite'],
  ['neighbor', 'neighbour'],
  ['neighbors', 'neighbours'],
  ['neighboring', 'neighbouring'],
  ['behavior', 'behaviour'],
  ['honor', 'honour'],
  ['humor', 'humour'],
  ['pearl harbor', 'Pearl Harbor'],
  ['harbor', 'harbour'],
  ['criticize', 'criticise'],
  ['satirizes', 'satirises'],
  ['epicenter', 'epicentre'],
  ['urbanization', 'urbanisation'],
  ['labor day', 'Labor Day'],
  ['neutralization', 'neutralisation'],
  ['use a period', 'use a full stop'],
  ['factor out', 'take out'],
  ['labor', 'labour'],
  ['defense', 'defence'],
  ['forever', 'for ever'],
  ['theater', 'theatre'],
  ['fiber', 'fibre'],
  ['catalog', 'catalogue'],
  ['dialog', 'dialogue'],
  ['mom', 'mum'],
  ['nearest cent', 'nearest penny'],
  ['meters', 'metres'],
  ['meter', 'metre'],
  ['kilometers', 'kilometres'],
  ['kilometer', 'kilometre'],
  ['centimeters', 'centimetres'],
  ['centimeter', 'centimetre'],
  ['millimeters', 'millimetres'],
  ['millimeter', 'millimetre'],
  ['liters', 'litres'],
  ['liter', 'litre'],
  ['milliliters', 'millilitres'],
  ['milliliter', 'millilitre'],
  ['metric ton', 'tonne'],
];
const TO_BRITISH = new Map(WORDS.map(([a, b]) => [a.toLowerCase(), b]));
const AMERICAN = new RegExp(`(?<![\\w\\\\])(?:${WORDS.map(([a]) => a.replace(/ /g, '\\s+')).join('|')})(?![\\w])`, 'gi');
/** To factor is to factorise, but a factor is still a factor. */
const FACTOR = new RegExp(`${NOT_VERB}\\bfactor\\b(?!\\s+(?:theorem|tree|pairs?|of|is|and|that|on|equal|or|gives|\\$?=|,)|[.,)] ?\\$)`, 'gi');
/** To practice is to practise. */
const PRACTICE = /(?<=\b(?:to|not|then|and|you|can|or) )practice\b|^practice\b(?= \S)/gi;

export function british(text: string): string {
  return text
    .replace(AMERICAN, (w) => {
      const b = TO_BRITISH.get(w.toLowerCase().replace(/\s+/g, ' '))!;
      // Names keep their capital wherever they are
      return /^[A-Z][a-z]/.test(b) || /^[A-Z]+$/.test(b) ? (w === w.toLowerCase() && /^[A-Z]+$/.test(b) ? b.toLowerCase() : b) : cased(w, b);
    })
    .replace(FACTOR, (w) => cased(w, 'factorise'))
    .replace(PRACTICE, (w) => cased(w, 'practise'));
}
/** Text on its way to the screen, in the spelling that's been chosen. */
export const say = (text: string): string => (uk ? british(text) : text);
/** The words inside a piece of LaTeX. */
export const sayTex = (tex: string): string => (uk && tex.includes('\\text') ? tex.replace(/\\text\{([^{}]*)\}/g, (_, t: string) => `\\text{${british(t)}}`) : tex);

const MONTH = '(January|February|March|April|May|June|July|August|September|October|November|December)';
/** Questions where Britain would ask something else, rather than the same thing in other words. */
const INSTEAD: Record<string, string> = {
  '150 lb in kg': '11 stone in kg',
  'how many cups in a liter': 'how many pints in a litre',
  'when does daylight saving time end': 'when do the clocks go back',
  'federal holidays': 'bank holidays',
  'next holiday': 'next bank holiday',
  'holidays 2027': 'bank holidays 2027 in Scotland',
  '20% tip on $42.50': '10% tip on £42.50',
  'mortgage $400000 at 6.5% for 30 years': 'mortgage £250000 at 4.5% for 25 years',
  '£20 in dollars': '$20 in pounds',
  '$1 to euros': '£1 to euros',
  'USD to MXN': 'GBP to USD',
  'qr code nasa.gov': 'qr code bbc.co.uk',
  'voltage 120 V, current 10 A, find the power': 'voltage 230 V, current 10 A, find the power',
  'capital of Texas': 'capital of Wales',
  'when did the civil war begin': 'when was the battle of hastings',
  'what year was the boston tea party': 'when was the great fire of london',
  'when was brown v board': 'when was magna carta sealed',
  'weather in Boston': 'weather in Leeds',
};
/** An example question, as someone British would type it. */
export function britishQuestion(q: string): string {
  if (INSTEAD[q]) return INSTEAD[q];
  const subject = /^solve (.+=.+) for ([a-zA-Z])$/.exec(q);
  if (subject) return `make ${subject[2]} the subject of ${british(subject[1]).replace('mx + b', 'mx + c')}`;
  return british(q.replace(/(?<![A-Za-z])\$(?=\d)/g, '£').replace(new RegExp(`${MONTH} (\\d{1,2})(?:, (\\d{4}))?(?!\\d)`, 'g'), (_, m: string, d: string, y?: string) => `${d} ${m}${y ? ` ${y}` : ''}`))
    .replace(/^pythagoras$/i, 'pythagoras')
    .replace(/^Pythagoras(?= )/, 'pythagoras');
}
export const sayQuestion = (q: string): string => (uk ? britishQuestion(q) : q);
