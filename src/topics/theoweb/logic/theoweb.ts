import { RemoteError } from '@/core/live/useRemote';

export type TheoQuery = { kind: 'site'; domain: string; path: string } | { kind: 'home' } | { kind: 'search'; text: string };

/** "welcome.theo", "theoweb", "search theoweb for games". */
export function readTheo(input: string): TheoQuery | null {
  const s = input.trim().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if (s.length > 120) return null;
  const site = /^(?:(?:open|go to|visit|show(?: me)?) )?(?:https?:\/\/)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\.theo(\/[^\s]*)?$/i.exec(s);
  if (site) return { kind: 'site', domain: site[1].toLowerCase(), path: site[2] ?? '' };
  if (/^(?:(?:open|go to|visit|browse|show(?: me)?|what is|what's) )?(?:the )?(?:theo ?web(?:sites?| remastered| browser| discover)?|\.?theo (?:web)?sites|\.theo)$/i.test(s)) return { kind: 'home' };
  const text = /^(?:search )?(?:on )?theo ?web (?:for )?(.+)$/i.exec(s)?.[1] ?? /^(?:search |look |find )?(?:for )?(.+) on theo ?web$/i.exec(s)?.[1] ?? /^(.+) \.?theo sites$/i.exec(s)?.[1];
  return text ? { kind: 'search', text } : null;
}

export const THEOWEB = 'https://theoweb-remastered.vercel.app';
/** Opens an address, a website or a search in TheoWeb's own browser. */
export const inTheoWeb = (what: string) => `${THEOWEB}/browser?url=${encodeURIComponent(what)}`;

export interface TheoSite { domain: string; title: string; about: string; views: number }
export async function findSites(q: string, signal: AbortSignal): Promise<{ sites: TheoSite[]; total: number }> {
  const r = await fetch(`/api/theoweb${q ? `?q=${encodeURIComponent(q)}` : ''}`, { signal });
  if (!r.ok) throw new RemoteError("TheoWeb's list of sites isn't loading right now.");
  return (await r.json()) as { sites: TheoSite[]; total: number };
}
