import { route } from '../router';
import type { TopicModule } from '../topic';
import { followsOn, followUp } from './followUp';
import { nearly, respell } from './spelling';
import { digits, plain, reword, wonders } from './words';

export { followsOn, maybeFollowsOn } from './followUp';

/** A question read as something other than exactly what was typed. */
export interface Reading {
  question: string;
  /** Whether it was filled in from the question before. */
  followUp: boolean;
}

/**
 * What a question that isn't understood as it stands most likely means: a follow-up to the one before, chat and
 * slang taken out, another way of putting it, or a typo put right. Each guess only counts if one of the
 * topics can really answer it, so this never turns something to look up into nonsense.
 */
export function understand(input: string, before: string | null, topics: TopicModule[]): Reading | null {
  if (input.length > 200 || input.trim().length < 3) return null;
  const part = followsOn(input);
  if (part) {
    const q = before && followUp(part, before, topics);
    if (q) return { question: q, followUp: true };
  }
  const asked = route(input, topics);
  if (asked.kind === 'match' && asked.module.id !== 'lookup') return null;
  const start = plain(part ?? input);
  const tried = new Set([input.trim().toLowerCase()]);
  let look: string | null = null;
  let respelled = false;
  const answers = (q: string) => {
    if (tried.has(q) || !q) return false;
    tried.add(q);
    const r = route(q, topics);
    if (r.kind !== 'match') return false;
    if (r.module.id !== 'lookup') return true;
    if (!respelled) look ??= q;
    return false;
  };
  const ways = (s: string) => [s, ...reword(s), digits(s), ...reword(digits(s))];
  // Names are spelled however they like: a word on its own with a capital isn't a typo
  const named = /^\p{Lu}\S*$/u.test(input.trim());
  // A slip away from the whole of an example is as good as sure
  const meant = named ? null : nearly(start, topics);
  if (meant && answers(meant)) return { question: meant, followUp: false };
  for (const q of ways(start)) if (answers(q)) return { question: q, followUp: false };
  respelled = true;
  for (const s of named ? [] : respell(start, topics)) for (const q of ways(s)) if (answers(q)) return { question: q, followUp: false };
  // Nothing answers it, but without the chat around it there may be something to look up
  if (asked.kind === 'error' && !look && wonders(start)) look = `search for ${start}`;
  return asked.kind === 'error' && look ? { question: look, followUp: false } : null;
}
