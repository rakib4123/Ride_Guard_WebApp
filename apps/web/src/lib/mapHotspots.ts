import { regionAt, type BBox, type Hotspot, type LatLon } from '@rideguard/shared';

/**
 * The hotspots to draw: the busiest of the region under the pin. Ranking all
 * regions together left only Dhaka on the map, because counts are not
 * comparable between countries.
 */
export function hotspotsAround(hotspots: Hotspot[], regions: { bbox?: BBox }[], at: LatLon, max: number): Hotspot[] {
  const region = regionAt(regions, at);
  const here = region ? hotspots.filter((h) => regionAt([region], h)) : hotspots;
  return [...here].sort((a, b) => b.count - a.count).slice(0, max);
}
