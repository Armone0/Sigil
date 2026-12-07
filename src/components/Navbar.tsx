import { BookOpen, Flame, Mail, Type } from 'lucide-react';
import type { Route } from '../hooks/useHashRoute';

interface Props {
  route: Route;
  navigate: (r: Route) => void;
  grimoireCount: number;
}

/**
 * Four places, by what you came to do:
 *   Mühür    — forge a seal (one name, two names, birth hour), see it, edit it
 *   Yazı     — the writing workshop and stickers
 *   Mektup   — write, open and keep sealed letters
 *   Grimoire — everything you saved
 */
const LINKS: { to: Route; label: string; Icon: typeof Flame; also?: Route[] }[] = [
  { to: 'forge', label: 'Mühür', Icon: Flame, also: ['seal', 'construction', 'editor'] },
  { to: 'script', label: 'Yazı', Icon: Type },
  { to: 'letter', label: 'Mektup', Icon: Mail },
  { to: 'grimoire', label: 'Grimoire', Icon: BookOpen },
];

const isActive = (route: Route, l: (typeof LINKS)[number]) => route === l.to || !!l.also?.includes(route);

function Count({ n }: { n: number }) {
  return n > 0 ? <span className="min-w-4 rounded-full border border-gold/40 px-1 text-center text-[0.55rem] leading-4 tracking-normal text-gold">{n}</span> : null;
}

export function Navbar({ route, navigate, grimoireCount }: Props) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gold/10 bg-ink/75 backdrop-blur-md">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
          <button onClick={() => navigate('home')} className="group flex items-center gap-2.5" aria-label="Sigil Forge ana sayfa">
            <svg viewBox="0 0 40 40" className="h-7 w-7 transition-transform duration-700 group-hover:rotate-[120deg]">
              <circle cx="20" cy="20" r="18" fill="none" stroke="#C6A45C" strokeWidth="1" />
              <path d="M12 13 L28 28 L20 9 L13 28" fill="none" stroke="#C6A45C" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="12" cy="13" r="2.2" fill="none" stroke="#E9DFC5" strokeWidth="1" />
            </svg>
            <span className="whitespace-nowrap font-display text-[0.8rem] tracking-[0.35em] text-ivory sm:text-sm">SIGIL FORGE</span>
          </button>
          {/* desktop / tablet: labelled links in the top bar */}
          <ul className="hidden items-center gap-2 sm:flex">
            {LINKS.map((l) => {
              const active = isActive(route, l);
              return (
                <li key={l.to}>
                  <button
                    onClick={() => navigate(l.to)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex items-center gap-2 px-3 py-2 font-display text-[0.62rem] uppercase tracking-[0.25em] transition-colors ${active ? 'text-gold' : 'text-mute hover:text-ivory'}`}
                  >
                    <l.Icon size={16} strokeWidth={1.4} />
                    <span>{l.label}</span>
                    {l.to === 'grimoire' && <Count n={grimoireCount} />}
                    {active && <span className="absolute inset-x-2 -bottom-[13px] h-px bg-gold" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      {/* phone: a labelled tab bar within thumb's reach */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/15 bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden" aria-label="Ana menü">
        <ul className="grid grid-cols-4">
          {LINKS.map((l) => {
            const active = isActive(route, l);
            return (
              <li key={l.to}>
                <button
                  onClick={() => navigate(l.to)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-16 w-full flex-col items-center justify-center gap-1 transition-colors ${active ? 'text-gold' : 'text-mute active:text-ivory'}`}
                >
                  {active && <span className="absolute inset-x-6 top-0 h-px bg-gold" />}
                  <span className="relative">
                    <l.Icon size={19} strokeWidth={1.4} />
                    {l.to === 'grimoire' && grimoireCount > 0 && (
                      <span className="absolute -right-3 -top-1.5">
                        <Count n={grimoireCount} />
                      </span>
                    )}
                  </span>
                  <span className="font-display text-[0.55rem] tracking-[0.18em] uppercase">{l.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
