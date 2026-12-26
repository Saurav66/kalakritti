import { MessageCircle } from 'lucide-react';
import { buildWhatsappUrl } from '../lib/media';
import type { StoreSettings } from '../types';

interface WhatsappButtonProps {
  settings: StoreSettings;
  isAdmin: boolean;
  onOpenSettings: () => void;
}

export function WhatsappButton({ settings, isAdmin, onOpenSettings }: WhatsappButtonProps) {
  const url = buildWhatsappUrl(settings);

  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with KalaKritti Crafts on WhatsApp Business"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 pl-4 pr-5 py-3 rounded-full bg-[#1E7E45] text-white text-sm font-medium shadow-lg hover:bg-[#176637] transition-transform duration-200 hover:-translate-y-0.5"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">WhatsApp Us</span>
      </a>
    );
  }

  if (isAdmin) {
    return (
      <button
        type="button"
        onClick={onOpenSettings}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 pl-4 pr-5 py-3 rounded-full bg-ink text-cta-fg text-xs font-medium shadow-lg hover:opacity-90 transition-opacity cursor-pointer"
      >
        <MessageCircle className="w-4 h-4" />
        <span>Connect WhatsApp</span>
      </button>
    );
  }

  return null;
}
