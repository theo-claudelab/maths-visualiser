import { expect, it } from 'vitest';
import { readTheo } from './theoweb';

it('goes to anything ending in .theo', () => {
  for (const [q, to] of [['welcome.theo', 'welcome.theo'], ['My-Site.theo', 'my-site.theo'], ['https://cats.theo/about?a=1&b=2', 'cats.theo/about?a=1&b=2'], ['go to a.b.theo', 'a.b.theo']])
    expect(readTheo(q)?.url).toBe(`https://theoweb-remastered.vercel.app/browser?url=${encodeURIComponent(to)}`);
  expect(readTheo('theoweb')).toEqual({ name: 'TheoWeb', url: 'https://theoweb-remastered.vercel.app' });
  for (const q of ['theo', '.theo', 'theory', 'cats.theory', 'theodore roosevelt', 'x.com', 'what is welcome.theo']) expect(readTheo(q), q).toBeNull();
});
