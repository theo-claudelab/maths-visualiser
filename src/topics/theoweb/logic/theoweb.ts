const HOME = 'https://theoweb-remastered.vercel.app';
/** Opens an address, a website or a search in TheoWeb's own browser. */
export const inTheoWeb = (what: string) => `${HOME}/browser?url=${encodeURIComponent(what)}`;

export interface TheoQuery { name: string; url: string }
/** Anything ending in .theo, with a page after it or not, and TheoWeb by name. */
export function readTheo(input: string): TheoQuery | null {
  const s = input.trim();
  const site = /^(?:(?:open|go to|visit) )?(?:https?:\/\/)?((?:[a-z0-9-]+\.)*[a-z0-9-]+\.theo)(\/\S*)?$/i.exec(s);
  if (site && s.length <= 200) return { name: site[1].toLowerCase(), url: inTheoWeb(site[1].toLowerCase() + (site[2] ?? '')) };
  return /^(?:(?:open|go to) )?theo ?web$/i.test(s) ? { name: 'TheoWeb', url: HOME } : null;
}
