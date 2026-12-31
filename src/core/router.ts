import { say } from '@/core/region';
import type { TopicModule } from './topic';
import { TopicInputError } from './topic';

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
      if (r) return { kind: 'match', module, problem: r.problem, badge: say(r.badge ?? module.name), question: input };
    } catch (e) {
      // Half-typed questions reach odd places ("… ÷ 0" on the way to "÷ 0.48"). A solver that can't cope
      // must never take the page down with it.
      const message = e instanceof TopicInputError ? e.message : e instanceof RangeError && /zero/i.test(e.message) ? "You can't divide by 0." : "I can't work that one out.";
      firstError ??= { kind: 'error', message: say(message), module };
    }
  }
  return firstError ?? { kind: 'error', message: say("I don't recognize that yet. Try one of the examples.") };
}
