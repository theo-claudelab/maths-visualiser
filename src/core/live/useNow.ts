import { useEffect, useState } from 'react';

/** The current time, ticking. Ticks line up with the clock (so seconds change when seconds change). */
export function useNow(every = 1000, running = true): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!running) return;
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, every - (Date.now() % every) + 2);
    };
    tick();
    return () => clearTimeout(timer);
  }, [every, running]);
  return now;
}
