/** Sites on TheoWeb's public Discover page, as browsers won't let one site ask another. */
const HOME = 'https://theoweb-remastered.vercel.app';
interface Site { domain?: unknown; title?: unknown; description?: unknown; views?: unknown }

export async function GET(request: Request): Promise<Response> {
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  const say = (body: unknown, status: number, keep: number) => Response.json(body, { status, headers: { 'cache-control': keep ? `public, max-age=${keep}, s-maxage=${keep}` : 'no-store' } });
  try {
    const r = await fetch(`${HOME}/api/sites?${new URLSearchParams({ sort: 'trending', limit: '12', ...(q && { q }) })}`, { headers: { 'user-agent': 'Asyou/1.0' }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return say({ error: 'busy' }, 502, 0);
    const d = (await r.json()) as { sites?: Site[]; total?: number };
    const sites = (d.sites ?? []).flatMap((s) => (typeof s.domain === 'string' && /^[a-z0-9-]{1,63}$/i.test(s.domain) ? [{ domain: s.domain.toLowerCase(), title: String(s.title ?? '').slice(0, 120), about: String(s.description ?? '').slice(0, 240), views: Number(s.views) || 0 }] : []));
    return say({ sites, total: Number(d.total) || sites.length }, 200, 60);
  } catch {
    return say({ error: 'busy' }, 502, 0);
  }
}
