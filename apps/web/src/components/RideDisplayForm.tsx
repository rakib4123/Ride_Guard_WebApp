'use client';

import { useT } from '@/i18n/LocaleContext';
import { useRidePrefs } from '@/hooks/useRidePrefs';
import { DISPLAYS, UNITS, VIEWS, type RidePrefs } from '@/lib/ridePrefs';
import { Segmented } from '@/components/Segmented';

/** How the ride screen looks. Set while parked, so nothing needs adjusting on the road. */
export function RideDisplayForm() {
  const t = useT();
  const [prefs, setPrefs] = useRidePrefs();
  const set = (p: Partial<RidePrefs>) => setPrefs({ ...prefs, ...p });
  return (
    <div className="space-y-4">
      <Row label={t('prefs.view')} help={t(`prefs.view.${prefs.view}.help`)}>
        <Segmented label={t('prefs.view')} value={prefs.view} options={VIEWS} onChange={(view) => set({ view })}
          labelOf={(v) => t(`prefs.view.${v}`)} />
      </Row>
      <Row label={t('prefs.display')} help={t(`prefs.display.${prefs.display}.help`)}>
        <Segmented label={t('prefs.display')} value={prefs.display} options={DISPLAYS} onChange={(display) => set({ display })}
          labelOf={(v) => t(`prefs.display.${v}`)} />
      </Row>
      <Row label={t('prefs.unit')} help={prefs.unit === 'auto' ? t('prefs.unit.autoHelp') : null}>
        <Segmented label={t('prefs.unit')} value={prefs.unit} options={UNITS} onChange={(unit) => set({ unit })}
          labelOf={(v) => (v === 'auto' ? t('prefs.auto') : t(v === 'mph' ? 'ride.speedUnitMph' : 'ride.speedUnit'))} />
      </Row>
    </div>
  );
}

function Row({ label, help, children }: { label: string; help: string | null; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-text">{label}</p>
      {children}
      {help && <p className="mt-1.5 text-sm text-muted">{help}</p>}
    </div>
  );
}
