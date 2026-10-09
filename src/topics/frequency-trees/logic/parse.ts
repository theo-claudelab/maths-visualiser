import type { NodeId, TreeInput } from './tree';

/**
 * A best-effort reader for Sparx-style frequency tree questions, e.g.
 * "120 people were asked if they like tea or coffee. 70 of the people were
 * male. 40 of the males like tea. 35 of the females like coffee."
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

const tidyLabel = (phrase: string) =>
  phrase
    .trim()
    .replace(/^(are|were|is|was|who|that|said they|said|say|went|go|goes)\s+/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[,]+$/, '')
    .trim();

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
  const labels = { root: rootNoun, b0: '', b1: '', c0: '', c1: '' };
  const values: Partial<Record<NodeId, string>> = { root: first[1] };

  // "…tea or coffee…" gives names for a pair of branches
  const pairs: [string, string][] = [];
  for (const s of sentences) {
    const m = /(\w+(?:\s\w+)?)\s+or\s+(?:by\s+|a\s+|the\s+)?(\w+)/i.exec(s);
    if (m) pairs.push([m[1].split(' ').pop()!, m[2]]);
  }

  const branchKeys = () => [labels.b0, labels.b1].map(keyOf);
  const leafKeys = () => [labels.c0, labels.c1].map(keyOf);
  const sameKey = (a: string, b: string) => !!a && !!b && (a === b || a.startsWith(b) || b.startsWith(a));

  /** Find (or claim) the slot for a label at one level of the tree. */
  const slot = (level: 'b' | 'c', phrase: string): 0 | 1 | null => {
    const k = keyOf(phrase);
    if (!k) return null;
    const keys = level === 'b' ? branchKeys() : leafKeys();
    for (const i of [0, 1] as const) if (sameKey(keys[i], k)) return i;
    // Not seen yet: does an "A or B" pair tell us which slot it belongs in?
    const free = keys[0] ? (keys[1] ? null : 1) : 0;
    if (free === null) return null;
    const label = tidyLabel(phrase);
    if (level === 'b') labels[`b${free}`] = label;
    else labels[`c${free}`] = label;
    return free;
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
      // Either a first-level branch, or (if it names a leaf) an "in total" fact
      const k = keyOf(rest);
      const leafIdx = leafKeys().findIndex((lk) => sameKey(lk, k));
      if (inTotal || leafIdx >= 0) {
        const i = leafIdx >= 0 ? leafIdx : slot('c', rest);
        if (i !== null) {
          values[`t${i}` as NodeId] = value;
          facts++;
        }
      } else {
        const i = slot('b', rest);
        if (i !== null) {
          values[`b${i}` as NodeId] = value;
          facts++;
        }
      }
    } else {
      const b = slot('b', parentPhrase!);
      const c = slot('c', rest);
      if (b !== null && c !== null) {
        values[`b${b}c${c}` as NodeId] = value;
        facts++;
      }
    }
  }

  // Name any missing sibling from an "A or B" phrase, or as "not A"
  for (const level of ['b', 'c'] as const) {
    const [l0, l1] = level === 'b' ? [labels.b0, labels.b1] : [labels.c0, labels.c1];
    if (l0 && l1) continue;
    const known = l0 || l1;
    const pair = pairs.find(([x, y]) => sameKey(keyOf(x), keyOf(known)) || sameKey(keyOf(y), keyOf(known)));
    let other = '';
    if (pair) other = sameKey(keyOf(pair[0]), keyOf(known)) ? pair[1] : pair[0];
    else if (!known && pairs.length) {
      // e.g. "…like tea or coffee" with no fact naming either yet
      const unused = pairs.find(([x, y]) => ![labels.b0, labels.b1, labels.c0, labels.c1].some((lb) => sameKey(keyOf(lb), keyOf(x)) || sameKey(keyOf(lb), keyOf(y))));
      if (unused) {
        if (level === 'b') [labels.b0, labels.b1] = unused;
        else [labels.c0, labels.c1] = unused;
        continue;
      }
    }
    const fallback = known ? other || `not ${known}` : level === 'b' ? 'A' : 'X';
    if (level === 'b') {
      if (!labels.b0) labels.b0 = known ? fallback : 'A';
      if (!labels.b1) labels.b1 = known ? fallback : 'B';
    } else {
      if (!labels.c0) labels.c0 = known ? fallback : 'X';
      if (!labels.c1) labels.c1 = known ? fallback : 'Y';
    }
  }

  return facts ? { labels, values } : null;
}
