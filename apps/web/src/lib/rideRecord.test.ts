import { describe, it, expect } from 'vitest';
import { DEFAULT_FEATURES, type FeatureVector, type ScorePointResponse } from '@rideguard/shared';
import { addReading, newRideRecord, tripToSave, type FinishedRide, type Reading } from '@/lib/rideRecord';

const END = { lat: 23.8, lon: 90.4 };
const result = (R: number): ScorePointResponse => ({
  R, advisoryLevel: R >= 0.6 ? 'High' : R >= 0.33 ? 'Medium' : 'Low', behaviourScore: R, spatialPrior: 0.5,
  probabilities: { noAccident: 1 - R, moderate: R, severe: 0 },
  topFactors: R >= 0.6 ? [{ id: 'overLimit', name: 'overLimit', impact: 0.3 }] : [],
  conformalSet: [], isPlaceholder: false, modelVersion: 't', scorerVersion: 't', severity: null,
});
const reading = (at: number, R: number, f: Partial<FeatureVector> = {}): Reading => ({
  at, result: result(R), loc: { lat: 23.7 + at / 1e6, lon: 90.4 }, limitKnown: true,
  features: { ...DEFAULT_FEATURES, ...f },
});
const ride = (record: FinishedRide['record']): FinishedRide => ({
  record, startTime: '2026-12-25T10:00:00.000Z', endTime: '2026-12-25T10:20:00.000Z',
  startLoc: { lat: 23.7, lon: 90.4 }, startName: 'Start', endLoc: END, endName: 'End',
  distanceKm: 5, crowd: null, alerts: [], weather: { condition: 'Clear', tempC: 25, rainMmHr: 0, isDark: false },
});
const parked = { reading: reading(9_000, 0.1), loc: { lat: 1, lon: 1 }, locName: 'Elsewhere', weather: null };

describe('ride record', () => {
  it('keeps the riskiest reading together with the conditions it was scored on', () => {
    let r = newRideRecord(1_000);
    r = addReading(r, reading(1_000, 0.2, { Bike_Speed: 20 }));
    r = addReading(r, reading(2_000, 0.7, { Bike_Speed: 72 }));
    r = addReading(r, reading(3_000, 0.3, { Bike_Speed: 30 }));
    expect(r.riskiest?.features.Bike_Speed).toBe(72);
    expect(r.readings).toBe(3);
    expect(r.meanRisk).toBeCloseTo(0.4);
  });

  it('ignores a reading asked for before the ride began', () => {
    const r = addReading(newRideRecord(1_000), reading(999, 0.9));
    expect(r).toMatchObject({ readings: 0, riskiest: null });
  });

  it('counts the same reading once', () => {
    const one = reading(1_000, 0.5);
    expect(addReading(addReading(newRideRecord(0), one), one).readings).toBe(1);
  });
});

describe('tripToSave', () => {
  it('saves the ride, not the parked reading taken after it', () => {
    const rec = addReading(newRideRecord(0), reading(10, 0.7, { Bike_Speed: 72, Talk_While_Riding: 'Regularly' }));
    const t = tripToSave(ride(rec), parked);
    expect(t?.reading.result.R).toBe(0.7);
    expect(t?.reading.features).toMatchObject({ Bike_Speed: 72, Talk_While_Riding: 'Regularly' });
    expect(t?.reasons).toEqual(['reason.overLimit']);
  });

  it('ends the trip where and when the rider stopped, wherever the map is now', () => {
    const t = tripToSave(ride(addReading(newRideRecord(0), reading(10, 0.7))), parked);
    expect(t).toMatchObject({ destination: END, locName: 'End', endTime: '2026-12-25T10:20:00.000Z' });
  });

  it('refuses a ride that was never scored instead of saving the parked reading', () => {
    expect(tripToSave(ride(newRideRecord(0)), parked)).toBeNull();
  });

  it('saves the current reading when there was no ride', () => {
    const t = tripToSave(null, parked);
    expect(t).toMatchObject({ reading: { result: { R: 0.1 } }, locName: 'Elsewhere', ride: null });
    expect(tripToSave(null, { ...parked, reading: null })).toBeNull();
  });
});
