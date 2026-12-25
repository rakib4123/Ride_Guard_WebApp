'use client';

import { useEffect } from 'react';
import { holdInstallOffer } from '@/components/InstallApp';

/** Keeps a copy of the app on the phone so it opens without a signal (public/sw.js). */
export function ServiceWorker() {
  useEffect(() => {
    window.addEventListener('beforeinstallprompt', holdInstallOffer);
    return () => window.removeEventListener('beforeinstallprompt', holdInstallOffer);
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let timer: number | undefined;
    navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`).then((reg) => {
      const share = () => (reg.installing ?? reg.waiting ?? reg.active)?.postMessage({
        assets: performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.includes('/_next/static/')),
      });
      // Once the map and fonts have loaded too; they are not named in the page itself.
      timer = window.setTimeout(share, 6_000);
    }).catch(() => { /* private mode or blocked: the app works, only not offline */ });
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
