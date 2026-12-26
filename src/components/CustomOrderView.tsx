import { ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CUSTOM_PALETTES } from '../data/catalog';
import { db, getAuthIdentifierEmail, handleFirestoreError, isVerifiedAuthUser, OperationType } from '../lib/firebase';
import { buildWhatsappUrl } from '../lib/media';
import {
  generateOrderNumber,
  LIMITS,
  sanitizeId,
  type StoreSettings,
  type UserProfile,
} from '../types';

interface CustomOrderViewProps {
  user: { uid: string; displayName: string | null; email: string | null; phoneNumber?: string | null; emailVerified: boolean } | null;
  profile: UserProfile | null;
  settings: StoreSettings;
  onSignIn: () => Promise<void>;
  onCreated: (orderId: string, orderNumber: string) => void;
}

const PRESET_TYPES = [
  { label: 'Birthday Return Gifts — POP Toy DIY Kits (15+ pcs)', estimate: 2100 },
  { label: 'Budget Party Favors — Diamond Art / Diyas (30+ pcs)', estimate: 1650 },
  { label: 'Corporate Gift Hampers with Logo Branding (25+ boxes)', estimate: 11500 },
  { label: 'Personalized Insulated Bags / Name Gifts', estimate: 1450 },
  { label: 'Wedding / Baby Shower Keepsake Favors', estimate: 3600 },
  { label: 'Custom Hand-Painted Sculpture / Decor', estimate: 1250 },
];

