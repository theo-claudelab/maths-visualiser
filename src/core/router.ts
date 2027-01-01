import { say } from '@/core/region';
import type { TopicModule } from './topic';
import { TopicInputError } from './topic';

/** What people add to the name of a thing to ask for more than an article about it. */
const TAIL = /^ (?:timeline|diagram|quotes|characters|summary|checker|calculator|vs|or|in)\b/i;
/**
 * Whether this is on its way to being one of the examples, so there's no point looking it up yet: "phonetic al",
 * "SOS in". A whole word is fair enough ("heart"), and so is a thing that could be the end of it ("plant cell").
 */
const openings = new WeakMap<TopicModule[], string[]>();
function halfway(input: string, topics: TopicModule[]): boolean {
  let all = openings.get(topics);
  if (!all) openings.set(topics, (all = topics.filter((t) => t.id !== 'lookup').flatMap((t) => t.examples.map((e) => e.input.toLowerCase()))));
  const s = input.trimStart().toLowerCase();
  return all.some((e) => {
    if (e.length <= s.length || !e.startsWith(s)) return false;
    if (/\b(?:in|of|the|an?|for|to|on|vs|at|and|is|are|what|who|when|how)\s*$/.test(s)) return true;
    const rest = e.slice(s.trimEnd().length);
    return !(/^s?[^\p{L}\d]/u.test(rest) && /[\p{L}\d]$/u.test(s.trim()) && (!/\s/.test(s.trim()) || TAIL.test(rest)));
  });
}

export type Route =
  | { kind: 'empty' }
  | { kind: 'match'; module: TopicModule; problem: unknown; badge: string; question: string }
  | { kind: 'error'; message: string; module?: TopicModule };

/** Ask each topic, in order, whether it recognises the input. */
export function route(input: string, topics: TopicModule[]): Route {
  if (!input.trim()) return { kind: 'empty' };
  let firstError: Route | null = null;
  for (const module of topics) {
    try {
      const r = module.recognise(input);
      if (r && !(module.id === 'lookup' && halfway(input, topics))) return { kind: 'match', module, problem: r.problem, badge: say(r.badge ?? module.name), question: input };
    } catch (e) {
      // Half-typed questions reach odd places ("… ÷ 0" on the way to "÷ 0.48"). A solver that can't cope
      // must never take the page down with it.
      const message = e instanceof TopicInputError ? e.message : e instanceof RangeError && /zero/i.test(e.message) ? "You can't divide by 0." : "I can't work that one out.";
      firstError ??= { kind: 'error', message: say(message), module };
    }
  }
  if (firstError?.kind === 'error' && firstError.module?.id === 'linear') firstError.message = say(inWords(input, topics) ?? firstError.message);
  return firstError ?? { kind: 'error', message: say("I don't recognize that yet. Try one of the examples.") };
}

/** Better than being told off about a missing sign, when what's typed is a sentence rather than a sum. */
function inWords(input: string, topics: TopicModule[]): string | null {
  const s = input.trim().replace(/[?.!]+$/, '');
  if (/^(?:solve|simplify|expand|factor(?:ise|ize)?|calculate|convert|find|work out|estimate|round|rearrange|differentiate|integrate|graph|plot|share)$/i.test(s)) {
    const verb = s.toLowerCase().replace(/^factori[sz]e$/, 'factor');
    const like = verb === 'solve' ? '3x − 5 = 10' : topics.flatMap((t) => t.examples).find((e) => e.input.toLowerCase().startsWith(`${verb} `))?.input;
    return `${s[0].toUpperCase()}${s.slice(1).toLowerCase()} what? Add the rest${like ? `, like “${like}”` : ''}.`;
  }
  const rest = s.replace(/^(?:solve|simplify|expand|factor(?:ise|ize)?|calculate|find|work out)\b/i, '');
  if (/^solve\b/i.test(s) && !/[=<>≤≥]/.test(s) && /[a-z\d]/i.test(rest) && !/[a-z]{3,}/i.test(rest)) return 'Add a sign: =, <, >, ≤ or ≥.';
  return /[a-z]{4,}/i.test(rest.replace(/\b(?:sqrt|asin|acos|atan|sinh|cosh|tanh)\b/gi, '')) ? "I can't answer that one yet. Try wording it like one of the examples." : null;
}
