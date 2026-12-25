import { describe, it, expect } from 'vitest';
import { DEFAULT_FEATURES } from '@rideguard/shared';
import { buildTrip } from '@/lib/buildTrip';

const args = {
  riderId: 'r', features: { ...DEFAULT_FEATURES, Bike_Speed: 72, Speed_Limit: 40 },
  origin: { lat: 23.7, lon: 90.4 }, destination: { lat: 23.8, lon: 90.4 },
  weather: { condition: 'Clear', tempC: 25, rainMmHr: 0 }, consent: { logging: true, raw_gps: false },
  startTime: '2026-12-25T10:00:00.000Z', endTime: '2026-12-25T10:20:00.000Z',
};

describe('buildTrip', () => {
  it('ends the trip when the ride ended, not when it was saved', () => {
    expect(buildTrip(args).trip.end_time).toBe('2026-12-25T10:20:00.000Z');
  });

  it('records the ride summary, without coordinates', () => {
    expect(buildTrip({ ...args, ride: { readings: 12, meanRisk: 0.41 } }).prediction.ride)
      .toEqual({ scored_moment: 'riskiest', readings: 12, mean_R: 0.41 });
    expect(buildTrip(args).prediction.ride).toBeNull();
  });

  it('does not claim a speed limit or a breach the app never looked up', () => {
    expect(buildTrip({ ...args, limitKnown: false }).context.measured)
      .toMatchObject({ speed_limit_kmh: null, over_speed_limit: null, bike_speed_kmh: 72 });
    expect(buildTrip(args).context.measured).toMatchObject({ speed_limit_kmh: 40, over_speed_limit: true });
  });

  it('claims no incident only when the rider said so', () => {
    expect(buildTrip(args).outcome.incident).toMatchObject({ occurred: null, type: 'not_answered' });
    expect(buildTrip({ ...args, incident: 'none' }).outcome.incident).toMatchObject({ occurred: false, type: 'none' });
    expect(buildTrip({ ...args, incident: 'crash' }).outcome.incident).toMatchObject({ occurred: true, type: 'crash' });
  });

  it('records the warnings the rider was given', () => {
    const alerts = [{ type: 'speed' as const, time: '2026-12-25T10:05:00.000Z' }];
    expect(buildTrip({ ...args, alerts }).response.alerts).toEqual(alerts);
    expect(buildTrip(args).response.alerts).toBeNull();
  });
});
