'use client';

import dynamic from 'next/dynamic';
import type { LatLon } from '@rideguard/shared';
import { useT } from '@/i18n/LocaleContext';
import { fill } from '@/i18n/fill';
import type { MessageKey } from '@/i18n/messages/en';
import { RISK_TOKENS } from '@/lib/riskTokens';
import { LIMIT_LINE, limitProgress } from '@/lib/ridePrefs';
import type { Verdict } from '@/lib/verdict';
import type { RiskRoad } from '@/lib/roadrisk';
import type { Crowd } from '@/hooks/useCrowd';
import type { RideFix } from '@/hooks/useRide';
import { useMe } from '@/context/LocationContext';
import { inUnit, type SpeedUnit } from '@/lib/units';
import { Emergency } from '@/components/Emergency';
import { MapCredit } from '@/components/map/MapCredit';

const BackdropMap = dynamic(() => import('@/components/MapView').then((m) => m.BackdropMap), { ssr: false });

/**
 * Riding view, built to be read in under a second. Three things, always in the
 * same place: the risk (a full-width band in its colour), the speed (as large
 * as the phone allows) and the limit (a road sign). Over the limit the whole
 * lower panel turns red, so it registers without looking straight at it. Only
 * Stop and SOS can be tapped; the map is inert. Turned sideways, as on many
 * handlebar mounts, the speed moves beside the map. Alerts still arrive by
 * sound, voice and vibration: this screen is a bonus, never the only channel.
 */
export function RideMode({
  verdict, speedKmh, speedLimit, unit, night, showMap, center, fix, riskRoads, crowd, measuring, screenHeld, country, onStop,
}: {
  verdict: Verdict;
  speedKmh: number;
  /** Null when the limit here could not be looked up. */
  speedLimit: number | null;
  /** Display unit for speed and limit (the values themselves are km/h). */
  unit: SpeedUnit;
  /** Dark screen, for riding after sunset. */
  night: boolean;
  /** False for the risk colour and speed alone. */
  showMap: boolean;
  center: LatLon;
  /** The ride's own GPS fix (fallback when the live location feed has none). */
  fix: RideFix | null;
  riskRoads: RiskRoad[];
  /** People/vehicles around the rider (D2D). */
  crowd: Crowd;
  /** Whether any crowd channel is switched on. */
  measuring: boolean;
  /** False when the phone may lock its screen, and so end the alerts; null while asking. */
  screenHeld: boolean | null;
  /** The country the rider is in, for the emergency number; null when not known. */
  country: string | null;
  onStop: () => void;
}) {
  const t = useT();
  const { me } = useMe();
  const token = RISK_TOKENS[verdict.level];
  const over = speedLimit != null && speedKmh > speedLimit + 2;
  const unitLabel = t(unit === 'mph' ? 'ride.speedUnitMph' : 'ride.speedUnit');
  const speed = inUnit(speedKmh, unit);
  const arrow = me
    ? { lat: me.lat, lon: me.lon, accuracyM: me.accuracyM, headingDeg: me.headingDeg ?? fix?.headingDeg ?? null }
    : fix ? { lat: fix.lat, lon: fix.lon, accuracyM: fix.accuracyM, headingDeg: fix.headingDeg } : null;
  const panel = over ? 'bg-risk-high text-white' : night ? 'bg-asphalt text-white' : 'bg-white text-text';
  const inverse = over || night;

  return (
    <div className={`fixed inset-0 z-[1500] flex flex-col overflow-hidden landscape:flex-row ${night ? 'rg-night bg-asphalt' : 'bg-canvas'}`}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className={`flex items-center gap-4 px-5 pb-4 transition-colors duration-500 ${showMap ? '' : 'flex-1 flex-col justify-center text-center'}`}
          style={{ background: token.surface, color: token.onSurface, paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
          role="status" aria-live="polite">
          <span className={`leading-none ${showMap ? 'text-5xl' : 'text-8xl landscape:text-7xl'}`} aria-hidden="true">{token.icon}</span>
          <div className="min-w-0">
            <p className={`font-bold leading-tight ${showMap ? 'text-3xl' : 'text-5xl landscape:text-4xl'}`}>
              {t(`risk.${verdict.level}.title` as MessageKey)}
            </p>
            {verdict.isPlaceholder && <p className="text-base font-semibold">{t('label.sample')}</p>}
          </div>
        </div>
        {showMap && (
          <div className="relative isolate min-h-0 flex-1">
            <div className="absolute inset-0" aria-hidden="true">
              <BackdropMap center={center} riskRoads={riskRoads} me={arrow} night={night} />
            </div>
            <MapCredit className="absolute bottom-0 right-0 z-[1000] rounded-tl-lg bg-white/90 px-2 py-0.5" />
          </div>
        )}
      </div>

      <div className={`flex flex-none flex-col justify-end gap-4 px-5 pt-4 transition-colors duration-300 landscape:w-1/2 landscape:justify-between ${panel}`}
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0" role="img" aria-label={`${speed} ${unitLabel}`}>
            <p className="rg-speed font-num font-black">{speed}</p>
            <p className="text-xl font-bold leading-tight">{over ? t('ride.over') : unitLabel}</p>
          </div>
          {/* A round speed-limit sign: white disc, red ring, the number. */}
          <div className={`flex h-24 w-24 flex-none items-center justify-center rounded-full border-[10px] border-risk-high bg-white ${over ? 'ring-4 ring-white' : ''}`}
            role="img" aria-label={speedLimit == null ? t('ride.limitUnknown') : fill(t('ride.limit'), { limit: inUnit(speedLimit, unit) })}>
            <span className="translate-y-0.5 font-num text-4xl font-black text-text">{speedLimit == null ? '?' : inUnit(speedLimit, unit)}</span>
          </div>
        </div>

        {/* The lane: how close the speed is to the limit, which is the line across it. */}
        {speedLimit != null && (
          <div className={`relative h-3 rounded-full ${inverse ? 'bg-white/25' : 'bg-line'}`} aria-hidden="true">
            <div className={`h-full rounded-full transition-[width] duration-500 ${inverse ? 'bg-white' : 'bg-text'}`}
              style={{ width: `${limitProgress(speedKmh, speedLimit) * 100}%` }} />
            <div className={`absolute -inset-y-1.5 w-1.5 rounded-full ${over ? 'bg-text' : 'bg-risk-high'}`} style={{ left: `${LIMIT_LINE * 100}%` }} />
          </div>
        )}

        {measuring && crowd.vehiclesAround != null && (
          <p className="text-lg font-semibold leading-tight" aria-label={fill(t('crowd.vehicles'), { n: crowd.vehiclesAround })}>
            {fill(t('ride.crowd'), { n: crowd.vehiclesAround })}
          </p>
        )}
        {screenHeld === false && <p className="text-base font-semibold leading-snug" role="status">{t('ride.screenMayLock')}</p>}

        <div className="flex gap-3">
          <button onClick={onStop}
            className={`flex min-h-[4.5rem] flex-1 items-center justify-center gap-3 rounded-2xl text-2xl font-bold active:scale-[0.99] ${
              inverse ? 'bg-white text-text' : 'bg-text text-white'}`}>
            <span className="h-5 w-5 rounded-sm bg-current" aria-hidden="true" /> {t('label.stopRide')}
          </button>
          <Emergency country={country} large />
        </div>
      </div>
    </div>
  );
}
