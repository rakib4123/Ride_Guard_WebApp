'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { FeatureVector } from '@rideguard/shared';
import { useAuth } from '@/context/AuthContext';
import { useT } from '@/i18n/LocaleContext';
import { fill } from '@/i18n/fill';
import type { MessageKey } from '@/i18n/messages/en';
import type { RideIncident } from '@/lib/buildTrip';
import type { FinishedRide } from '@/lib/rideRecord';
import { SaveRide } from '@/components/SaveRide';
import { Emergency } from '@/components/Emergency';
import { shortLabel } from '@/lib/geocode';
import { fmt } from '@/lib/fmt';
import { inUnit, type SpeedUnit } from '@/lib/units';
import { useConditions } from '@/context/ConditionsContext';
import { SeverityLine } from '@/components/SeverityLine';
import type { Verdict } from '@/lib/verdict';
import type { NowScore } from '@/hooks/useNowScore';
import { RiskVerdict } from '@/components/RiskVerdict';
import { LocationSearch } from '@/components/LocationSearch';
import { LanguageChip } from '@/components/LanguageToggle';
import { TopFactors } from '@/components/TopFactors';
import { MeasuredPanel } from '@/components/MeasuredPanel';
import { BottomSheet, LocateIcon, MapFab } from '@/components/BottomSheet';
import { MapCredit } from '@/components/map/MapCredit';
import { useMe } from '@/context/LocationContext';

const PointPickerMap = dynamic(
  () => import('@/components/MapView').then((m) => m.PointPickerMap),
  { ssr: false, loading: () => <MapLoading /> },
);

function MapLoading() {
  const t = useT();
  return <div className="flex h-full items-center justify-center text-sm text-muted">{t('common.loadingMap')}</div>;
}

/**
 * Now, parked (spec 4.1): one verdict, its reasons, one dominant action.
 * Everything technical sits one tap away in "Why this reading?".
 */
