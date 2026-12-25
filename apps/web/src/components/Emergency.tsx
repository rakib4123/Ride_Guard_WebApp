'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useMe } from '@/context/LocationContext';
import { useLocale } from '@/i18n/LocaleContext';
import { fill } from '@/i18n/fill';
import { emergencyNumbers, mapsLink, smsHref } from '@/lib/emergency';
import { useEmergencyContact } from '@/lib/emergencyContact';

/** A position older than this is "last known", not "here". */
const FRESH_MS = 60_000;

/**
 * The SOS button and its sheet: call for help, and tell someone where you are.
 * Two steps on purpose, so a pocket or a bump cannot place a call. It uses only
 * the phone's own GPS position (never a place picked on the map) and needs no
 * internet: calling and texting work without it.
 */
export function Emergency({ country, large = false }: {
  /** The country the rider is in, or null when not known. */
  country: string | null;
  /** Glove-sized, for the ride screen. */
  large?: boolean;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t('sos.open')} aria-haspopup="dialog"
        className={`pointer-events-auto flex flex-none items-center justify-center bg-risk-high font-bold text-white active:scale-95 ${
          large ? 'h-[4.5rem] w-24 rounded-2xl border-2 border-white text-2xl' : 'h-12 w-12 rounded-full text-sm shadow-lift'}`}>
        SOS
      </button>
      {open && createPortal(<EmergencySheet country={country} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function EmergencySheet({ country, onClose }: { country: string | null; onClose: () => void }) {
  const { locale, t } = useLocale();
  const { me } = useMe();
  const [contact] = useEmergencyContact();
  const [copied, setCopied] = useState(false);
  const first = useRef<HTMLAnchorElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const items = [...(dialog.current?.querySelectorAll<HTMLElement>('a, button') ?? [])];
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge) { e.preventDefault(); items[e.shiftKey ? items.length - 1 : 0]?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); back?.focus?.(); };
  }, [onClose]);

  const numbers = emergencyNumbers(country, me);
  const fresh = me != null && Date.now() - me.t < FRESH_MS;
  const time = me ? new Date(me.t).toLocaleTimeString(locale === 'bn' ? 'bn-BD' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  const text = me
    ? fill(t('sos.message'), { link: mapsLink(me), m: Math.max(5, Math.round(me.accuracyM)), time })
    : t('sos.messageNoPlace');

  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch { /* the rider closed the share sheet */ }
  };

  const big = 'flex min-h-14 w-full items-center justify-center rounded-2xl px-4 text-center text-lg font-bold active:scale-[0.99]';
  return (
    <div className="fixed inset-0 z-[1900] flex items-end justify-center bg-text/60" onClick={onClose}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="sos-title" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
        <h2 id="sos-title" className="text-xl font-bold text-text">{t('sos.title')}</h2>
        {numbers.map((n, i) => (
          <a key={n} ref={i === 0 ? first : undefined} href={`tel:${n}`} className={`${big} bg-risk-high text-white`}>
            {fill(t('sos.call'), { number: n })}
          </a>
        ))}
        {contact ? (
          <a href={smsHref(contact.phone, text)} className={`${big} bg-signal text-white`}>
            {fill(t('sos.text'), { name: contact.name || contact.phone })}
          </a>
        ) : (
          <Link href="/profile#emergency" onClick={onClose} className="flex min-h-11 items-center text-sm font-semibold text-signal">
            {t('sos.addContact')} →
          </Link>
        )}
        <button type="button" onClick={share} className={`${big} border border-line text-text`}>
          {copied ? t('sos.copied') : t('sos.share')}
        </button>
        <p className="text-sm text-text" role="status">
          {me
            ? fill(t(fresh ? 'sos.here' : 'sos.lastKnown'), {
              place: `${me.lat.toFixed(5)}, ${me.lon.toFixed(5)}`, m: Math.max(5, Math.round(me.accuracyM)), time,
            })
            : t('sos.noPlace')}
        </p>
        <button type="button" onClick={onClose} className="min-h-11 w-full text-sm font-semibold text-muted">{t('sos.close')}</button>
      </div>
    </div>
  );
}