export function CustomOrderView({
  user,
  profile,
  settings,
  onSignIn,
  onCreated,
}: CustomOrderViewProps) {
  const [projectType, setProjectType] = useState(PRESET_TYPES[0].label);
  const [quantity, setQuantity] = useState(1);
  const [palette, setPalette] = useState(CUSTOM_PALETTES[0]);
  const [dimensions, setDimensions] = useState('14 cm figurine / standard gift box');
  const [targetDate, setTargetDate] = useState('');
  const [brief, setBrief] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (user || profile) {
      setName((prev) => prev || profile?.displayName || user?.displayName || '');
      setPhone((prev) => prev || user?.phoneNumber || profile?.phone || '');
      setAddress((prev) => prev || profile?.addressLine || '');
      setCity((prev) => prev || profile?.city || '');
      setPostalCode((prev) => prev || profile?.postalCode || '');
    }
  }, [user, profile]);

  const waUrl = buildWhatsappUrl(
    settings,
    `Namaste KalaKritti Crafts! Custom Order Inquiry:\n• Item: ${projectType} (Qty: ${quantity})\n• Palette: ${palette}\n• Size: ${dimensions}${targetDate ? `\n• Needed by: ${targetDate}` : ''}${brief.trim() ? `\n• Brief: ${brief.trim()}` : ''}`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      await onSignIn();
      return;
    }
    if (!isVerifiedAuthUser(user)) {
      setErrorMsg('Please verify your mobile number via OTP (or sign in with Google) to submit a custom order.');
      return;
    }
    if (brief.trim().length < 12) {
      setErrorMsg('Please share a short brief (at least 12 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = sanitizeId(`cust_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      const orderNumber = generateOrderNumber();
      const convoId = sanitizeId(`conv_${orderId}`);
      const selectedPreset = PRESET_TYPES.find((p) => p.label === projectType);
      const estSubtotal =
        (selectedPreset?.estimate ?? 1500) *
        (projectType.includes('Bulk') || projectType.includes('Wedding') ? 1 : Math.min(quantity, 20));

      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), {
        orderNumber,
        customerId: user.uid,
        customerName: name.trim().slice(0, LIMITS.NAME_MAX),
        customerEmail: getAuthIdentifierEmail(user),
        shippingPhone: phone.trim().slice(0, LIMITS.PHONE_MAX),
        shippingAddress: address.trim().slice(0, LIMITS.ADDRESS_MAX),
        shippingCity: city.trim().slice(0, LIMITS.CITY_MAX),
        shippingPostalCode: postalCode.trim().slice(0, LIMITS.POSTAL_MAX),
        orderType: 'custom',
        status: 'Order Placed',
        paymentMethod: 'whatsapp',
        paymentStatus: 'Pending Quote',
        subtotal: estSubtotal,
        shippingFee: 0,
        totalAmount: estSubtotal,
        itemCount: Math.max(1, Math.min(100, quantity)),
        itemsSummary: `${quantity}x ${projectType}`.slice(0, 295),
        customBrief: brief.trim().slice(0, LIMITS.BRIEF_MAX),
        customPalette: palette.slice(0, 120),
        customDimensions: dimensions.trim().slice(0, 120),
        targetDate: targetDate.slice(0, 40),
        makerNote: 'Brief received. We will confirm final pricing and color plan in Messages or WhatsApp.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'orders', orderId, 'updates', sanitizeId(`upd_init_${Date.now()}`)), {
        stage: 'Order Placed',
        note: `Custom commission submitted for ${quantity}x ${projectType}.`,
        authorId: user.uid,
        authorName: name.trim().slice(0, LIMITS.NAME_MAX),
        authorRole: 'customer',
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'conversations', convoId), {
        customerId: user.uid,
        customerName: name.trim().slice(0, LIMITS.NAME_MAX),
        customerEmail: getAuthIdentifierEmail(user),
        orderId,
        orderNumber,
        subject: `Custom Commission ${orderNumber}`.slice(0, LIMITS.SUBJECT_MAX),
        lastMessagePreview: brief.trim().slice(0, 190),
        lastSenderRole: 'customer',
        status: 'open',
        unreadByStudio: true,
        unreadByCustomer: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'conversations', convoId, 'messages', sanitizeId(`msg_init_${Date.now()}`)), {
        senderId: user.uid,
        senderName: name.trim().slice(0, LIMITS.NAME_MAX),
        senderRole: 'customer',
        body: `Project: ${projectType} (Qty: ${quantity})\nPalette: ${palette}\nSize: ${dimensions}\n${targetDate ? `Target Date: ${targetDate}\n` : ''}\nBrief: ${brief.trim()}`.slice(0, LIMITS.MESSAGE_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setSubmittedRef(orderNumber);
      setBrief('');
      onCreated(orderId, orderNumber);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'orders');
      } catch {
        setErrorMsg('Unable to submit your custom request right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <CheckCircle2 className="w-12 h-12 text-sage mx-auto mb-4" />
        <h1 className="font-display text-4xl font-medium text-ink mb-3">
          Commission request received
        </h1>
        <p className="text-sm sm:text-base text-clay leading-relaxed mb-6">
          Request <span className="font-mono font-medium text-ink">{submittedRef}</span> is logged in Track Order and opened in Messages.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1E7E45] text-white text-sm font-medium rounded-sm"
            >
              <MessageCircle className="w-4 h-4" />
              Send Photos on WhatsApp
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => setSubmittedRef(null)}
            className="px-5 py-2.5 border border-oat bg-card text-sm font-medium text-ink rounded-sm cursor-pointer"
          >
            New Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        <div className="lg:col-span-5">
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-ink leading-[1.08] mb-5">
            Custom orders & group DIY kits
          </h1>
          <p className="text-sm sm:text-base text-clay leading-relaxed mb-8">
            Tell us the occasion, color palette, and number of pieces or DIY watercolor boxes you need. You can also send reference images directly on WhatsApp Business.
          </p>

          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#1E7E45] text-white text-sm font-medium hover:bg-[#176637] transition-colors rounded-sm mb-8"
            >
              <MessageCircle className="w-4 h-4" />
              Share Reference Photos on WhatsApp
            </a>
          ) : null}

          <div className="space-y-5 pt-6 border-t border-oat text-sm">
            <div>
              <h3 className="font-semibold text-ink">No payment upfront</h3>
              <p className="text-clay mt-1 leading-relaxed">
                Approve your quote and swatches first, then pay safely via PayU, WhatsApp, or COD.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-ink">Live progress updates</h3>
              <p className="text-clay mt-1 leading-relaxed">
                Follow Sketching, Crafting, Painting & Glazing, and Shipping inside Track Order.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-card border border-oat p-6 sm:p-8 space-y-5">
          {!user ? (
            <div className="p-4 border-2 border-[#50B3FF]/50 bg-sage-soft rounded-[1rem] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">Sign in with your mobile number to track your custom order.</p>
              <button
                type="button"
                onClick={() => onSignIn()}
                className="px-4 py-2 rounded-full bg-[#07002F] dark:bg-[#50B3FF] text-[#FAFAFA] dark:text-[#07002F] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Verify Phone
              </button>
            </div>
          ) : null}

          <div>
            <label htmlFor="custom-type" className="block text-xs font-semibold text-ink mb-1.5">What are we crafting?</label>
            <select
              id="custom-type"
              value={projectType}
              onChange={(e) => setProjectType(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
            >
              {PRESET_TYPES.map((t) => <option key={t.label} value={t.label}>{t.label}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="custom-qty" className="block text-xs font-semibold text-ink mb-1.5">Quantity</label>
              <input
                id="custom-qty"
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink tabular-nums rounded-sm"
              />
            </div>
            <div>
              <label htmlFor="custom-palette" className="block text-xs font-semibold text-ink mb-1.5">Color Palette</label>
              <select
                id="custom-palette"
                value={palette}
                onChange={(e) => setPalette(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              >
                {CUSTOM_PALETTES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              maxLength={120}
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              placeholder="Preferred size / format"
              className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
            />
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
            />
          </div>

          <textarea
            required
            rows={4}
            maxLength={LIMITS.BRIEF_MAX}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="Describe your idea, names, flowers, watercolor shades, or kit details..."
            className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm resize-y"
          />

          <div className="pt-4 border-t border-oat space-y-3">
            <h3 className="text-xs font-semibold text-ink">Contact & Delivery</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={LIMITS.NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
              <input
                type="tel"
                maxLength={LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp / Phone Number"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
            </div>
            <input
              type="text"
              required
              maxLength={LIMITS.ADDRESS_MAX}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Delivery Address"
              className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={LIMITS.CITY_MAX}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
              <input
                type="text"
                required
                maxLength={LIMITS.POSTAL_MAX}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="PIN Code"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
            </div>
          </div>

          {errorMsg ? <p className="text-xs text-rust font-medium">{errorMsg}</p> : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 bg-ink text-cta-fg text-sm font-medium hover:bg-sage hover:text-white disabled:opacity-50 cursor-pointer rounded-sm transition-colors"
          >
            {submitting ? 'Submitting...' : user ? 'Submit Custom Request' : 'Sign in & Submit'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
