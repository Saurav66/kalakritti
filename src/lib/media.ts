import { DEFAULT_COLLECTIONS, type StoreSettings } from '../types';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  whatsappNumber: '',
  whatsappGreeting: 'Namaste KalaKritti Crafts! I would love to inquire about a handmade item or custom DIY kit.',
  instagramHandle: '',
  studioCity: 'India',
  studioEmail: 'sauravkumar3897@gmail.com',
  announcementText: 'POP Toy DIY kits & return gifts · Free shipping above ₹999 · Bulk rates on WhatsApp',
  freeShippingThreshold: 999,
  standardShippingFee: 79,
  collections: DEFAULT_COLLECTIONS,
};

export function normalizeWhatsappDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 18);
}

export function buildWhatsappUrl(
  settings: StoreSettings,
  customMessage?: string
): string | null {
  const digits = normalizeWhatsappDigits(settings.whatsappNumber || '');
  if (digits.length < 7) return null;
  const text = (customMessage || settings.whatsappGreeting || 'Hello KalaKritti Crafts!').trim();
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function isValidImageSrc(src?: string): boolean {
  if (!src) return false;
  if (src.startsWith('https://') || src.startsWith('http://') || src.startsWith('/')) {
    return true;
  }
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
}

/**
 * Compresses an uploaded image file to a crisp JPEG data URL under ~220 KB
 * so custom studio photos load fast and fit cleanly in Firestore /productImages.
 */
export async function compressProductImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP photo.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large (max 15 MB before compression).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = bitmapUrl;
    });

    const maxEdge = 960;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');

    ctx.fillStyle = '#F7F2EA';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.82;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > 290_000 && quality > 0.45) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 340_000) {
      const smaller = document.createElement('canvas');
      smaller.width = Math.max(1, Math.round(width * 0.72));
      smaller.height = Math.max(1, Math.round(height * 0.72));
      const sCtx = smaller.getContext('2d');
      if (sCtx) {
        sCtx.fillStyle = '#F7F2EA';
        sCtx.fillRect(0, 0, smaller.width, smaller.height);
        sCtx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
        dataUrl = smaller.toDataURL('image/jpeg', 0.74);
      }
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
