import { lazy } from 'react';
import type { ComponentProps, ComponentType } from 'react';

type PropsOf<C extends ComponentType<any>> = unknown extends ComponentProps<C> ? any : ComponentProps<C>; // a Scene that ignores its problem fits any
export type LazyScene<P> = ComponentType<P> & { preload: () => Promise<unknown> };

/**
 * A Scene that is only downloaded when its topic comes up. Recognising a question stays instant, because
 * that part is always loaded; `preload` fetches the Scene early, so it's there by the time it's wanted.
 */
export function lazyScene<K extends string, M extends Record<K, ComponentType<any>>>(load: () => Promise<M>, name: K): LazyScene<PropsOf<M[K]>> {
  let loading: Promise<{ default: M[K] }> | null = null;
  const get = () =>
    (loading ??= load().then(
      (m) => ({ default: m[name] }),
      (e: unknown) => {
        loading = null; // so it can be tried again
        throw e;
      },
    ));
  return Object.assign(lazy(get) as unknown as ComponentType<PropsOf<M[K]>>, { preload: get });
}
export const preload = (scene: ComponentType<any>) => void (scene as Partial<LazyScene<unknown>>).preload?.().catch(() => {});
