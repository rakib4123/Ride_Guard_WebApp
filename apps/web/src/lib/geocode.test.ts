import { describe, it, expect, vi, afterEach } from 'vitest';
import { reverseGeocode, reverseGeocodeDetailed } from '@/lib/geocode';

const loc = { lat: 23.8, lon: 90.4 };
const answer = (body: unknown, ok = true) =>
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));

describe('reverse geocoding', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reads the posted limit', async () => {
    answer({ display_name: 'Dhaka–Mawa Expressway', category: 'highway', type: 'motorway',
      address: { village: 'X', country_code: 'bd' }, extratags: { maxspeed: '80' } });
    expect(await reverseGeocodeDetailed(loc)).toMatchObject({ speedLimit: 80, roadType: 'Highway', country: 'BD' });
  });

  it('says it does not know, instead of inventing a 40 km/h city road', async () => {
    answer({}, false); // rate limited
    expect(await reverseGeocodeDetailed(loc)).toBeNull();
    answer({ error: 'Unable to geocode' }); // Nominatim answers 200 with this
    expect(await reverseGeocodeDetailed(loc)).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await reverseGeocodeDetailed(loc)).toBeNull();
  });

  it('still names a place by its coordinates when the lookup fails', async () => {
    answer({}, false);
    expect(await reverseGeocode(loc)).toBe('23.8000, 90.4000');
  });
});
