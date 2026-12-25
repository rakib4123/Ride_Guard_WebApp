import { speedUnitFor, type SpeedUnit } from '@/lib/units';

/** How the rider wants the ride screen. Kept on this phone. */
export const DISPLAYS = ['auto', 'day', 'night'] as const;
export const VIEWS = ['map', 'speed'] as const;
export const UNITS = ['auto', 'km/h', 'mph'] as const;

export interface RidePrefs {
  /** Bright or dark screen; auto follows daylight. */
  display: (typeof DISPLAYS)[number];
  /** The moving map with the speed, or the risk colour and speed alone. */
  view: (typeof VIEWS)[number];
  /** Speed unit; auto follows the country's road signs. */
  unit: (typeof UNITS)[number];
}

export const DEFAULT_RIDE_PREFS: RidePrefs = { display: 'auto', view: 'map', unit: 'auto' };

const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;

export function parseRidePrefs(raw: string | null): RidePrefs {
  let v: Partial<Record<keyof RidePrefs, unknown>> | null = null;
  try { v = JSON.parse(raw ?? 'null'); } catch { /* damaged: defaults */ }
  return {
    display: pick(v?.display, DISPLAYS, DEFAULT_RIDE_PREFS.display),
    view: pick(v?.view, VIEWS, DEFAULT_RIDE_PREFS.view),
    unit: pick(v?.unit, UNITS, DEFAULT_RIDE_PREFS.unit),
  };
}

export const isNight = (display: RidePrefs['display'], dark: boolean): boolean =>
  display === 'auto' ? dark : display === 'night';

export const unitFor = (unit: RidePrefs['unit'], country: string | null | undefined): SpeedUnit =>
  unit === 'auto' ? speedUnitFor(country) : unit;

/** Where the limit line sits along the speed lane (0..1), leaving room to be over it. */
export const LIMIT_LINE = 0.8;

export const limitProgress = (speedKmh: number, limitKmh: number): number =>
  Math.min(1, Math.max(0, (speedKmh / limitKmh) * LIMIT_LINE));
