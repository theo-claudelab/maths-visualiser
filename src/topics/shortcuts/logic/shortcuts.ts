import { storedList } from '@/core/stored';

/** A word of your own, and what it brings up: questions, and links to other sites. */
export interface Shortcut { word: string; does: string[] }
export const shortcuts = storedList<Shortcut>('shortcuts', []);
const key = (s: string) => s.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
export const findShortcut = (s: string, all = shortcuts.get()) => all.find((x) => key(x.word) === key(s));

/** Set by the list of topics, which can't be asked for from here without going round in a circle. */
let reads: (q: string) => boolean = () => false;
export const teachReads = (f: (q: string) => boolean) => void (reads = f);
export const isLink = (s: string) => /^https?:\/\/[^\s.]+\.[^\s]+$|^(?:www\.)?[a-z\d-]+(?:\.[a-z\d-]+)*\.(?:com|org|net|edu|gov|io|app|dev|tv|co|me|us|uk)(?:\/\S*)?$/i.test(s.trim());
export const linkOf = (s: string) => (/^https?:/i.test(s.trim()) ? s.trim() : `https://${s.trim()}`);

/** "45 minute timer + news then https://…": split wherever both sides still make sense by themselves. */
export function steps(text: string): string[] {
  const good = (s: string) => isLink(s) || reads(s);
  const parts = text.split(/\s*(?:\n|;)\s*/).filter(Boolean);
  return parts.flatMap((p) => {
    for (const by of [/\s*,?\s+(?:and then|then)\s+/i, /\s+\+\s+|\s*,\s+/, /\s+(?:and|plus)\s+/i]) {
      const some = p.split(by).map((x) => x.trim()).filter(Boolean);
      if (some.length > 1 && some.every(good)) return some;
    }
    return [p.trim()];
  }).slice(0, 6);
}

export type ShortcutQuery = { kind: 'run'; word: string; does: string[] } | { kind: 'list' } | { kind: 'teach'; word: string; does: string[] };
export function readShortcut(input: string): ShortcutQuery | null {
  const mine = findShortcut(input);
  if (mine) return { kind: 'run', ...mine };
  const s = input.trim().replace(/\s+/g, ' ').replace(/’/g, "'");
  if (/^(?:my |new |add a |make a |create a |edit )?shortcuts?[?!.]*$/i.test(s)) return { kind: 'list' };
  const said =
    /^(?:(?:new |add |make |create )?(?:a )?shortcut:?|teach(?: asyou| it)?(?: that)?) ["“']?(.{1,30}?)["”']?\s*(?:=|:| means? | is | does | opens? | to )\s*(.+)$/i.exec(s) ??
    /^when i (?:say|type|write|search) ["“']?(.{1,30}?)["”']?,? (?:show(?: me)?|open|do|start|it means|give me|=) (.+)$/i.exec(s);
  if (said) return { kind: 'teach', word: said[1].trim(), does: steps(said[2]) };
  // "Gym means 45 minute timer": only when the second half is something that can really be asked
  const plain = /^["“']?([\p{L}\d][\p{L}\d' -]{0,24}?)["”']? means (?:an? )?(.+)$/iu.exec(s);
  if (!plain || /^(?:what|it|this|that|love|which|who)\b/i.test(plain[1])) return null;
  const does = steps(plain[2]);
  return does.every((d) => isLink(d) || reads(d)) ? { kind: 'teach', word: plain[1].trim(), does } : null;
}
export function learn(word: string, does: string[], instead?: string) {
  const rest = shortcuts.get().filter((x) => key(x.word) !== key(word) && (!instead || key(x.word) !== key(instead)));
  shortcuts.set([{ word: word.trim(), does }, ...rest].slice(0, 60));
}
export const unlearn = (word: string) => shortcuts.set(shortcuts.get().filter((x) => key(x.word) !== key(word)));
/** Whether the word already asks something by itself, which the shortcut would take over from. */
export const alreadyMeans = (word: string) => reads(word);
