import { expect, it } from 'vitest';
import { activeFor } from '@/active';
import { KEYS, merge } from '@/core/sync/merge';
import { route } from '@/core/router';
import { asksIntegrations } from './logic/ask';

const id = (q: string, off: string[]) => { const r = route(q, activeFor(off).topics); return r.kind === 'match' ? r.module.id : r.kind; };
it('is asked for by name', () => {
  for (const q of ['integrations', 'Integration', 'my integrations', 'turn features on and off', 'connected apps']) expect(asksIntegrations(q), q).toBe(true);
  for (const q of ['integrate x^2', 'integral of x', 'feature', 'connection', 'integration by parts']) expect(asksIntegrations(q), q).toBe(false);
});
it('leaves out what is off, and only that', () => {
  expect([id('Lakers score', []), id('Apple stock', []), id('welcome.theo', [])]).toEqual(['sports', 'stocks', 'theoweb']);
  const off = ['sports', 'theoweb'];
  expect(id('Lakers score', off)).not.toBe('sports');
  expect(id('welcome.theo', off)).not.toBe('theoweb');
  expect(id('Apple stock', off)).toBe('stocks');
  expect(activeFor(off)).toBe(activeFor(off));
});
it('drops a group with nothing left in it, but never the switches', () => {
  const g = activeFor(['news', 'sports', 'stocks', 'maps', 'watch', 'music', 'air', 'sky', 'quakes']).groups.map((x) => x.name);
  expect(g).not.toContain('Live');
  expect(g).toContain('Yours');
});
it('goes along with sync, both ways', () => {
  expect(KEYS).toContain('features-off');
  expect(merge({ 'features-off': ['news'] }, { 'features-off': ['news', 'maps'] }, { 'features-off': ['news'] })).toEqual({ 'features-off': ['news', 'maps'] });
  expect(merge({ 'features-off': [] }, { 'features-off': ['news'] }, { 'features-off': ['news'] })).toEqual({ 'features-off': [] });
});
