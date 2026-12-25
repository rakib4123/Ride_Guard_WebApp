'use client';

/** Branded startup / loading screen. */
export function Splash() {
  return (
    <div className="fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-5 bg-signal text-white">
      <svg width="88" height="88" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3.5 18a9 9 0 1 1 17 0" />
        <path className="rg-needle" d="M12 14l3-3" />
      </svg>
      <p className="font-display text-4xl font-bold">RideGuard</p>
    </div>
  );
}
