'use client';

import { useEffect, useState } from 'react';
import { keepScreenAwake } from '@/lib/wakeLock';

/** Keeps the screen on while `active`. Null until the browser has answered. */
export function useWakeLock(active: boolean): boolean | null {
  const [held, setHeld] = useState<boolean | null>(null);
  useEffect(() => {
    if (!active) return;
    const release = keepScreenAwake(navigator, document, setHeld);
    return () => { release(); setHeld(null); };
  }, [active]);
  return held;
}
