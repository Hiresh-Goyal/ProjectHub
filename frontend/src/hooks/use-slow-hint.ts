import { useEffect, useState } from 'react';

/**
 * True once `active` has stayed true for `delayMs`. Used to explain a slow first response, since
 * a backend that has been idle can take a while to wake up.
 */
export function useSlowHint(active: boolean, delayMs = 3500) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active, delayMs]);
  return active && slow;
}
