'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/i18n/LocaleContext';
import { Card } from '@/components/Card';

type InstallPrompt = Event & { prompt: () => Promise<unknown> };

// The browser makes its offer once, on whichever page is open; keep it for Profile.
const OFFER_EVENT = 'rideguard:install-offer';
let heldOffer: InstallPrompt | null = null;

export function holdInstallOffer(e: Event) {
  e.preventDefault();
  heldOffer = e as InstallPrompt;
  window.dispatchEvent(new Event(OFFER_EVENT));
}

/** Offers the home-screen version; hidden once RideGuard runs as an app. */
export function InstallApp() {
  const t = useT();
  const [installed, setInstalled] = useState(true);
  const [ios, setIos] = useState(false);
  const [offer, setOffer] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iPhone|iPad/.test(navigator.userAgent));
    const onOffer = () => setOffer(heldOffer);
    onOffer();
    const onDone = () => setInstalled(true);
    window.addEventListener(OFFER_EVENT, onOffer);
    window.addEventListener('appinstalled', onDone);
    return () => { window.removeEventListener(OFFER_EVENT, onOffer); window.removeEventListener('appinstalled', onDone); };
  }, []);
  if (installed) return null;
  return (
    <Card title={t('install.title')}>
      <p className="text-sm text-muted">{t(offer ? 'install.body' : ios ? 'install.ios' : 'install.other')}</p>
      {offer && (
        <button type="button" onClick={() => { void offer.prompt(); heldOffer = null; setOffer(null); }}
          className="mt-3 min-h-12 w-full rounded-xl bg-signal text-base font-semibold text-white">
          {t('install.button')}
        </button>
      )}
    </Card>
  );
}
