'use client';

import { useCallback, useEffect, useState } from 'react';

/** Someone to text in an emergency. Kept on this phone only, never sent to RideGuard. */
export interface EmergencyContact { name: string; phone: string }

const KEY = 'rideguard.emergencyContact';

export function useEmergencyContact(): [EmergencyContact | null, (c: EmergencyContact | null) => void] {
  const [contact, setState] = useState<EmergencyContact | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
      if (typeof v?.phone === 'string') setState({ name: String(v.name ?? ''), phone: v.phone });
    } catch { /* blocked or damaged storage: no contact */ }
  }, []);
  const set = useCallback((c: EmergencyContact | null) => {
    setState(c);
    try {
      if (c) window.localStorage.setItem(KEY, JSON.stringify(c));
      else window.localStorage.removeItem(KEY);
    } catch { /* this session only */ }
  }, []);
  return [contact, set];
}
