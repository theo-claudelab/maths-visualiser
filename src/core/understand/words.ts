import { CURRENCIES } from '@/topics/currency/logic/currency';

/** Texting, slang and the spellings people reach for, and what they mean. */
const SAID: [RegExp, string][] = [
  [/\b(?:wh?ats|wats|wat's|wut's|wuts)\b/g, "what's"],
  [/\b(?:wat|wut)\b/g, 'what'],
  [/\bhows\b/g, "how's"],
  [/\bwhos\b/g, "who's"],
  [/\bwhens\b/g, "when's"],
  [/\bwheres\b/g, "where's"],
  [/\bhw\b(?= much| many| long)/g, 'how'],
  [/\bu\b(?! ?=)/g, 'you'],
  [/\b(?:tmrw|tmr|tmw|tomoz|tomorow|tommorow|tommorrow|tomorro|2moro|2morrow)\b/g, 'tomorrow'],
  [/\b(?:tdy|2day)\b/g, 'today'],
  [/\b(?:tn|2nite|tonite)\b/g, 'tonight'],
  [/\b(?:rn|right now|at the moment|currently)\b/g, 'now'],
  [/\bgonna\b/g, 'going to'],
  [/\b(?:til|till|untill|unil)\b/g, 'until'],
  [/\b(?:bucks?|dollers?|dollas?)\b/g, 'dollars'],
  [/\bquid\b/g, 'pounds'],
  [/(\d)\s*grand\b/g, '$1k'],
  [/\ba grand\b/g, '1000 dollars'],
  [/\b(?:farenheit|fahrenhiet|farenhite|farhenheit)\b/g, 'fahrenheit'],
  [/\b(?:celcius|celsuis)\b/g, 'celsius'],
  [/(\d)\s*(?:percent|per cent|pct)\b/g, '$1%'],
  [/\bxmas\b/g, 'christmas'],
  [/\bb-?day\b/g, 'birthday'],
];
const LEAD = /^(?:(?:hey|hi|hiya|hello|yo|ok|okay|um+|uh+|so|well|please|pls|plz|bro|dude|quick question|question|lol|asyou)[,:!. ]+|(?:can|could|would|will) (?:you|u|i|we) (?:please |pls |plz )?(?:tell me|show me|help me(?: with| to)?|find(?: out| me)?|give me|work out|figure out|get|see|know|check|calculate|do)? ?|(?:do|does) (?:you|anyone) know |(?:i|we) (?:just )?(?:want(?: to|na)?|wanna|need(?: to)?|have to|would like(?: to)?|'d like(?: to)?) (?:know|find(?: out)?|see|work out|figure out|check|calculate)? ?|i was wondering |i'm wondering |any idea |tell me |show me |give me |find me |help me (?:with|solve|find) |let me (?:know|see) )/;
const TAIL = /[, ]+(?:please|pls|plz|thanks|thank you|thx|ty|lol|lmao|bro|dude|man|asap|for me|real quick|quickly|exactly|roughly|approximately|again|tho|though|you know)$/;

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** "twenty five" → 25, "three hundred" → 300. Words that aren't numbers are left alone. */
export function digits(s: string): string {
  const value = (w: string) => (ONES.includes(w) ? ONES.indexOf(w) : TENS.indexOf(w) > 1 ? TENS.indexOf(w) * 10 : w === 'dozen' ? 12 : null);
  const out: string[] = [];
  let n: number | null = null;
  const flush = () => (n !== null && out.push(String(n)), (n = null));
  for (const w of s.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(?=[a-z])/g, '$1 ').split(' ')) {
    const v = value(w);
    if (v !== null && (n === null || (v < 10 && n % 10 === 0 && n >= 20) || n % 100 === 0)) n = (n ?? 0) + v;
    else if (v !== null) (flush(), (n = v));
    else if (n !== null && w === 'hundred') n *= 100;
    else if (n !== null && w === 'thousand') n *= 1000;
    else if (w === 'half' && out.at(-1) === 'and' && n === null) out.push(w);
    else (flush(), out.push(w));
  }
  flush();
  return out.join(' ');
}

