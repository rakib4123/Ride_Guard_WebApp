'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_RIDE_PREFS, parseRidePrefs, type RidePrefs } from '@/lib/ridePrefs';

const KEY = 'rideguard.ridePrefs';

export function useRidePrefs(): [RidePrefs, (p: RidePrefs) => void] {
  const [prefs, setState] = useState(DEFAULT_RIDE_PREFS);
  useEffect(() => {
    try { setState(parseRidePrefs(window.localStorage.getItem(KEY))); } catch { /* blocked storage: defaults */ }
  }, []);
  const set = useCallback((p: RidePrefs) => {
    setState(p);
    try { window.localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* this session only */ }
  }, []);
  return [prefs, set];
}
