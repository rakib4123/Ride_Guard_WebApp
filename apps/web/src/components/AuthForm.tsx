'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useT } from '@/i18n/LocaleContext';
import type { MessageKey } from '@/i18n/messages/en';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { authErrorKey } from '@/lib/authError';
import { nextPath } from '@/lib/nav';
import { Card } from '@/components/Card';
import { LanguageToggle } from '@/components/LanguageToggle';

/** Sign in, or create an account. */
export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const t = useT();
  const router = useRouter();
  const signup = mode === 'signup';
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<MessageKey | null>(null);
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  // Carry ?next= over to the other form, so the rider still ends up where they started.
  const [search, setSearch] = useState('');
  useEffect(() => setSearch(window.location.search), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) { setErr('auth.notConfigured'); return; }
    setBusy(true); setErr(null); setCreated(false);
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email, password: pw })
        : await supabase.auth.signInWithPassword({ email, password: pw });
      if (error) setErr(authErrorKey(error));
      else if (data.session) router.replace(nextPath());
      // Supabase answers a taken email with a user that has no identities.
      else if (data.user?.identities?.length === 0) setErr('auth.err.exists');
      else setCreated(true);
    } catch {
      setErr('auth.err.offline');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 py-6">
      <Card>
        <h1 className="text-2xl font-bold text-text">{t(signup ? 'auth.signupTitle' : 'auth.welcome')}</h1>
        <p className="mb-4 mt-1 text-base text-muted">{t(signup ? 'auth.signupBody' : 'auth.welcomeBody')}</p>
        {!supabaseConfigured && <p className="mb-3 rounded-xl bg-risk-med/10 px-3 py-2 text-sm text-text">{t('auth.notConfigured')}</p>}
        <form onSubmit={submit} className="space-y-3">
          <Field label={t('auth.email')} type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field label={t(signup ? 'auth.passwordNew' : 'auth.password')} type="password" value={pw} onChange={setPw}
            autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 6 : undefined} />
          {err && <p role="alert" className="text-sm text-risk-high">{t(err)}</p>}
          {created && <p role="status" className="text-sm text-risk-low">{t('auth.checkEmail')}</p>}
          <button type="submit" disabled={busy}
            className="min-h-12 w-full rounded-xl bg-signal text-base font-semibold text-white disabled:opacity-50">
            {t(busy ? (signup ? 'auth.creating' : 'auth.signingIn') : (signup ? 'auth.createAccount' : 'profile.signIn'))}
          </button>
        </form>
        <p className="mt-3 text-center text-sm text-muted">
          {t(signup ? 'auth.haveAccount' : 'auth.newHere')}{' '}
          <Link href={`/${signup ? 'login' : 'signup'}${search}`} className="inline-flex min-h-11 items-center font-semibold text-signal">
            {t(signup ? 'profile.signIn' : 'auth.createAccount')}
          </Link>
        </p>
        <Link href="/now" className="flex min-h-11 items-center justify-center text-sm font-semibold text-muted">
          {t('auth.guest')}
        </Link>
      </Card>
      <LanguageToggle />
    </div>
  );
}

function Field({ label, type, value, onChange, autoComplete, minLength }: {
  label: string; type: string; value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-text">{label}</span>
      <input type={type} value={value} autoComplete={autoComplete} minLength={minLength} required
        onChange={(e) => onChange(e.target.value)}
        className="min-h-12 w-full rounded-xl border border-line bg-panel2 px-3 text-base text-text outline-none focus:border-signal" />
    </label>
  );
}