export function NowParked({
  now, unit, verdict, features, onStartRide, lastRide, onRideSaved, onIncident, detailsOpen, setDetailsOpen,
}: {
  now: NowScore;
  unit: SpeedUnit;
  verdict: Verdict;
  features: FeatureVector;
  onStartRide: () => void;
  lastRide: FinishedRide | null;
  onRideSaved: () => void;
  onIncident: (i: RideIncident) => void;
  detailsOpen: boolean;
  setDetailsOpen: (open: boolean) => void;
}) {
  const t = useT();
  const { user } = useAuth();
  const { result } = now;
  const { country } = useConditions();
  const initials = (user?.email ?? 'R').slice(0, 2).toUpperCase();

  const help: string | null =
    now.error ? t('label.unknownHelp')
      : !now.hasLocation && !now.locating ? t('now.turnOnLocation')
        : null;

  const { me } = useMe();
  const meFix = me ? { lat: me.lat, lon: me.lon, accuracyM: me.accuracyM, headingDeg: me.headingDeg } : null;

  const save = (
    <SaveRide now={now} lastRide={lastRide} onSaved={onRideSaved} onIncident={onIncident}
      onDiscard={() => { onRideSaved(); setDetailsOpen(false); }} />
  );

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-canvas">
      <div className="absolute inset-0">
        <PointPickerMap
          value={now.loc}
          onChange={(l) => { now.setLoc(l); now.setLocNote(null); }}
          level={verdict.level === 'Unknown' ? undefined : verdict.level}
          riskRoads={now.riskRoads}
          zoomControl={false}
          me={meFix}
          follow={now.followMe}
          onUserPan={now.stopFollowing}
          showPin={!now.followMe}
        />
      </div>

      {/* Top: floating search pill · language · account */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1250] px-3 sideways:left-[55%]"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="pointer-events-auto min-w-0 flex-1">
            <LocationSearch placeholder={t('now.search')} near={now.loc}
              onSelect={(l, label) => { now.setLoc(l); now.setLocName(shortLabel(label)); now.setLocNote(null); }} />
          </div>
          <LanguageChip />
          <Link href="/profile" aria-label={t('common.account')}
            className="pointer-events-auto flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white text-sm font-semibold text-signal shadow-lift">
            {user ? initials : <GuestIcon />}
          </Link>
        </div>
      </div>

      <BottomSheet
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        label={detailsOpen ? t('now.hideDetails') : t('now.whyReading')}
        floating={
          <>
          {/* The country only counts when the map is showing where the rider is. */}
          <Emergency country={now.followMe && now.limitKnown ? country : null} />
          <MapFab onClick={now.useMyLocation} disabled={now.locating} active={now.followMe}
            label={now.followMe ? t('now.useLocation') : t('now.recenter')}>
            <LocateIcon following={now.followMe} />
          </MapFab>
          </>
        }
        peek={
          <>
            <RiskVerdict verdict={verdict} size="lg" pending={(now.scoring || now.locating) && !result} />
            <p className="mt-2 truncate text-sm font-medium text-text">
              {now.locName || (now.locating ? t('common.locating') : '')}
            </p>
            {help && <p className="mt-1 text-sm text-muted">{help}</p>}
            {now.locNote && <p className="mt-2 rounded-lg bg-signal/5 px-3 py-2 text-xs text-signal">{now.locNote}</p>}
            {result && (
              <div className="mt-2 space-y-1 text-sm">
                <ReasonLine label={t('label.why')}
                  items={verdict.modelReasons.length ? verdict.modelReasons.map(t) : [t('now.noReasons')]} />
                {verdict.watchOuts.length > 0 && (
                  <ReasonLine label={t('label.watchOut')} items={verdict.watchOuts.map(t)} muted />
                )}
              </div>
            )}
            <button onClick={onStartRide}
              className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-signal text-lg font-bold text-white shadow-soft active:scale-[0.99]">
              <PlayIcon /> {t('label.startRide')}
            </button>
            <button onClick={() => setDetailsOpen(!detailsOpen)} aria-expanded={detailsOpen}
              className="mx-auto mt-1 flex min-h-11 items-center gap-1 px-3 text-sm font-medium text-signal">
              {detailsOpen ? t('now.hideDetails') : t('now.whyReading')}
              <span aria-hidden="true" className={`inline-block transition-transform duration-300 ${detailsOpen ? 'rotate-180' : ''}`}>▾</span>
            </button>
          </>
        }
      >
        {lastRide && save /* a ride just ended: that comes first */}
        {result && (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Metric label={t('now.detail.riding')} value={fmt.pct(result.behaviourScore)} />
              <Metric label={t('now.detail.area')} value={fmt.pct(result.spatialPrior)} />
              <Metric label={t('now.detail.combined')} value={fmt.pct(result.R)} highlight />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-text">{t('now.detail.drivers')}</h3>
              <TopFactors factors={result.topFactors} />
            </div>
            {result.conformalSet.length > 0 && (
              <p className="text-sm text-text">
                <span className="font-semibold">{t('now.detail.conformal')}: </span>
                {result.conformalSet.map((c) => t(`sev.${c}` as MessageKey)).join(' · ')}
              </p>
            )}
          </>
        )}
        {result?.severity && <SeverityLine severity={result.severity} country={country} />}
        <p className="text-xs text-muted">{fill(t('now.detail.auto'), {
          limit: now.limitKnown ? inUnit(features.Speed_Limit, unit) : '—', unit: t(unit === 'mph' ? 'ride.speedUnitMph' : 'ride.speedUnit'),
        })}</p>
        <div className="border-t border-line pt-3">
          <h3 className="mb-1 text-sm font-semibold text-text">{t('now.conditions')}</h3>
          <p className="mb-3 text-xs text-muted">{t('now.conditionsHelp')}</p>
          <MeasuredPanel features={features} unit={unit} limitKnown={now.limitKnown} />
        </div>
        {!lastRide && save}
        <MapCredit className="pt-1" />
      </BottomSheet>
    </div>
  );
}

function ReasonLine({ label, items, muted }: { label: string; items: string[]; muted?: boolean }) {
  return (
    <p className={muted ? 'text-muted' : 'text-text'}>
      <span className="font-semibold">{label}: </span>
      {items.join(' · ')}
    </p>
  );
}

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl py-2 ${highlight ? 'bg-signal/10' : 'bg-panel2'}`}>
      <div className={`font-num tabular text-base ${highlight ? 'text-signal' : 'text-text'}`}>{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}
function PlayIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>;
}

/** Account button for a guest: a person outline instead of initials. */
function GuestIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}
