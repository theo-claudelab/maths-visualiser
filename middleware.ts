/**
 * Link previews. Sites like WhatsApp read a page's tags without running it, so a link with a question in it
 * (/?q=…) gets the question written into its title and picture here, before the page is sent.
 * Everything else is served untouched.
 */
export const config = { matcher: '/' };

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function withPreview(html: string, question: string, origin: string): string {
  const q = question.replace(/\s+/g, ' ').trim().slice(0, 140);
  const title = escape(`${q} · Asyou`);
  const image = escape(`${origin}/api/og?q=${encodeURIComponent(q)}`);
  const set = (page: string, name: string, value: string) => page.replace(new RegExp(`(<meta (?:property|name)="${name}" content=")[^"]*`), (_, start: string) => start + value);
  let out = html.replace(/<title>[^<]*/, () => `<title>${title}`);
  out = set(out, 'og:title', title);
  out = set(out, 'og:image', image);
  out = set(out, 'og:description', 'See the answer on Asyou. Change the question and it updates as you type.');
  return out;
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const q = url.searchParams.get('q');
  if (!q?.trim()) return undefined;
  try {
    const res = await fetch(new URL('/index.html', url), { signal: AbortSignal.timeout(3000) });
    const page = await res.text();
    // Private previews answer with Vercel's login page instead of ours
    if (!res.ok || !page.includes('content="Asyou"')) return undefined;
    return new Response(withPreview(page, q, url.origin), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } });
  } catch {
    return undefined; // a plain page is better than none
  }
}