/** What was typed, without the chat around it: "hey can u tell me whats 15% of 80 pls" → "what's 15% of 80". */
export function plain(input: string): string {
  let s = input.replace(/[’‘]/g, "'").replace(/\p{Extended_Pictographic}|\uFE0F/gu, ' ').replace(/([?!.,])\1+/g, '$1').replace(/\s+/g, ' ').trim().toLowerCase();
  for (const [re, to] of SAID) s = s.replace(re, to);
  for (let i = 0; i < 4; i++) s = s.replace(LEAD, '').trim();
  s = s.replace(/[?!.\s]+$/, '');
  for (let i = 0; i < 3; i++) s = s.replace(TAIL, '');
  return s.trim();
}

/** Countries by their money, for "20 dollars in mexico". */
const MONEY: Record<string, string> = {
  EUR: 'france,germany,spain,italy,ireland,portugal,greece,netherlands,holland,belgium,austria,finland,europe,croatia,malta,cyprus,estonia,latvia,lithuania,slovakia,slovenia,luxembourg,paris,berlin,rome,madrid,barcelona,amsterdam,dublin,lisbon',
  GBP: 'uk,the uk,england,britain,great britain,united kingdom,scotland,wales,london',
  USD: 'usa,the usa,us,the us,america,united states,the united states,the states,ecuador,puerto rico,new york',
  JPY: 'japan,tokyo', AUD: 'australia,sydney', CAD: 'canada,toronto', CHF: 'switzerland', CNY: 'china', INR: 'india', NZD: 'new zealand', SEK: 'sweden', NOK: 'norway', DKK: 'denmark',
  PLN: 'poland', CZK: 'czechia,czech republic,the czech republic,prague', HUF: 'hungary', RON: 'romania', TRY: 'turkey', ILS: 'israel', ZAR: 'south africa', BRL: 'brazil', MXN: 'mexico,cancun,mexico city',
  SGD: 'singapore', HKD: 'hong kong', KRW: 'south korea,korea', THB: 'thailand', MYR: 'malaysia', IDR: 'indonesia,bali', PHP: 'philippines,the philippines', ISK: 'iceland',
};
const SPENT = new Map(Object.entries(MONEY).flatMap(([code, where]) => where.split(',').map((w) => [w, code] as const)));

