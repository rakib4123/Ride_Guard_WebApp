import type { LatLon } from '@rideguard/shared';

/** Where the general emergency number is not 112. */
const NUMBERS: Record<string, string> = { BD: '999', GB: '999', US: '911', CA: '911', AU: '000', NZ: '111' };
const DEFAULT = '112';
/** Bangladesh and the Indian districts around it: too close to tell apart without a lookup. */
const BENGAL = { minLat: 20.5, maxLat: 26.7, minLon: 88, maxLon: 92.7 };

/**
 * The number(s) to offer for a rider at `loc`. `country` must be where the
 * rider IS, not a place they are looking at on the map; null when not looked up.
 */
export function emergencyNumbers(country: string | null, loc: LatLon | null): string[] {
  if (country) return [NUMBERS[country] ?? DEFAULT];
  const b = BENGAL;
  if (loc && loc.lat >= b.minLat && loc.lat <= b.maxLat && loc.lon >= b.minLon && loc.lon <= b.maxLon) {
    return [NUMBERS.BD, DEFAULT];
  }
  return [DEFAULT];
}

/** A typed phone number as a dialler takes it, or null when it is not one. */
export function cleanPhone(raw: string): string | null {
  const latin = raw.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).trim();
  if (!/^\+?[\d\s().-]+$/.test(latin)) return null;
  const n = latin.replace(/[^\d+]/g, '');
  return n.replace('+', '').length >= 6 ? n : null;
}

/** ~1 m precision: enough to be found by. */
export const mapsLink = (p: LatLon) => `https://maps.google.com/?q=${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;

/** "?&body=" is the one form both iPhone and Android read. */
export const smsHref = (phone: string, body: string) => `sms:${phone}?&body=${encodeURIComponent(body)}`;
