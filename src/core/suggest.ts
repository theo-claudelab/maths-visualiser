import type { TopicModule } from './topic';

/** Examples that could finish what's being typed: ones that start with it first, then ones with a word that does. */
export function suggest(input: string, topics: TopicModule[], count = 4): string[] {
  const text = input.trim().toLowerCase();
  if (!text) return [];
  const starts: string[] = [];
  const within: string[] = [];
  for (const t of topics)
    for (const { input: ex } of t.examples) {
      const e = ex.toLowerCase();
      if (e === text) continue;
      if (e.startsWith(text)) starts.push(ex);
      else if (text.length >= 3 && e.includes(` ${text}`)) within.push(ex);
    }
  return [...starts, ...within].slice(0, count);
}
