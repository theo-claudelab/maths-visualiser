import { storedList } from '@/core/stored';
import { AddOnError, match, readAddOn } from './addon';
import type { AddOn, Values } from './addon';

export interface Added { id: string; on: boolean; addon: AddOn; /** Where it came from, if it was a link. */ from?: string }
export const addons = storedList<Added>('addons', []);
export const add = (addon: AddOn, from?: string, id: string = crypto.randomUUID()) => addons.set([{ id, on: true, addon, ...(from && { from }) }, ...addons.get().filter((a) => a.id !== id && a.addon.name.toLowerCase() !== addon.name.toLowerCase())].slice(0, 30));
export const remove = (id: string) => addons.set(addons.get().filter((a) => a.id !== id));
export const turn = (id: string, on: boolean) => addons.set(addons.get().map((a) => (a.id === id ? { ...a, on } : a)));

export type AddOnQuery = { kind: 'list' } | { kind: 'get'; url: string } | { kind: 'use'; id: string; addon: AddOn; answer: number; values: Values };
export function readAddOnQuery(input: string): AddOnQuery | null {
  const s = input.trim().replace(/\s+/g, ' ');
  if (/^(?:(?:my|make an|make|create an|build an|get|new) )?(?:add-?ons?|add ons?|extensions|plug-?ins)[?!.]*$/i.test(s)) return { kind: 'list' };
  const url = /^(?:get |install )?add-?on (https:\/\/\S+)$/i.exec(s);
  return url ? { kind: 'get', url: url[1] } : null;
}
const checked = new WeakMap<AddOn, AddOn | string>();
/** Checked again every time one's loaded, so anything saved or synced before a rule came in has to keep to it too. A string says what's wrong. */
export function check(a: AddOn): AddOn | string {
  let was = checked.get(a);
  if (was === undefined) {
    try {
      was = readAddOn(a);
    } catch (e) {
      was = e instanceof AddOnError ? e.message : "It can't be read.";
    }
    if (a && typeof a === 'object') checked.set(a, was);
  }
  return was;
}
export function answerWith(input: string): AddOnQuery | null {
  for (const a of addons.get()) {
    const addon = a.on ? check(a.addon) : '';
    const m = typeof addon === 'object' && match(addon, input);
    if (m) return { kind: 'use', id: a.id, addon, ...m };
  }
  return null;
}

/** Some to start with, which are also there to be taken apart. */
export const READY: AddOn[] = [
  { name: 'Dog years', icon: '🐶', about: 'How old a dog is in human years', examples: ['dog age 5', 'cat age 3'], answers: [
    { when: ['dog age {years:number}', 'dog years {years:number}', '{years:number} in dog years'], title: 'A {years}-year-old dog', value: 'About {=years * 5 + 10} in human years', note: 'The first two years count for about 20, and each one after that for about 5. Big dogs age faster.' },
    { when: ['cat age {years:number}', 'cat years {years:number}'], title: 'A {years}-year-old cat', value: 'About {=years * 4 + 16} in human years', note: 'The first two years count for about 24, and each one after that for about 4.' },
  ] },
  { name: 'GitHub profiles', icon: '🐙', about: 'Look up anyone on GitHub', examples: ['github user torvalds'], pictures: ['avatars.githubusercontent.com'], answers: [
    { when: ['github user {name:word}', 'github profile {name:word}'], ask: 'https://api.github.com/users/{name}', image: '{data.avatar_url}', title: '{data.login} on GitHub', value: '{data.name}', note: '{data.bio}', facts: [['Followers', '{data.followers}'], ['Public projects', '{data.public_repos}'], ['Place', '{data.location}']], open: 'https://github.com/{name}', button: 'Open on GitHub' },
  ] },
  { name: 'TheoWeb search', icon: '🌐', about: 'Look for something on TheoWeb', examples: ['theo search recipes'], answers: [
    { when: ['theo search {words}', 'search theoweb for {words}'], title: 'TheoWeb', value: '{words}', open: 'https://theoweb-remastered.vercel.app/browser?url={words}', button: 'Search TheoWeb' },
  ] },
].map((a) => readAddOn(a));
