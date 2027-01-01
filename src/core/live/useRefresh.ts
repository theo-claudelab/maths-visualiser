import { useEffect } from 'react';

/** Ask again every so often, for as long as the page is open. */
export function useRefresh(retry: () => void, minutes: number) {
  useEffect(() => {
    const t = setInterval(() => !document.hidden && navigator.onLine && retry(), minutes * 60_000);
    return () => clearInterval(t);
  }, [minutes]);
}
