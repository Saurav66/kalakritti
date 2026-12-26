import { Menu, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView } from '../types';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  isAdmin: boolean;
  userLabel: string | null;
  onSignIn: () => void;
  unreadMessages: number;
  announcementText?: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function Header({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  isAdmin,
  userLabel,
  onSignIn,
  unreadMessages,
  announcementText,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const navItems: { id: AppView; label: string; suffix?: string }[] = [
    { id: 'gallery', label: 'Shop' },
    { id: 'custom', label: 'Custom Orders' },
    { id: 'orders', label: 'Track Order' },
    {
      id: 'messages',
      label: 'Messages',
      suffix: unreadMessages > 0 ? `(${unreadMessages})` : undefined,
    },
  ];

  if (isAdmin) {
    navItems.push({ id: 'studio', label: 'Studio' });
  }

  const handleSelect = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-xl border-b border-oat">
      {announcementText && !bannerDismissed ? (
        <div className="bg-[#FFF067] text-[#07002F] text-[12px] font-semibold px-4 py-1.5 flex items-center justify-center gap-3 border-b border-[#07002F]/15">
          <span className="truncate">{announcementText}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="p-0.5 text-[#07002F]/70 hover:text-[#07002F] transition-colors cursor-pointer shrink-0"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="text-xl sm:text-[1.4rem] font-extrabold tracking-[-0.03em] text-ink hover:text-ochre transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          KalaKritti
        </button>

        {/* Single-line nav */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-[14px] font-semibold text-clay">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-ink border-[#F177A4]'
                    : 'border-transparent hover:text-ink hover:border-[#50B3FF]'
                }`}
              >
                {item.label}
                {item.suffix ? (
                  <span className="ml-1 text-rust font-bold tabular-nums">
                    {item.suffix}
                  </span>
                ) : null}
              </button>
            );
          })}
          {!userLabel ? (
            <button
              type="button"
              onClick={onSignIn}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-ink hover:border-[#50B3FF] transition-colors cursor-pointer"
            >
              Sign In
            </button>
          ) : null}
        </nav>

        {/* Actions (rounded-full utility pills & menu button 30px radius per spec) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-full border-2 border-oat bg-paper text-ink hover:border-[#50B3FF] hover:bg-[#FFF067] hover:text-[#07002F] flex items-center justify-center transition-colors cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light sky theme' : 'Switch to night sky theme'}
            title={theme === 'dark' ? 'Switch to light sky theme' : 'Switch to night sky theme'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-ink text-cta-fg text-sm font-bold hover:bg-[#F177A4] hover:text-[#07002F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Open shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden w-10 h-10 rounded-[30px] border-2 border-oat bg-paper text-ink hover:border-[#50B3FF] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="md:hidden border-t border-oat bg-card px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`block w-full text-left px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer rounded-full ${
                activeView === item.id
                  ? 'bg-[#D2E4FF] text-[#07002F]'
                  : 'text-clay hover:bg-linen hover:text-ink'
              }`}
            >
              {item.label} {item.suffix ?? ''}
            </button>
          ))}
          {!userLabel ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onSignIn();
              }}
              className="block w-full text-left px-4 py-2.5 text-sm font-bold text-sage hover:bg-sage-soft transition-colors cursor-pointer rounded-full"
            >
              Sign in with Phone
            </button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
