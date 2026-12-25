import { describe, it, expect } from 'vitest';
import { authErrorKey } from '@/lib/authError';

describe('authErrorKey', () => {
  it.each([
    [{ code: 'invalid_credentials' }, 'auth.err.credentials'],
    [{ code: 'email_not_confirmed' }, 'auth.err.unconfirmed'],
    [{ code: 'user_already_exists' }, 'auth.err.exists'],
    [{ code: 'weak_password' }, 'auth.err.weak'],
    [{ status: 429 }, 'auth.err.tooMany'],
    [{ name: 'AuthRetryableFetchError', status: 0 }, 'auth.err.offline'],
    [{ code: 'something_new', status: 500 }, 'auth.err.other'],
  ])('explains %j in the rider\'s words', (error, key) => {
    expect(authErrorKey(error)).toBe(key);
  });
});
