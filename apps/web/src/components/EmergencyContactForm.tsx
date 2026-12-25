'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/i18n/LocaleContext';
import { cleanPhone } from '@/lib/emergency';
import { useEmergencyContact } from '@/lib/emergencyContact';

const input = 'min-h-11 w-full rounded-xl border border-line bg-panel2 px-3 text-sm text-text outline-none focus:border-signal';

/** Who the SOS button texts. */
export function EmergencyContactForm() {
  const t = useT();
  const [contact, setContact] = useEmergencyContact();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState<'saved' | 'invalid' | null>(null);
  useEffect(() => { setName(contact?.name ?? ''); setPhone(contact?.phone ?? ''); }, [contact]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanPhone(phone);
    if (!clean) { setNote('invalid'); return; }
    setContact({ name: name.trim(), phone: clean });
    setNote('saved');
  };
  return (
    <form onSubmit={save} className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted">{t('sos.contactName')}</span>
        <input className={input} value={name} autoComplete="off" onChange={(e) => { setName(e.target.value); setNote(null); }} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted">{t('sos.contactPhone')}</span>
        <input className={input} type="tel" value={phone} autoComplete="off" required aria-invalid={note === 'invalid'}
          onChange={(e) => { setPhone(e.target.value); setNote(null); }} />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="min-h-11 flex-1 rounded-xl bg-signal px-4 text-sm font-semibold text-white">{t('common.save')}</button>
        {contact && (
          <button type="button" onClick={() => { setContact(null); setNote(null); }}
            className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-text">{t('sos.contactRemove')}</button>
        )}
      </div>
      {note && (
        <p role="status" className={`text-sm ${note === 'invalid' ? 'text-risk-high' : 'text-muted'}`}>
          {t(note === 'invalid' ? 'sos.contactInvalid' : 'sos.contactSaved')}
        </p>
      )}
    </form>
  );
}
