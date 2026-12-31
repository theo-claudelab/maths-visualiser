import { useEffect, useRef } from 'react';

/**
 * Snake Plus, whole: public/snake-plus.html is the single-file build from github.com/theo-claudelab/snake, copied as it is
 * (to update it, copy a newer one over). It keeps its own save, and talks to its own sync and leaderboard.
 */
export function SnakeGame() {
  const frame = useRef<HTMLIFrameElement>(null);
  // The keyboard belongs to the game once you point at it; Space and the arrows work without a click first
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select, button, a, .topic-strip, [data-examples]')) return;
      if (e.key !== ' ' && !e.key.startsWith('Arrow')) return;
      e.preventDefault();
      frame.current?.contentWindow?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div>
      <iframe ref={frame} src="/snake-plus.html" title="Snake Plus" allow="autoplay; fullscreen; gamepad; clipboard-write; screen-wake-lock" allowFullScreen className="block h-[max(34rem,calc(100dvh-15rem))] w-full rounded-3xl border border-line bg-[#0f1512]" />
      <p className="mt-3 text-center text-sm"><a href="/snake-plus.html" target="_blank" rel="noreferrer" className="text-muted underline hover:text-fg">Open Snake Plus on its own page</a></p>
    </div>
  );
}
