import { BookOpen, Flame, Mail, PenTool, Type, Sparkles } from 'lucide-react';
import type { Route } from '../hooks/useHashRoute';

interface Props {
  route: Route;
  navigate: (r: Route) => void;
  grimoireCount: number;
  hasSession: boolean;
}

const LINKS: { to: Route; label: string; Icon: typeof Flame; needsSession?: boolean }[] = [
  { to: 'forge', label: 'Dövme', Icon: Flame },
  { to: 'editor', label: 'Editör', Icon: PenTool, needsSession: true },
  { to: 'script', label: 'Yazı', Icon: Type },
  { to: 'letter', label: 'Mektup', Icon: Mail },
  { to: 'special', label: 'Özel', Icon: Sparkles },
  { to: 'grimoire', label: 'Grimoire', Icon: BookOpen },
];

export function Navbar({ route, navigate, grimoireCount, hasSession }: Props) {
  return (
    <header className="sticky top-0 z-40 border-b border-gold/10 bg-ink/75 backdrop-blur-md">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
        <button onClick={() => navigate('home')} className="group flex items-center gap-2.5" aria-label="Sigil Forge ana sayfa">
          <svg viewBox="0 0 40 40" className="h-7 w-7 transition-transform duration-700 group-hover:rotate-[120deg]">
            <circle cx="20" cy="20" r="18" fill="none" stroke="#C6A45C" strokeWidth="1" />
            <path d="M12 13 L28 28 L20 9 L13 28" fill="none" stroke="#C6A45C" strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="12" cy="13" r="2.2" fill="none" stroke="#E9DFC5" strokeWidth="1" />
          </svg>
          <span className="hidden whitespace-nowrap font-display text-[0.8rem] tracking-[0.35em] text-ivory min-[460px]:inline sm:text-sm">SIGIL FORGE</span>
        </button>
        <ul className="flex items-center gap-1 sm:gap-2">
          {LINKS.map(({ to, label, Icon, needsSession }) => {
            const active = route === to || (to === 'forge' && (route === 'seal' || route === 'construction'));
            const disabled = needsSession && !hasSession;
            return (
              <li key={to}>
                <button
                  disabled={disabled}
                  onClick={() => navigate(to)}
                  className={`relative flex items-center gap-2 px-2.5 py-2 font-display text-[0.62rem] uppercase tracking-[0.25em] transition-colors sm:px-3 ${
                    active ? 'text-gold' : 'text-mute hover:text-ivory'
                  } disabled:opacity-30`}
                >
                  <Icon size={16} strokeWidth={1.4} />
                  <span className="hidden sm:inline">{label}</span>
                  {to === 'grimoire' && grimoireCount > 0 && (
                    <span className="min-w-4 rounded-full border border-gold/40 px-1 text-[0.55rem] tracking-normal text-gold">
                      {grimoireCount}
                    </span>
                  )}
                  {active && <span className="absolute inset-x-2 -bottom-[9px] h-px bg-gold sm:-bottom-[13px]" />}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
