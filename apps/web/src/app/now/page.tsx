'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BLACKSPOT_PRIOR, type TripAlert, type TripCrowd } from '@rideguard/shared';
import { useConditions } from '@/context/ConditionsContext';
import { useAlerts, type AlertLevel } from '@/context/AlertsContext';
import { useT } from '@/i18n/LocaleContext';
import { fill } from '@/i18n/fill';
import { useRide } from '@/hooks/useRide';
import { useNowScore } from '@/hooks/useNowScore';
import { useCrowd } from '@/hooks/useCrowd';
import { useWakeLock } from '@/hooks/useWakeLock';
import { useFinishedRide } from '@/hooks/useFinishedRide';
import { useCrowdSettings } from '@/lib/crowdSettings';
import { buildVerdict } from '@/lib/verdict';
import { addReading, newRideRecord, type FinishedRide, type RideRecord } from '@/lib/rideRecord';
import { useRidePrefs } from '@/hooks/useRidePrefs';
import { isNight, unitFor } from '@/lib/ridePrefs';
import { inUnit } from '@/lib/units';
import { NowParked } from '@/components/NowParked';
import { RideMode } from '@/components/RideMode';

/**
 * Now: chooses between the parked view and the full-screen ride takeover, and
 * wires the live ride (GPS speed, touch-on-the-move, crowd, alerts) into the
 * measured conditions the model scores.
 */
