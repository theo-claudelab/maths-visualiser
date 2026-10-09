import { MAX_BRANCHES } from './tree';
import type { TreeInput } from './tree';

/**
 * A best-effort reader for Sparx-style frequency tree questions, e.g.
 * "120 people were asked if they like tea or coffee. 70 of the people were
 * male. 40 of the males like tea. 35 of the females like coffee."
 * Any number of categories works: "walk, bus or car".
 *
 * It fills what it understands; the tree stays editable so anything it
 * misreads can be fixed by hand.
 */
const NUMBER = String.raw`(\d+(?:\.\d+)?\s*%|\d+\s*\/\s*\d+|\d+|half|a third|a quarter|three quarters|two thirds)`;
const WORD_VALUES: Record<string, string> = { half: '1/2', 'a third': '1/3', 'a quarter': '1/4', 'three quarters': '3/4', 'two thirds': '2/3' };

const FILLER = new Set([
  'like', 'likes', 'liked', 'love', 'loves', 'prefer', 'prefers', 'preferred', 'take', 'takes', 'took', 'go', 'goes', 'went', 'by', 'to',
  'the', 'a', 'an', 'in', 'on', 'at', 'chose', 'choose', 'chooses', 'said', 'say', 'says', 'are', 'were', 'is', 'was', 'who', 'that',
  'did', 'do', 'does', 'have', 'has', 'had', 'be', 'been', 'they', 'them', 'of', 'school', 'their', 'own', 'for', 'and', 'total',
  'altogether', 'overall', 'people', 'there', 'these', 'those', 'which', 'play', 'plays', 'played', 'own', 'owns', 'got',
]);

/** "males" → "male", "boys" → "boy", "like tea" → "tea", "walk to school" → "walk". */
export function keyOf(phrase: string): string {
  const words = phrase.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w && !FILLER.has(w));
  const w = words[0] ?? phrase.toLowerCase().trim();
  return w
    .replace(/ies$/, 'y')
    .replace(/(s|x|z|ch|sh)es$/, '$1')
    .replace(/([^s])s$/, '$1')
    .replace(/ing$/, '');
}

/** "take the bus" → "bus", "walk to school" → "walk", "like tea" → "tea": the words that name the group. */
const tidyLabel = (phrase: string) => {
  const words = phrase.replace(/[^a-z\s'-]/gi, ' ').split(/\s+/).filter((w) => w && !FILLER.has(w.toLowerCase()));
  return words.length ? words.join(' ') : phrase.trim();
};

export function parseTreeQuestion(text: string): TreeInput | null {
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?;\n])\s*|(?:,\s*and\s+)/)
    .map((s) => s.replace(/[.!?;]+$/, '').trim())
    .filter(Boolean);
  if (!sentences.length) return null;

  const first = new RegExp(String.raw`(\d+)\s+([a-z]+)`, 'i').exec(sentences[0]);
  if (!first) return null;
  const rootNoun = first[2].toLowerCase();
  const levels: string[][] = [[], []];
  const values: Record<string, string> = { root: first[1] };

  // "…tea or coffee…" or "…walk, bus or car…" gives names for a set of branches
  const lists: string[][] = [];
  for (const s of text.replace(/\s+/g, ' ').split(/(?<=[.!?;\n])\s*/)) {
    const m = /((?:\w+\s*,\s*)*\w+(?:\s\w+)?)\s+or\s+(?:by\s+|a\s+|the\s+)?(\w+)/i.exec(s);
    if (m) lists.push([...m[1].split(/\s*,\s*/).map((x) => x.split(' ').pop()!), m[2]]);
  }

  const sameKey = (a: string, b: string) => !!a && !!b && (a === b || a.startsWith(b) || b.startsWith(a));

  /** Find (or add) the category for a phrase at one level of the tree. */
  const slot = (level: number, phrase: string): number | null => {
    const k = keyOf(phrase);
    if (!k) return null;
    const i = levels[level].findIndex((l) => sameKey(keyOf(l), k));
    if (i >= 0) return i;
    if (levels[level].length >= MAX_BRANCHES) return null;
    levels[level].push(tidyLabel(phrase));
    return levels[level].length - 1;
  };

  let facts = 0;
  for (const s of sentences.slice(1)) {
    const numMatch = new RegExp(NUMBER, 'i').exec(s);
    if (!numMatch) continue;
    const raw = numMatch[1].toLowerCase().replace(/\s+/g, '');
    const value = WORD_VALUES[numMatch[1].toLowerCase()] ?? raw;
    const after = s.slice(numMatch.index + numMatch[0].length);
    const inTotal = /\b(in total|altogether|overall|total of)\b/i.test(s);

    const ofMatch = /^\s*of\s+(?:(them|those|these)\b|the\s+([a-z]+))/i.exec(after);
    let parentPhrase: string | null = null;
    let rest = after;
    if (ofMatch) {
      parentPhrase = ofMatch[2] ?? null;
      rest = after.slice(ofMatch[0].length);
      // "of the people who walked" → parent is still the whole group
      if (parentPhrase && /^(who|that)$/i.test(parentPhrase)) parentPhrase = null;
    }
    rest = rest.replace(new RegExp(String.raw`^\s*${rootNoun}\b`, 'i'), '');
    rest = rest.replace(/\b(in total|altogether|overall)\b/gi, '').trim();
    const parentIsRoot = !parentPhrase || sameKey(keyOf(parentPhrase), keyOf(rootNoun)) || /^(them|those|these)$/i.test(parentPhrase);

    if (parentIsRoot) {
      // Either a first-level branch, or (if it names a second-level category) an "in total" fact
      const k = keyOf(rest);
      const leafIdx = levels[1].findIndex((l) => sameKey(keyOf(l), k));
      if (inTotal || leafIdx >= 0) {
        const i = leafIdx >= 0 ? leafIdx : slot(1, rest);
        if (i !== null) {
          values[`t${i}`] = value;
          facts++;
        }
      } else {
        const i = slot(0, rest);
        if (i !== null) {
          values[`${i}`] = value;
          facts++;
        }
      }
    } else {
      const b = slot(0, parentPhrase!);
      const c = slot(1, rest);
      if (b !== null && c !== null) {
        values[`${b}-${c}`] = value;
        facts++;
      }
    }
  }
  if (!facts) return null;

  // Complete each level from an "A, B or C" list that mentions it, or as "not A"
  const used = new Set<string[]>();
  for (const level of [0, 1]) {
    const cats = levels[level];
    const list = lists.find((l) => !used.has(l) && l.some((x) => cats.some((c) => sameKey(keyOf(c), keyOf(x)))));
    if (list) {
      used.add(list);
      for (const x of list) if (!cats.some((c) => sameKey(keyOf(c), keyOf(x))) && cats.length < MAX_BRANCHES) cats.push(x);
    } else if (!cats.length) {
      // e.g. "…like tea or coffee" with no fact naming either yet
      const unused = lists.find((l) => !used.has(l) && !levels.flat().some((c) => l.some((x) => sameKey(keyOf(c), keyOf(x)))));
      if (unused) {
        used.add(unused);
        cats.push(...unused);
      }
    }
    if (cats.length === 1) cats.push(`not ${cats[0]}`);
  }
  if (!levels[0].length) levels[0].push('A', 'B');
  // Nothing about a second split at all: a one-level tree
  const twoLevels = levels[1].length > 0;
  return { root: rootNoun, levels: twoLevels ? levels : [levels[0]], values };
}
