import { describe, it, expect } from 'vitest';
import { hotspotsAround } from '@/lib/mapHotspots';

const box = (lat: number, lon: number) => ({ minLat: lat - 1, maxLat: lat + 1, minLon: lon - 1, maxLon: lon + 1 });
const DHAKA = { lat: 23.8, lon: 90.4 };
const NYC = { lat: 40.7, lon: -74 };
const regions = [{ bbox: box(23.8, 90.4) }, { bbox: box(40.7, -74) }];
const spots = [
  ...Array.from({ length: 5 }, (_, i) => ({ ...DHAKA, count: 1000 + i, normDensity: 1 })),
  ...Array.from({ length: 3 }, (_, i) => ({ ...NYC, count: 10 + i, normDensity: 0.1 })),
];

describe('hotspotsAround', () => {
  it('shows the region being looked at, however small its counts', () => {
    expect(hotspotsAround(spots, regions, NYC, 2).map((h) => h.count)).toEqual([12, 11]);
    expect(hotspotsAround(spots, regions, DHAKA, 2).map((h) => h.count)).toEqual([1004, 1003]);
  });
  it('still draws the busiest places when the pin is outside every region', () => {
    expect(hotspotsAround(spots, regions, { lat: 0, lon: 0 }, 2).map((h) => h.count)).toEqual([1004, 1003]);
  });
});
