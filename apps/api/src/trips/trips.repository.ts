import type { TripLog } from '@rideguard/shared';

export const TRIPS_REPOSITORY = Symbol('TRIPS_REPOSITORY');

/**
 * Persistence seam for trip logs: a Supabase table when it is configured, else
 * a JSON file on disk for development (trips.module.ts chooses).
 */
export interface TripsRepository {
  save(trip: TripLog): Promise<TripLog>;
  findAll(): Promise<TripLog[]>;
  findById(id: string): Promise<TripLog | null>;
  count(): Promise<number>;
}
