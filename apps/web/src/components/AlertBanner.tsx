'use client';

import type { AlertItem } from '@/context/AlertsContext';
import { useT } from '@/i18n/LocaleContext';
import { RISK_TOKENS } from '@/lib/riskTokens';

/** A warning, over everything else and readable from the saddle. On a phone held sideways it leaves the speed uncovered. */
export function AlertBanner({ alert, onClose }: { alert: AlertItem | null; onClose: () => void }) {
  const t = useT();
  if (!alert) return null;
  // Same measured pairs as the verdict band: amber takes ink, never white.
  const token = RISK_TOKENS[alert.level === 'high' ? 'High' : 'Medium'];
  return (
    <div className="fixed inset-x-0 top-0 z-[2000] flex min-h-32 landscape:right-1/2 items-center gap-4 px-5 pb-4 shadow-dial"
      style={{ background: token.surface, color: token.onSurface, paddingTop: 'max(1rem, env(safe-area-inset-top))' }} role="alert">
      <span className="shrink-0 text-5xl leading-none" aria-hidden="true">{token.icon}</span>
      <span className="flex-1 text-2xl font-bold leading-tight">{alert.message}</span>
      <button onClick={onClose} aria-label={t('alert.dismiss')}
        className="flex h-14 w-14 flex-none items-center justify-center text-2xl">✕</button>
    </div>
  );
}
