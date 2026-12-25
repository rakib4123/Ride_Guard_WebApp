import type { LatLon } from '@rideguard/shared';
import { distMeters } from '@/lib/roadrisk';

/** How far a looked-up limit is trusted while later lookups fail. */
export const LIMIT_VALID_M = 500;
/** The highest limit the API accepts. */
const MAX_LIMIT = 120;

/** Whether the limit at `loc` was really looked up: `lookedUpAt` is the last successful lookup. */
export function limitIsKnown(lookedUpAt: LatLon | null, loc: LatLon): boolean {
  return lookedUpAt != null && distMeters(lookedUpAt, loc) <= LIMIT_VALID_M;
}

/**
 * The limit to score with. The model needs a number; when none was looked up,
 * use one the rider is not over, so a failed lookup never reads as speeding.
 */
export function scoredLimit(limitKmh: number, known: boolean, speedKmh: number): number {
  return known ? limitKmh : Math.min(MAX_LIMIT, Math.max(limitKmh, speedKmh));
}
