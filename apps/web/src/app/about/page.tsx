'use client';

import { Card } from '@/components/Card';
import { useT } from '@/i18n/LocaleContext';
import type { MessageKey } from '@/i18n/messages/en';

/** Average score points (of 100) each measured factor added on the test set. */
const FACTOR_POINTS: { label: MessageKey; value: number }[] = [
  { label: 'about.factor.speed', value: 22.54 },
  { label: 'about.factor.phone', value: 12.09 },
  { label: 'about.factor.traffic', value: 3.54 },
  { label: 'about.factor.weather', value: 0.31 },
  { label: 'about.factor.road', value: 0.15 },
  { label: 'about.factor.dark', value: 0.05 },
];

export default function AboutPage() {
  const t = useT();
  const max = Math.max(...FACTOR_POINTS.map((s) => s.value));
  return (
    <>
      <Section title="about.what" body={['about.what.1']} />
      <Section title="about.nothing" body={['about.nothing.1']} />
      <Section title="about.numbers" body={['about.numbers.1', 'about.numbers.2', 'about.numbers.3', 'about.numbers.4']} />

      <Card title={t('about.raises')}>
        <p className="mb-3 text-sm text-muted">{t('about.raises.1')}</p>
        <ul className="space-y-3">
          {FACTOR_POINTS.map((s) => (
            <li key={s.label}>
              <div className="mb-1 flex items-baseline justify-between text-base text-text">
                <span>{t(s.label)}</span>
                <span className="font-num font-bold tabular">+{s.value.toFixed(2)}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-signal" style={{ width: `${(s.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Section title="about.where" body={['about.where.1', 'about.where.dhaka', 'about.where.gb', 'about.where.nyc', 'about.where.2']} />
      <Section title="about.severity" body={['about.severity.1']} />
      <Section title="about.around" body={['about.around.1', 'about.around.2', 'about.around.3', 'about.around.4']} />
      <Section title="about.sos" body={['about.sos.1']} />
      <Section title="about.data" body={['about.data.1', 'about.data.2', 'about.data.3']} />
      <p className="px-1 text-center text-sm text-muted">{t('about.credits')}</p>
    </>
  );
}

function Section({ title, body }: { title: MessageKey; body: MessageKey[] }) {
  const t = useT();
  return (
    <Card title={t(title)}>
      <div className="space-y-2 text-base leading-relaxed text-text">
        {body.map((k) => <p key={k}>{t(k)}</p>)}
      </div>
    </Card>
  );
}
