'use client';

import { useEffect, useState } from 'react';
import { loadFinishedRide, storeFinishedRide } from '@/lib/finishedRide';
import type { FinishedRide } from '@/lib/rideRecord';

/** The ride waiting to be saved. Lasts as long as the tab, across pages and reloads. */
export function useFinishedRide() {
  // undefined until storage has been read, so an empty start never erases a stored ride.
  const [ride, setRide] = useState<FinishedRide | null | undefined>(undefined);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const stored = loadFinishedRide(window.sessionStorage);
    setRide((r) => (r === undefined ? stored : r));
    setRestored(stored != null);
  }, []);
  useEffect(() => {
    if (ride !== undefined) storeFinishedRide(ride, window.sessionStorage);
  }, [ride]);
  return { ride: ride ?? null, setRide, restored };
}
