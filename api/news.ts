/** Headlines from the BBC's feeds (/api/news?t=world), which browsers can't read directly: just the title, a line about it, and the link. */
const FEEDS: Record<string, string> = { top: 'news', us: 'news/world/us_and_canada', world: 'news/world', business: 'news/business', tech: 'news/technology', science: 'news/science_and_environment', health: 'news/health', arts: 'news/entertainment_and_arts', sports: 'sport' };
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[\da-f]+|\w+);/gi, (all, e: string) => (e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) || 32) : (NAMED[e] ?? all)))
    .trim();

export function readFeed(xml: string) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const tag = (name: string) => plain(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(item)?.[1] ?? '');
    const link = tag('link').split('?')[0];
    const title = tag('title');
    return title && /^https:\/\/www\.bbc\.(?:com|co\.uk)\//.test(link) ? [{ title, text: tag('description'), link, at: Date.parse(tag('pubDate')) || null }] : [];
  });
}

export async function GET(request: Request): Promise<Response> {
  const feed = FEEDS[new URL(request.url).searchParams.get('t') ?? 'top'];
  if (!feed) return Response.json({ error: 'bad request' }, { status: 400 });
  try {
    const r = await fetch(`https://feeds.bbci.co.uk/${feed}/rss.xml`, { headers: { 'user-agent': 'Asyou/1.0' }, signal: AbortSignal.timeout(8000) });
    const items = r.ok ? readFeed(await r.text()).slice(0, 30) : [];
    if (!items.length) throw new Error('nothing');
    return Response.json(items, { headers: { 'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' } });
  } catch {
    return Response.json({ error: 'busy' }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
