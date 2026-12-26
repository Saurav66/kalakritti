import { MessageCircle, Moon, Sun } from 'lucide-react';
import { buildWhatsappUrl } from '../lib/media';
import type { AppView, StoreSettings } from '../types';

interface FooterProps {
  settings: StoreSettings;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigate: (view: AppView) => void;
  userLabel: string | null;
  onSignOut: () => void;
  onSignIn: () => void;
}

export function Footer({
  settings,
  theme,
  onToggleTheme,
  onNavigate,
  userLabel,
  onSignOut,
  onSignIn,
}: FooterProps) {
  const waUrl = buildWhatsappUrl(settings);

  return (
    <footer className="border-t-2 border-oat bg-linen">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-14 pb-12 flex flex-col md:flex-row justify-between gap-12">
        <div className="max-w-sm">
          <div className="mb-3">
            <span className="text-3xl font-extrabold tracking-[-0.03em] text-ink">
              KalaKritti <span className="text-[#9D2F55] dark:text-[#F177A4]">Crafts</span>
            </span>
          </div>
          <p className="text-sm text-clay leading-relaxed mb-5">
            DIY kids coloring toys, dozens of publishable designs, non-toxic Tempera colors, artist brushes, and return-gift packs crafted with care.
          </p>
          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border-2 border-[#07002F]/15 bg-card text-xs font-bold text-ink hover:bg-[#53E84D] hover:text-[#07002F] hover:border-[#07002F] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#1E7E45]" />
              WhatsApp Business (+{settings.whatsappNumber})
            </a>
          ) : null}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 text-sm">
          <div>
            <h4 className="font-bold text-ink mb-3.5 text-xs tracking-wide uppercase font-mono">Shop</h4>
            <ul className="space-y-2.5 text-clay font-medium">
              <li>
                <button type="button" onClick={() => onNavigate('gallery')} className="hover:text-ink transition-colors cursor-pointer">
                  All Designs &amp; Kits
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('custom')} className="hover:text-ink transition-colors cursor-pointer">
                  Custom &amp; Bulk Orders
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-ink mb-3.5 text-xs tracking-wide uppercase font-mono">Customer Care</h4>
            <ul className="space-y-2.5 text-clay font-medium">
              <li>
                <button type="button" onClick={() => onNavigate('orders')} className="hover:text-ink transition-colors cursor-pointer">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('messages')} className="hover:text-ink transition-colors cursor-pointer">
                  Studio Messages
                </button>
              </li>
              {settings.instagramHandle ? (
                <li className="text-clay">{settings.instagramHandle}</li>
              ) : null}
            </ul>
          </div>

          <div className="space-y-4">
            <div>
              <h4 className="font-bold text-ink mb-2.5 text-xs tracking-wide uppercase font-mono">Account</h4>
              {userLabel ? (
                <div className="space-y-1.5 text-clay font-medium">
                  <p className="truncate max-w-[180px] font-mono text-xs" title={userLabel}>{userLabel}</p>
                  <button type="button" onClick={onSignOut} className="text-rust hover:underline cursor-pointer">
                    Sign out
                  </button>
                </div>
              ) : (
                <button type="button" onClick={onSignIn} className="text-sage font-bold hover:underline cursor-pointer">
                  Sign in with Phone
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-card border border-oat text-xs font-bold text-ink hover:border-[#50B3FF] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Light Sky Mode' : 'Night Sky Mode'}
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-oat">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-clay font-medium">
          <span>© 2026 KalaKritti Crafts{settings.studioCity ? ` · ${settings.studioCity}` : ''}</span>
          <span>PayU Secured · Cash on Delivery · WhatsApp Business</span>
        </div>
      </div>
    </footer>
  );
}
