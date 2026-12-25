import type { MessageKey } from '@/i18n/messages/en';

const BY_CODE: Record<string, MessageKey> = {
  invalid_credentials: 'auth.err.credentials',
  email_not_confirmed: 'auth.err.unconfirmed',
  user_already_exists: 'auth.err.exists',
  email_exists: 'auth.err.exists',
  weak_password: 'auth.err.weak',
  over_request_rate_limit: 'auth.err.tooMany',
  over_email_send_rate_limit: 'auth.err.tooMany',
};

/** A sign-in or sign-up failure as a message the rider can act on. */
export function authErrorKey(e: { code?: string; status?: number; name?: string }): MessageKey {
  if (e.code && BY_CODE[e.code]) return BY_CODE[e.code];
  if (e.status === 429) return 'auth.err.tooMany';
  if (e.name === 'AuthRetryableFetchError') return 'auth.err.offline';
  return 'auth.err.other';
}
