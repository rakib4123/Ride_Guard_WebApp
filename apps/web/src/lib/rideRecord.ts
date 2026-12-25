import type { FeatureVector, LatLon, ScorePointResponse, TripAlert, TripCrowd } from '@rideguard/shared';
import type { MessageKey } from '@/i18n/messages/en';
import type { WeatherNow } from '@/lib/weather';
import type { RideIncident } from '@/lib/buildTrip';
import { buildVerdict } from '@/lib/verdict';

/** A score together with exactly what it was scored on. */
export interface Reading {
  result: ScorePointResponse;
  features: FeatureVector;
  loc: LatLon;
  /** When the conditions were measured (ms epoch). */
  at: number;
  /** False when the speed limit in `features` was not looked up for this place. */
  limitKnown: boolean;
}

/** What the readings of one ride add up to. */
export interface RideRecord {
  startedAt: number;
  readings: number;
  meanRisk: number;
  riskiest: Reading | null;
  lastAt: number | null;
}

export const newRideRecord = (startedAt: number): RideRecord =>
  ({ startedAt, readings: 0, meanRisk: 0, riskiest: null, lastAt: null });

/** Add a live reading. Ones measured before the ride, or already counted, change nothing. */
export function addReading(rec: RideRecord, r: Reading): RideRecord {
  if (r.at < rec.startedAt || (rec.lastAt != null && r.at <= rec.lastAt)) return rec;
  const readings = rec.readings + 1;
  return {
    startedAt: rec.startedAt,
    readings,
    meanRisk: rec.meanRisk + (r.result.R - rec.meanRisk) / readings,
    riskiest: !rec.riskiest || r.result.R > rec.riskiest.result.R ? r : rec.riskiest,
    lastAt: r.at,
  };
}

/** A finished ride waiting to be saved, fixed at the moment the rider stopped. */
export interface FinishedRide {
  record: RideRecord;
  startTime: string;
  endTime: string;
  startLoc: LatLon;
  startName: string;
  endLoc: LatLon;
  endName: string;
  distanceKm: number;
  /** Busiest crowd measured on the ride (D2D), if measured. */
  crowd: TripCrowd | null;
  weather: WeatherNow | null;
  /** Warnings given on the ride. */
  alerts: TripAlert[];
  /** The rider's answer to "did anything happen?"; absent until they answer. */
  incident?: RideIncident;
}

export interface TripToSave {
  reading: Reading;
  reasons: MessageKey[];
  destination: LatLon;
  locName: string;
  endTime: string;
  weather: WeatherNow | null;
  /** The ride, or null when a single reading is saved. */
  ride: FinishedRide | null;
}

/**
 * What "Save this ride" writes. A finished ride is saved as its riskiest
 * moment with the conditions of that moment. The live reading is never used for
 * it: by then the bike is parked, so it says 0 km/h and nothing went wrong.
 */
export function tripToSave(
  ride: FinishedRide | null,
  live: { reading: Reading | null; loc: LatLon; locName: string; weather: WeatherNow | null },
): TripToSave | null {
  const reading = ride ? ride.record.riskiest : live.reading;
  if (!reading) return null;
  const reasons = buildVerdict(reading.result, reading.features).modelReasons;
  return ride
    ? { reading, reasons, destination: ride.endLoc, locName: ride.endName, endTime: ride.endTime, weather: ride.weather ?? live.weather, ride }
    : { reading, reasons, destination: live.loc, locName: live.locName, endTime: new Date().toISOString(), weather: live.weather, ride: null };
}
