'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useT } from '@/i18n/LocaleContext';
import { fill } from '@/i18n/fill';
import type { MessageKey } from '@/i18n/messages/en';
import type { NowScore } from '@/hooks/useNowScore';
import { api } from '@/lib/api';
import { buildTrip, type RideIncident } from '@/lib/buildTrip';
import { fmt } from '@/lib/fmt';
import { signInHref } from '@/lib/nav';
import { tripToSave, type FinishedRide } from '@/lib/rideRecord';
import { saveTripToAccount } from '@/lib/trips';
import { Lamp } from '@/components/Field';

/**
 * One "Save this ride" (spec 7.3). It always writes the rider's own trip
 * history; the research copy goes to the API only with consent, and the
 * consent switches govern only that copy.
 */
export function SaveRide({ now, lastRide, onSaved, onDiscard, onIncident }: {
  now: NowScore;
  lastRide: FinishedRide | null;
  onSaved: () => void;
  /** Throw away the finished ride without saving it. */
  onDiscard: () => void;
  onIncident: (i: RideIncident) => void;
}) {
  const t = useT();
  const { user } = useAuth();
  const [consent, setConsent] = useState({ logging: false, raw_gps: false });
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const trip = tripToSave(lastRide, now);

  if (!user) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-sm text-muted">{t('now.save.signIn')}</p>
        <Link href={signInHref('/now')}
          className="flex min-h-11 flex-none items-center rounded-xl bg-signal px-4 text-sm font-semibold text-white shadow-soft">
          {t('profile.signIn')}
        </Link>
      </div>
    );
  }

  const save = async () => {
    if (!trip) return;
    const { reading, ride } = trip;
    setSaving(true); setNote(null);
    try {
      await saveTripToAccount({
        result: reading.result, loc: trip.destination, features: reading.features, locName: trip.locName,
        startName: ride?.startName, distanceKm: ride?.distanceKm,
        reasons: trip.reasons,
        incident: ride?.incident,
      });
    } catch {
      setNote(t('now.save.failed'));
      setSaving(false);
      return;
    }
    let msg = t('now.save.done');
    if (consent.logging) {
      try {
        if (!trip.weather) throw new Error('no weather');
        await api.saveTrip(buildTrip({
          riderId: user?.id ?? 'anonymous', features: reading.features, limitKnown: reading.limitKnown,
          origin: ride?.startLoc ?? trip.destination, destination: trip.destination,
          point: reading.result, weather: trip.weather, consent,
          startTime: ride?.startTime ?? trip.endTime, endTime: trip.endTime,
          distanceKm: ride?.distanceKm,
          crowd: ride?.crowd ?? null,
          incident: ride?.incident,
          alerts: ride?.alerts,
          ride: ride && { readings: ride.record.readings, meanRisk: ride.record.meanRisk },
        }));
        msg = t('now.save.doneResearch');
      } catch {
        msg = t('now.save.researchFailed');
      }
    }
    setNote(msg);
    setSaving(false);
    onSaved();
  };

  return (
    <div className="space-y-2 border-t border-line pt-3">
      {lastRide && (
        <p className="text-sm text-text">
          {trip
            ? fill(t('now.save.rideReading'), {
              level: t(`risk.${trip.reading.result.advisoryLevel}.title` as MessageKey), score: fmt.pct(trip.reading.result.R),
            })
            : t('now.save.noReading')}
        </p>
      )}
      {lastRide && trip && <IncidentQuestion value={lastRide.incident} onChange={onIncident} />}
      <div className="flex gap-2">
      <button disabled={!trip || saving} onClick={save}
        className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-signal px-4 text-sm font-semibold text-white shadow-soft disabled:opacity-40">
        {saving ? t('common.saving') : t('now.save.button')}
      </button>
        {lastRide && (
          <button onClick={onDiscard} disabled={saving}
            className="flex min-h-12 items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold text-text disabled:opacity-40">
            {t('now.save.discard')}
          </button>
        )}
      </div>
      <Lamp label={t('now.save.research')} on={consent.logging}
        onToggle={() => setConsent((c) => ({ ...c, logging: !c.logging }))} />
      {consent.logging && (
        <Lamp label={t('now.save.gps')} on={consent.raw_gps}
          onToggle={() => setConsent((c) => ({ ...c, raw_gps: !c.raw_gps }))} />
      )}
      {note && <p className="text-xs text-muted" role="status">{note}</p>}
    </div>
  );
}

const ANSWERS: RideIncident[] = ['none', 'near_miss', 'crash'];

/** The one thing the phone cannot measure. Optional: no answer is recorded as no answer. */
function IncidentQuestion({ value, onChange }: { value?: RideIncident; onChange: (i: RideIncident) => void }) {
  const t = useT();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-text">{t('incident.ask')}</legend>
      <div className="grid grid-cols-3 gap-2">
        {ANSWERS.map((a) => (
          <button key={a} type="button" aria-pressed={value === a} onClick={() => onChange(a)}
            className={`min-h-12 rounded-xl border px-2 text-sm font-semibold ${
              value === a ? 'border-signal bg-signal/10 text-signal' : 'border-line text-text'}`}>
            {t(`incident.${a}`)}
          </button>
        ))}
      </div>
      {value === 'crash' && <p className="mt-2 text-sm font-semibold text-risk-high" role="status">{t('incident.crashHelp')}</p>}
    </fieldset>
  );
}
