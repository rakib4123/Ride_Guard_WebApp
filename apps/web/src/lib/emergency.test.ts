import { describe, it, expect } from 'vitest';
import { cleanPhone, emergencyNumbers, mapsLink, smsHref } from '@/lib/emergency';

const DHAKA = { lat: 23.81, lon: 90.41 };

describe('emergency numbers', () => {
  it('uses the number of the country the rider is in', () => {
    expect(emergencyNumbers('BD', DHAKA)).toEqual(['999']);
    expect(emergencyNumbers('US', null)).toEqual(['911']);
    expect(emergencyNumbers('DE', null)).toEqual(['112']);
  });

  it('offers both when the country is unknown near the Bangladesh–India border area', () => {
    expect(emergencyNumbers(null, DHAKA)).toEqual(['999', '112']);
  });

  it('falls back to the number mobiles accept most widely', () => {
    expect(emergencyNumbers(null, null)).toEqual(['112']);
  });
});

describe('texting a contact', () => {
  it('keeps only what a dialler needs, and refuses what is not a number', () => {
    expect(cleanPhone(' +880 1711-000 000 ')).toBe('+8801711000000');
    expect(cleanPhone('০১৭১১০০০০০০')).toBe('01711000000'); // Bengali digits
    expect(cleanPhone('mum')).toBeNull();
    expect(cleanPhone('123')).toBeNull();
  });

  it('puts the exact position in the message', () => {
    expect(mapsLink(DHAKA)).toBe('https://maps.google.com/?q=23.81000,90.41000');
    const href = smsHref('+8801711000000', `Help & hurry ${mapsLink(DHAKA)}`);
    expect(href.startsWith('sms:+8801711000000?&body=')).toBe(true);
    expect(decodeURIComponent(href.split('body=')[1])).toBe('Help & hurry https://maps.google.com/?q=23.81000,90.41000');
    expect(href.split('body=')[1]).not.toContain('&');
  });
});
