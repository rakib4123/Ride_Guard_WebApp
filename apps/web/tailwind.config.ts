import type { Config } from 'tailwindcss';
import { RISK_TOKENS } from './src/lib/riskTokens';

/**
 * RideGuard design system — "rider's instrument cluster".
 * Light and map-legible, but the floating UI reads like a premium motorcycle
 * dashboard: deep ink, hairline borders, layered depth, road-sign numerals,
 * and a precise green/amber/red risk ramp.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // A phone turned sideways, as on a handlebar mount: the sheet goes left, the map right.
      screens: { sideways: { raw: '(orientation: landscape) and (max-height: 500px) and (min-width: 560px)' } },
      colors: {
        ink: '#FFFFFF',     // text on the accent
        canvas: '#EDF1F7',  // page background (cool off-white)
        panel: '#FFFFFF',   // cards / sheets
        panel2: '#EFF3F8',  // inputs / subtle fills
        line: '#E1E6EF',    // hairline borders
        text: '#0B1220',    // primary text (deep ink)
        muted: '#5B6675',   // secondary text
        asphalt: '#14181D', // the ride screen after dark
        signal: '#2563EB',  // brand / primary / focus
        'signal-700': '#1D4ED8',
        // Sourced from RISK_TOKENS (src/lib/riskTokens.ts) so the measured,
        // WCAG-checked hexes live in exactly one place.
        risk: {
          low: RISK_TOKENS.Low.surface,
          med: RISK_TOKENS.Medium.surface,
          high: RISK_TOKENS.High.surface,
          unknown: RISK_TOKENS.Unknown.surface,
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
        num: ['var(--font-num)', 'var(--font-body)', 'sans-serif'],
      },
      borderRadius: { lg2: '0.875rem', xl2: '1.25rem', xl3: '1.5rem' },
      boxShadow: {
        soft: '0 1px 2px rgba(11,18,32,0.04), 0 1px 3px rgba(11,18,32,0.05)',
        card: '0 1px 2px rgba(11,18,32,0.04), 0 10px 26px -14px rgba(11,18,32,0.14)',
        lift: '0 1px 2px rgba(11,18,32,0.05), 0 16px 40px -18px rgba(11,18,32,0.20)',
        sheet: '0 -1px 2px rgba(11,18,32,0.04), 0 -16px 44px -20px rgba(11,18,32,0.22)',
        dial: '0 2px 8px rgba(11,18,32,0.06), 0 22px 48px -26px rgba(11,18,32,0.26)',
        focus: '0 0 0 4px rgba(37,99,235,0.18)',
      },
      letterSpacing: { tightish: '-0.01em' },
      transitionTimingFunction: { swift: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};
export default config;
