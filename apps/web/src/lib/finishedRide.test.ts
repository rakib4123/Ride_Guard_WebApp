import { describe, it, expect } from 'vitest';
import { loadFinishedRide, storeFinishedRide } from '@/lib/finishedRide';
import { newRideRecord, type FinishedRide } from '@/lib/rideRecord';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m };
};
const ride: FinishedRide = {
  record: newRideRecord(0), startTime: 'a', endTime: 'b', startLoc: { lat: 1, lon: 2 }, startName: 's',
  endLoc: { lat: 3, lon: 4 }, endName: 'e', distanceKm: 2, crowd: null, weather: null, alerts: [], incident: 'near_miss',
};

describe('an unsaved ride', () => {
  it('survives leaving the page, for example to sign in', () => {
    const s = memory();
    storeFinishedRide(ride, s);
    expect(loadFinishedRide(s)).toEqual(ride);
  });
  it('is forgotten once saved or discarded', () => {
    const s = memory();
    storeFinishedRide(ride, s); storeFinishedRide(null, s);
    expect(loadFinishedRide(s)).toBeNull();
  });
  it('is ignored when the stored copy is unreadable or storage is blocked', () => {
    const s = memory();
    for (const bad of ['{', '{}', 'null']) { s.m.set([...s.m.keys()][0] ?? 'rideguard.finishedRide', bad); expect(loadFinishedRide(s)).toBeNull(); }
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} };
    expect(() => storeFinishedRide(ride, blocked)).not.toThrow();
    expect(loadFinishedRide(blocked)).toBeNull();
  });
});
