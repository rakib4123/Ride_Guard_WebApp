import { describe, it, expect } from 'vitest';
import { DEFAULT_RIDE_PREFS, isNight, limitProgress, parseRidePrefs, unitFor } from '@/lib/ridePrefs';

describe('ride screen preferences', () => {
  it('follows daylight unless the rider chose a side', () => {
    expect([isNight('auto', true), isNight('auto', false)]).toEqual([true, false]);
    expect(isNight('night', false)).toBe(true);
    expect(isNight('day', true)).toBe(false);
  });

  it("uses the country's road-sign unit unless the rider chose one", () => {
    expect(unitFor('auto', 'GB')).toBe('mph');
    expect(unitFor('auto', 'BD')).toBe('km/h');
    expect(unitFor('km/h', 'GB')).toBe('km/h');
  });

  it('ignores damaged or outdated stored choices one by one', () => {
    expect(parseRidePrefs(null)).toEqual(DEFAULT_RIDE_PREFS);
    expect(parseRidePrefs('{')).toEqual(DEFAULT_RIDE_PREFS);
    expect(parseRidePrefs('{"display":"night","view":"hologram"}')).toEqual({ ...DEFAULT_RIDE_PREFS, display: 'night' });
  });
});

describe('limitProgress', () => {
  it('reaches the limit line exactly at the limit, and never leaves the lane', () => {
    expect(limitProgress(0, 40)).toBe(0);
    expect(limitProgress(40, 40)).toBeCloseTo(0.8);
    expect(limitProgress(200, 40)).toBe(1);
  });
});
