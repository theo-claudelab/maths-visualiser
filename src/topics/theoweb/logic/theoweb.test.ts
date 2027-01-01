import { expect, it } from 'vitest';
import { inTheoWeb, readTheo } from './theoweb';

it('reads .theo addresses', () => {
  expect(readTheo('welcome.theo')).toEqual({ kind: 'site', domain: 'welcome', path: '' });
  expect(readTheo('open My-Site.theo/about')).toEqual({ kind: 'site', domain: 'my-site', path: '/about' });
  for (const s of ['-bad.theo', 'theo', 'theory', 'a.theory', 'theodore roosevelt', 'web', 'x.com']) expect(readTheo(s)).toBeNull();
});
it('reads TheoWeb by name, and searches on it', () => {
  for (const s of ['TheoWeb', 'theo web', 'open theoweb', 'theo sites', "what's theoweb?"]) expect(readTheo(s)).toEqual({ kind: 'home' });
  for (const s of ['games on TheoWeb', 'theoweb games', 'search theoweb for games', 'games theo sites']) expect(readTheo(s)).toEqual({ kind: 'search', text: 'games' });
});
it('opens addresses safely', () => expect(inTheoWeb('a&b.theo')).toMatch(/\?url=a%26b\.theo$/));
