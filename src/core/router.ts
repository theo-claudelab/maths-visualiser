import type { TopicModule } from './topic';
import { TopicInputError } from './topic';

export type Route =
  | { kind: 'empty' }
  | { kind: 'match'; module: TopicModule; problem: unknown; badge: string }
  | { kind: 'error'; message: string; module?: TopicModule };

/** Ask each topic, in order, whether it recognises the input. */
export function route(input: string, topics: TopicModule[]): Route {
  if (!input.trim()) return { kind: 'empty' };
  let firstError: Route | null = null;
  for (const module of topics) {
    try {
      const r = module.recognise(input);
      if (r) return { kind: 'match', module, problem: r.problem, badge: r.badge ?? module.name };
    } catch (e) {
      if (!(e instanceof TopicInputError)) throw e;
      firstError ??= { kind: 'error', message: e.message, module };
    }
  }
  return firstError ?? { kind: 'error', message: "I don't recognise that yet. Try one of the examples." };
}
