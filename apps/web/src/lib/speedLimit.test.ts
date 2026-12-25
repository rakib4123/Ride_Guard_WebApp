import { describe, it, expect } from 'vitest';
import { limitIsKnown, scoredLimit, LIMIT_VALID_M } from '@/lib/speedLimit';

const here = { lat: 23.8, lon: 90.4 };
const north = (m: number) => ({ lat: here.lat + m / 111_195, lon: here.lon });

describe('speed limit', () => {
  it('is unknown until a lookup has succeeded', () => {
    expect(limitIsKnown(null, here)).toBe(false);
  });

  it('holds near the last successful lookup and lapses once well past it', () => {
    expect(limitIsKnown(here, north(LIMIT_VALID_M - 20))).toBe(true);
    expect(limitIsKnown(here, north(LIMIT_VALID_M + 20))).toBe(false);
  });

  it('never scores a rider as over a limit nobody looked up', () => {
    expect(scoredLimit(40, false, 70)).toBe(70);
    expect(scoredLimit(40, false, 20)).toBe(40);
    expect(scoredLimit(40, false, 150)).toBe(120); // the API's maximum
  });

  it('scores against the real limit when it is known', () => {
    expect(scoredLimit(40, true, 70)).toBe(40);
  });
});