export default function NowPage() {
  const { features, setConditions, setCrowd, country } = useConditions();
  const [prefs] = useRidePrefs();
  const unit = unitFor(prefs.unit, country);
  const now = useNowScore();
  const ride = useRide();
  // A phone that locks itself takes GPS and every alert down with it.
  const screenHeld = useWakeLock(ride.riding);
  const [crowdSettings] = useCrowdSettings();
  const { crowd, startBle } = useCrowd({
    riding: ride.riding, fix: ride.fix, speedKmh: ride.speedKmh, startedAt: ride.startedAt,
    movedLastMinuteM: ride.movedLastMinuteM, settings: crowdSettings,
  });
  const { arm, fire: sound } = useAlerts();
  /** Every warning given on this ride, for the trip record. */
  const given = useRef<TripAlert[]>([]);
  const fire = useCallback((type: TripAlert['type'], message: string, level: AlertLevel) => {
    if (sound(type, message, level)) given.current.push({ type, time: new Date().toISOString() });
  }, [sound]);
  const t = useT();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { ride: lastRide, setRide: setLastRide, restored } = useFinishedRide();
  useEffect(() => { if (restored) setDetailsOpen(true); }, [restored]); // back from signing in
  const rideStart = useRef<Pick<FinishedRide, 'startTime' | 'startLoc' | 'startName'> | null>(null);
  const record = useRef<RideRecord | null>(null);
  const wasInBlackspot = useRef(false);
  /** The busiest crowd seen on this ride, for the trip record. */
  const peakCrowd = useRef<TripCrowd | null>(null);

  const { trackLoc, result, latest, limitKnown } = now;
  // Every live reading goes into the ride's record. One measured on the ride but
  // answered just after Stop still belongs to it.
  useEffect(() => {
    if (!latest) return;
    if (ride.riding) {
      if (record.current) record.current = addReading(record.current, latest);
    } else {
      setLastRide((r) => (r && latest.at < Date.parse(r.endTime) ? { ...r, record: addReading(r.record, latest) } : r));
    }
  }, [latest, ride.riding, setLastRide]);
  useEffect(() => { if (ride.riding && ride.fix) trackLoc(ride.fix); }, [ride.riding, ride.fix, trackLoc]);
  useEffect(() => { if (ride.riding) setConditions({ Bike_Speed: ride.speedKmh }); }, [ride.riding, ride.speedKmh, setConditions]);
  useEffect(() => {
    if (!ride.riding) return;
    setConditions({ Talk_While_Riding: ride.phoneUse ? 'Regularly' : 'Never' });
    if (ride.phoneUse) fire('phone', t('alert.phone'), 'high');
  }, [ride.riding, ride.phoneUse, setConditions, fire, t]);
  useEffect(() => {
    // No warning about a limit nobody looked up.
    if (ride.riding && limitKnown && ride.speedKmh > features.Speed_Limit + 2) {
      fire('speed', fill(t('alert.speed'), {
        limit: inUnit(features.Speed_Limit, unit), unit: t(unit === 'mph' ? 'ride.speedUnitMph' : 'ride.speedUnit'),
      }), 'med');
    }
  }, [ride.riding, ride.speedKmh, features.Speed_Limit, limitKnown, unit, fire, t]);

  // "High-risk area" is about the place: announce entering a crash blackspot,
  // not any High reading (a High caused by speed or phone use has its own alert).
  useEffect(() => {
    if (!result) return;
    const inBlackspot = result.spatialPrior >= BLACKSPOT_PRIOR;
    if (ride.riding && inBlackspot && !wasInBlackspot.current) fire('area', t('alert.area'), 'high');
    wasInBlackspot.current = inBlackspot;
  }, [result, ride.riding, fire, t]);

  // The measured crowd raises the traffic estimate while riding.
  useEffect(() => {
    setCrowd(ride.riding ? crowd.vehiclesAround : null);
    if (!ride.riding) return;
    const c: TripCrowd = {
      riders_nearby: crowd.presence?.ridersNearby ?? null,
      vehicles_nearby: crowd.presence?.groupsNearby ?? null,
      ble_devices: crowd.ble?.devices ?? null,
      ble_groups: crowd.ble?.groups ?? null,
    };
    const size = (x: TripCrowd | null) => Math.max(x?.vehicles_nearby ?? 0, x?.ble_groups ?? 0);
    if (!peakCrowd.current || size(c) > size(peakCrowd.current)) peakCrowd.current = c;
  }, [ride.riding, crowd.vehiclesAround, crowd.presence, crowd.ble, setCrowd]);

  const startRide = () => {
    rideStart.current = { startTime: new Date().toISOString(), startLoc: now.loc, startName: now.locName };
    record.current = newRideRecord(Date.now());
    peakCrowd.current = null;
    given.current = [];
    arm();            // the Start tap is the user gesture browsers require for audio...
    void startBle();  // ...and for the Bluetooth permission prompt
    ride.start();
  };
  const stopRide = () => {
    ride.stop();
    setConditions({ Bike_Speed: 0, Talk_While_Riding: 'Never' });
    setCrowd(null);
    if (rideStart.current && record.current) {
      setLastRide({
        ...rideStart.current, record: record.current, endTime: new Date().toISOString(),
        endLoc: now.loc, endName: now.locName, weather: now.weather,
        distanceKm: ride.distanceKm, crowd: peakCrowd.current,
        alerts: given.current,
      });
    }
    setDetailsOpen(true); // the Save button lives in the drawer
  };

  const verdict = buildVerdict(result, features);

  if (ride.riding) {
    return (
      <RideMode verdict={verdict} speedKmh={ride.speedKmh} speedLimit={limitKnown ? features.Speed_Limit : null} unit={unit}
        night={isNight(prefs.display, features.Is_Dark)} showMap={prefs.view === 'map'} screenHeld={screenHeld} country={limitKnown ? country : null}
        center={now.loc} fix={ride.fix} riskRoads={now.riskRoads} crowd={crowd} measuring={crowdSettings.share || crowd.bleActive}
        onStop={stopRide} />
    );
  }
  return (
    <NowParked now={now} unit={unit} verdict={verdict} features={features} onStartRide={startRide}
      lastRide={lastRide} onRideSaved={() => setLastRide(null)}
      onIncident={(incident) => setLastRide((r) => r && { ...r, incident })}
      detailsOpen={detailsOpen} setDetailsOpen={setDetailsOpen} />
  );
}
