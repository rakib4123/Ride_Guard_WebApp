import type { FinishedRide } from '@/lib/rideRecord';

const KEY = 'rideguard.finishedRide';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Keep a finished ride until it is saved or discarded, so signing in to save it does not lose it. */
export function storeFinishedRide(ride: FinishedRide | null, store: Store): void {
  try {
    if (ride) store.setItem(KEY, JSON.stringify(ride));
    else store.removeItem(KEY);
  } catch { /* blocked storage: it lives as long as the page */ }
}

export function loadFinishedRide(store: Store): FinishedRide | null {
  try {
    const v = JSON.parse(store.getItem(KEY) ?? 'null') as FinishedRide | null;
    return v?.record && v.endLoc && v.startLoc && v.endTime ? v : null;
  } catch {
    return null;
  }
}
