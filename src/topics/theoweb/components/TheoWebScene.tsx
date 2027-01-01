import { useEffect, useRef } from 'react';
import { useAsk } from '@/core/ask';
import { remember, settle } from '@/core/history';
import { syncAddress } from '@/core/share';
import type { TheoQuery } from '../logic/theoweb';

/** Long enough to carry on typing ("/about"), short enough not to feel like a wait. Enter goes at once. */
const PAUSE = 800;

/** On the way to a .theo site. */
export function TheoWebScene({ problem: { name, url } }: { problem: TheoQuery }) {
  const ask = useAsk();
  const gone = useRef(false);
  useEffect(() => {
    const go = () => {
      if (gone.current) return;
      gone.current = true;
      remember(name, false);
      settle();
      // Coming back finds an empty box, rather than being sent straight off again
      syncAddress(null);
      try {
        localStorage.setItem('input', '""');
      } catch {
        /* storage unavailable */
      }
      window.location.assign(url);
    };
    const t = setTimeout(go, PAUSE);
    const onKey = (e: KeyboardEvent) => e.key === 'ArrowRight' && !e.isTrusted && go(); // Enter in the box arrives as this
    const onBack = (e: PageTransitionEvent) => e.persisted && ask('');
    window.addEventListener('keydown', onKey);
    window.addEventListener('pageshow', onBack);
    return () => {
      gone.current = false;
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pageshow', onBack);
    };
  }, [url]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-zinc-800 bg-black px-5 py-10 text-center text-zinc-100">
      <svg viewBox="0 0 64 64" fill="none" stroke="#e4e4e7" strokeWidth="2.5" strokeLinecap="round" aria-hidden className="h-14 w-14">
        <circle cx="32" cy="32" r="21" /><path d="M11 32h42M32 11c8 6 8 36 0 42M32 11c-8 6-8 36 0 42" />
        <circle cx="47" cy="17" r="5.5" fill="#818cf8" stroke="#000" strokeWidth="3" />
      </svg>
      <p role="status" className="mt-4 text-xl font-semibold break-words">Taking you to {name}…</p>
      <a href={url} className="mt-2 py-2 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Go now</a>
    </div>
  );
}