type Rule = [RegExp, (m: RegExpExecArray) => string | string[] | null];
const DAY = '(today|tonight|tomorrow|this weekend|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)';
const when = (d?: string) => (d ? ` ${d.replace(/^(?:on|this) (?=\w+day$)/, '').replace('tonight', 'today')}` : '');
/** Ways of asking that mean the same as one of the questions the box already answers. */
const RULES: Rule[] = [
  // Tips, in any order
  [/\b(?:tip|gratuity)\b/, ({ input: s }) => {
    const pct = /(\d+(?:\.\d+)?) ?%/.exec(s)?.[1];
    const rest = s.replace(/\d+(?:\.\d+)? ?%/, ' ');
    const people = /(?:between|by|among|with|split|for) (\d{1,2})\b|(\d{1,2}) (?:ways|people|friends|of us)/.exec(rest);
    const amount = /[£$€]?(\d+(?:\.\d+)?)/.exec(people ? rest.replace(people[0], ' ') : rest)?.[1];
    return amount ? `${pct ?? 20}% tip on ${/€/.test(s) ? '€' : /£|pound/.test(s) ? '£' : '$'}${amount}${people ? ` between ${people[1] ?? people[2]}` : ''}` : null;
  }],
  [/^(?:split|divide) ([£$€])?(\d[\d.,]*)(?: dollars| pounds| euros)?(?: bill)? (?:between |among |by |with )?(\d{1,2})\b/, (m) => `split ${m[1] ?? '$'}${m[2]} between ${m[3]}`],
  // Money abroad
  [/^(?:how (?:much|many) (?:is|are|would|does)?|what(?:'s| is| are| would)|convert)? ?([£$€¥]?[\d.,]+k?(?: ?[a-z]+){0,3}) (?:be )?(?:worth )?(?:in|to) ([a-z ]+?)(?: (?:money|currency|worth))?$/, ({ 1: amount, 2: place }) => (SPENT.has(place) && /[£$€¥]|[a-z]/.test(amount) ? `${amount} to ${SPENT.get(place)}` : null)],
  [/^(?:how much is |convert )?([£$€¥]?[\d.,]+k?(?: ?[a-z]+)?) (?:into|in|to) ([a-z]+) (?:money|currency|dollars|pesos|pounds)$/, ({ 1: a, 2: p }) => [...Object.entries(CURRENCIES)].flatMap(([code, [name]]) => (name.toLowerCase().startsWith(p) ? `${a} to ${code}` : []))],
  // Weather
  [new RegExp(`^(?:is it |will it |does it |it's )?(?:going to |gonna |supposed to )?(?:be )?(?:rain(?:ing|y)?|snow(?:ing|y)?|sunny|cold|hot|warm|windy|nice(?: out(?:side)?)?)(?: ${DAY})?(?: (?:in|at) ([a-z .'-]+?))?(?: ${DAY})?$`), (m) => `weather${m[2] ? ` in ${m[2]}` : ''}${when(m[1] ?? m[3])}`],
  [new RegExp(`^(?:how|what)(?:'s| is| will)?(?: the)? (?:temp(?:erature)?|weather|hot|cold|warm|it)?(?: (?:is it|going to be|be|look(?:ing)?|like|outside|out))*(?: ${DAY})?(?: (?:in|at) ([a-z .'-]+?))?(?: (?:like|looking|going to be))*(?: ${DAY})?(?: now)?$`), (m) => (/temp|weather|hot|cold|warm|outside/.test(m[0]) ? `weather${m[2] ? ` in ${m[2]}` : ''}${when(m[1] ?? m[3])}` : null)],
  [new RegExp(`\\b(?:umbrella|jacket|raincoat|coat|sunscreen)\\b.*?(?: ${DAY})?(?: in ([a-z .'-]+?))?(?: ${DAY})?$`), (m) => (/^(?:do|should|will) (?:i|we)/.test(m.input) ? `weather${m[2] ? ` in ${m[2]}` : ''}${when(m[1] ?? m[3])}` : null)],
  [/^(?:the )?temp(?:erature)?(?: (?:in|at))? ([a-z .'-]+)$/, (m) => `weather in ${m[1]}`],
  // The time
  [/^(?:what(?:'s| is)? )?(?:the )?(?:time|hour|how late)(?: is it| it is)?(?: now)? (?:in|at|over in) ([a-z .'-]+?)(?: now)?$/, (m) => `time in ${m[1]}`],
  // Counting down
  [/^(?:how (?:many|much|long)(?: more)?|what(?:'s| is) the) ?(?:days?|sleeps|weeks?|time|countdown)?(?: (?:is|are|have|do|left|we|it|there|got))* (?:until|to|before) (?:it's |it is )?(.+)$/, (m) => `days until ${m[1]}`],
  [/^(?:when|what (?:day|date))(?:'s| is| does)? (.+?)(?: (?:this|next) year| start| fall on| on)?$/, (m) => [`when is ${m[1]}`, `days until ${m[1]}`, m[1]]],
  // Measures
  [/^how (?:many|much) ([a-z ]+?) (?:are |is |does |do )?(?:there )?(?:in|make|equals?|is) (?:an? |one )?([\d.,/]+ ?)?([a-z ]+)$/, (m) => `${(m[2] ?? '1').trim()} ${m[3]} in ${m[1]}`],
  [/^(?:what(?:'s| is)|convert|how much is) ([\d.,]+ ?[a-z°]+(?: [a-z]+)?) (?:in|to|into|as) (.+)$/, (m) => `${m[1]} in ${m[2]}`],
  [/^how (?:tall|long|far|heavy|big|hot|cold|wide|high|fast|much) (?:is|are) ([\d.,]+ ?[a-z°]+(?: [a-z]+)?) (?:in|to) (.+)$/, (m) => `${m[1]} in ${m[2]}`],
  // Words
  [/^(?:what does|what do|wtf does) (.+?) (?:mean|stand for)$/, (m) => `define ${m[1]}`],
  [/^(?:what(?:'s| is) )?(?:the )?(?:meaning|definition) (?:of|for) (.+)$/, (m) => `define ${m[1]}`],
  [/^how (?:do|would|can) (?:you|i|we) (?:say|write|spell) (.+) in ([a-z]+)$/, (m) => [`${m[1]} in ${m[2]}`, `translate ${m[1]} to ${m[2]}`]],
  // Timers
  [/^(?:set|start|put on|make)(?: me)? (?:an? |the )?(?:timer|alarm|countdown) (?:for|of|to) (.+)$/, (m) => `timer ${m[1]}`],
  [/^(?:remind me|wake me(?: up)?) in (.+?)(?: to .+)?$/, (m) => `timer ${m[1]}`],
  // Sums
  [/^(?:what(?:'s| is) )?(?:the )?(?:sq(?:ua|au|a|u)re|sqrt) ?(?:root)? (?:of )?(\d[\d.]*)$/, (m) => [`√${m[1]}`, `sqrt(${m[1]})`]],
  [/^(?:what(?:'s| is) )?(?:the )?cube root (?:of )?(\d[\d.]*)$/, (m) => [`∛${m[1]}`, `cbrt(${m[1]})`, `${m[1]}^(1/3)`]],
  [/^what number is ([ivxlcdm]+)$/, (m) => m[1].toUpperCase()],
  [/^(?:how old (?:is|are|would|am)|what age).*?\bborn (?:in|on) (.+?)(?: be)?$/, (m) => [`born ${m[1]}`, `age born ${m[1]}`]],
  [/^(?:solve|find|work out)(?: for)? [a-z](?: in| if| when| where| given)?:? (.+)$/, (m) => m[1]],
  [/^what(?:'s| is) [a-z] (?:if|when|in) (.+)$/, (m) => m[1]],
  [/\d/, ({ input: s }) => {
    const sum = s.replace(/^(?:what(?:'s| is|'re| are)|how much is|calculate|do) /, '').replace(/ ?\b(?:plus|add|added to)\b ?/g, ' + ').replace(/ ?\b(?:minus|take away|subtract)\b ?/g, ' - ').replace(/ ?\b(?:times|multiplied by|multiply by)\b ?/g, ' × ').replace(/ ?\b(?:divided by|divide by|over)\b ?/g, ' ÷ ').replace(/\b(?:squared)\b/g, '²').replace(/ ²/g, '²');
    return sum === s ? null : sum;
  }],
  [/^(\d+(?:\.\d+)?) ?% off (?:of )?(?:an? )?[$£€]?(\d+(?:\.\d+)?)(?: dollars?)?$/, (m) => [`${m[1]}% off $${m[2]}`, `decrease $${m[2]} by ${m[1]}%`]],
  [/^(?:what(?:'s| is) )?(\d+(?:\.\d+)?) ?% of (.+)$/, (m) => `${m[1]}% of ${m[2]}`],
  // Anything else that only needed its question words taken off
  [/^(?:what(?:'s| is| are| was)|who(?:'s| is)|how(?:'s| is| much is| much are)|when(?:'s| is)|where(?:'s| is)) (?:an? |the )?(.+)$/, (m) => m[1]],
];
/** A question about the world ("who won the 1966 world cup"), to look up when nothing else answers it. */
export const wonders = (s: string) => /^(?:who|whom|whose|when|where|why|which)\b(?: \S+){2,}$/.test(s) && !/[=<>+×÷^]/.test(s);
/** Other ways of putting it, likeliest first. */
export const reword = (s: string): string[] =>
  RULES.flatMap(([re, make]) => {
    const m = re.exec(s);
    return m ? make(m) ?? [] : [];
  });
