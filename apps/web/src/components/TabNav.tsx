'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/i18n/LocaleContext';
import type { MessageKey } from '@/i18n/messages/en';

const tabs: { href: string; label: MessageKey; icon: () => React.JSX.Element }[] = [
  { href: '/now', label: 'nav.now', icon: GaugeIcon },
  { href: '/route', label: 'nav.route', icon: RouteIcon },
  { href: '/map', label: 'nav.map', icon: MapIcon },
  { href: '/history', label: 'nav.trips', icon: HistoryIcon },
  { href: '/profile', label: 'nav.profile', icon: UserIcon },
];

export function TabNav({ inline = false }: { inline?: boolean }) {
  const path = usePathname();
  const t = useT();
  return (
    <nav className={inline ? '' : 'fixed inset-x-0 bottom-0 z-[1300] border-t border-line/70 bg-white/90 backdrop-blur-xl'}
      style={inline ? undefined : { paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto flex max-w-2xl">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = path === tab.href || (path === '/' && tab.href === '/now');
          return (
            <Link key={tab.href} href={tab.href}
              className="relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold tracking-tightish"
              style={{ color: active ? '#2563EB' : '#5B6675' }}>
              <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ${
                active ? 'bg-signal/10 scale-100' : 'scale-90'}`}>
                <Icon />
              </span>
              {t(tab.label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

const ic = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
function GaugeIcon() { return <svg {...ic}><path d="M12 14l3-3" /><path d="M3.5 18a9 9 0 1 1 17 0" /></svg>; }
function RouteIcon() { return <svg {...ic}><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h6a4 4 0 0 0 0-8H10a4 4 0 0 1 0-8h6" /></svg>; }
function MapIcon() { return <svg {...ic}><path d="M9 6l-6 3v12l6-3 6 3 6-3V6l-6 3-6-3z" /><path d="M9 6v12M15 9v12" /></svg>; }
function HistoryIcon() { return <svg {...ic}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 4v4h4" /><path d="M12 8v4l3 2" /></svg>; }
function UserIcon() { return <svg {...ic}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>; }
