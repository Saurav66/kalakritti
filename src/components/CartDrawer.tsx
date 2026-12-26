import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CraftArtwork } from './CraftArtwork';
import { db, getAuthIdentifierEmail, handleFirestoreError, isVerifiedAuthUser, OperationType } from '../lib/firebase';
import { buildWhatsappUrl } from '../lib/media';
import {
  formatINR,
  generateOrderNumber,
  LIMITS,
  sanitizeId,
  type CartItem,
  type PaymentMethod,
  type StoreSettings,
  type UserProfile,
} from '../types';

interface PayuStatus {
  configured: boolean;
  mode: 'test' | 'production';
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  productImages: Record<string, string>;
  settings: StoreSettings;
  payuStatus: PayuStatus;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onClearCart: () => void;
  user: { uid: string; displayName: string | null; email: string | null; phoneNumber?: string | null; emailVerified: boolean } | null;
  profile: UserProfile | null;
  onSignIn: () => Promise<void>;
  onOrderCreated: (orderId: string, orderNumber: string) => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  productImages,
  settings,
  payuStatus,
  onUpdateQty,
  onRemove,
  onClearCart,
  user,
  profile,
  onSignIn,
  onOrderCreated,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(payuStatus.configured ? 'payu' : 'cod');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [placedOrder, setPlacedOrder] = useState<{
    id: string;
    number: string;
    total: number;
    method: PaymentMethod;
  } | null>(null);

  useEffect(() => {
    if (open && step === 'success' && items.length > 0) {
      setStep('cart');
    }
  }, [open, items.length, step]);

  useEffect(() => {
    if (user || profile) {
      setName((prev) => prev || profile?.displayName || user?.displayName || '');
      setPhone((prev) => prev || user?.phoneNumber || profile?.phone || '');
      setAddress((prev) => prev || profile?.addressLine || '');
      setCity((prev) => prev || profile?.city || '');
      setPostalCode((prev) => prev || profile?.postalCode || '');
    }
  }, [user, profile]);

  if (!open) return null;

  const freeShipThreshold = settings.freeShippingThreshold ?? 999;
  const standardShipping = settings.standardShippingFee ?? 79;
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee = subtotal === 0 || subtotal >= freeShipThreshold ? 0 : standardShipping;
  const totalAmount = subtotal + shippingFee;
  const freeShipRemaining = Math.max(0, freeShipThreshold - subtotal);

  const buildOrderWhatsappText = (orderNumber: string) => {
    const lines = items.map(
      (i) => `• ${i.quantity}x ${i.product.title} — ${formatINR(i.product.price * i.quantity)}${i.note ? ` (${i.note})` : ''}`
    );
    return `Namaste KalaKritti Crafts! Order ${orderNumber}:\n${lines.join('\n')}\nTotal: ${formatINR(totalAmount)}\nShip to: ${name || 'Customer'}, ${city || ''}`;
  };

  const quickBagWaUrl = buildWhatsappUrl(
    settings,
    `Namaste KalaKritti Crafts! I would like to order:\n${items.map((i) => `• ${i.quantity}x ${i.product.title} (${formatINR(i.product.price * i.quantity)})`).join('\n')}\nEstimated Total: ${formatINR(totalAmount)}`
  );

  const submitPayuRedirect = (actionUrl: string, params: Record<string, string>) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = actionUrl;
    form.style.display = 'none';
    Object.entries(params).forEach(([k, v]) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = k;
      input.value = v;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      await onSignIn();
      return;
    }
    if (!isVerifiedAuthUser(user)) {
      setErrorMsg('Please verify your mobile number via OTP (or sign in with Google) to complete checkout.');
      return;
    }
    if (items.length === 0) {
      setErrorMsg('Your bag is empty.');
      return;
    }
    if (name.trim().length < 2 || address.trim().length < 5 || city.trim().length < 2 || postalCode.trim().length < 4) {
      setErrorMsg('Please fill in your full delivery name, address, city, and postal code.');
      return;
    }
    if (paymentMethod === 'payu' && !payuStatus.configured) {
      setErrorMsg('PayU merchant keys are not connected yet. Add PAYU_MERCHANT_KEY and PAYU_MERCHANT_SALT in Secrets, or select Cash on Delivery / WhatsApp.');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = sanitizeId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      const orderNumber = generateOrderNumber();
      const txnid = sanitizeId(`KK${Date.now()}${Math.floor(10 + Math.random() * 89)}`);
      const itemsSummary = items
        .map((i) => `${i.quantity}x ${i.product.title}`)
        .join(', ')
        .slice(0, 295);

      const paymentStatus =
        paymentMethod === 'payu'
          ? 'Pending PayU'
          : paymentMethod === 'whatsapp'
            ? 'Pending Quote'
            : 'Cash on Delivery';

      const paymentRef =
        paymentMethod === 'payu'
          ? txnid
          : paymentMethod === 'whatsapp'
            ? 'WHATSAPP-CONFIRM'
            : 'COD-ON-DELIVERY';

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
        orderType: 'store',
        status: 'Order Placed',
        paymentMethod,
        paymentStatus,
        paymentRef,
        subtotal,
        shippingFee,
        totalAmount,
        itemCount,
        itemsSummary,
        makerNote:
          paymentMethod === 'payu'
            ? 'Awaiting PayU payment confirmation.'
            : paymentMethod === 'whatsapp'
              ? 'Order logged! Please tap Confirm on WhatsApp Business to finalize payment & custom notes.'
              : 'Thank you for ordering from KalaKritti Crafts. Pay upon delivery.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      items.forEach((item, index) => {
        const itemId = sanitizeId(`item_${index}_${item.product.id}`).slice(0, 120);
        const payload: Record<string, unknown> = {
          orderId,
          customerId: user.uid,
          productId: sanitizeId(item.product.id),
          title: item.product.title.slice(0, LIMITS.TITLE_MAX),
          category: item.product.category.slice(0, 40),
          artKey: sanitizeId(item.product.artKey) || 'floral_bust_kit',
          unitPrice: item.product.price,
          quantity: item.quantity,
        };
        if (item.note) payload.note = item.note.slice(0, LIMITS.NOTE_MAX);
        batch.set(doc(db, 'orders', orderId, 'items', itemId), payload);
      });

      batch.set(doc(db, 'orders', orderId, 'updates', sanitizeId(`upd_init_${Date.now()}`)), {
        stage: 'Order Placed',
        note: `Order ${orderNumber} created via ${
          paymentMethod === 'payu'
            ? 'PayU Checkout'
            : paymentMethod === 'whatsapp'
              ? 'WhatsApp Business confirmation'
              : 'Cash on Delivery'
        }.`,
        authorId: user.uid,
        authorName: name.trim().slice(0, LIMITS.NAME_MAX),
        authorRole: 'customer',
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      // Save shipping profile quietly
      try {
        const profBatch = writeBatch(db);
        const profRef = doc(db, 'users', user.uid);
        if (profile) {
          profBatch.update(profRef, {
            displayName: name.trim().slice(0, LIMITS.NAME_MAX),
            phone: phone.trim().slice(0, LIMITS.PHONE_MAX),
            addressLine: address.trim().slice(0, LIMITS.ADDRESS_MAX),
            city: city.trim().slice(0, LIMITS.CITY_MAX),
            postalCode: postalCode.trim().slice(0, LIMITS.POSTAL_MAX),
            updatedAt: serverTimestamp(),
          });
        } else {
          profBatch.set(profRef, {
            uid: user.uid,
            displayName: name.trim().slice(0, LIMITS.NAME_MAX),
            email: getAuthIdentifierEmail(user),
            phone: phone.trim().slice(0, LIMITS.PHONE_MAX),
            addressLine: address.trim().slice(0, LIMITS.ADDRESS_MAX),
            city: city.trim().slice(0, LIMITS.CITY_MAX),
            postalCode: postalCode.trim().slice(0, LIMITS.POSTAL_MAX),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await profBatch.commit();
      } catch {
        // Optional convenience
      }

      if (paymentMethod === 'payu') {
        const res = await fetch('/api/payu/create-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            txnid,
            orderId,
            amount: totalAmount,
            productinfo: `KalaKritti Order ${orderNumber}`,
            firstname: name.trim().split(' ')[0] || 'Customer',
            email: getAuthIdentifierEmail(user),
            phone: phone.trim() || '9999999999',
          }),
        });
        const data = (await res.json()) as {
          actionUrl?: string;
          params?: Record<string, string>;
          error?: string;
        };
        if (!res.ok || !data.actionUrl || !data.params) {
          throw new Error(data.error || 'Could not initialize PayU payment session.');
        }
        onClearCart();
        submitPayuRedirect(data.actionUrl, data.params);
        return;
      }

      setPlacedOrder({ id: orderId, number: orderNumber, total: totalAmount, method: paymentMethod });
      const waConfirmUrl = paymentMethod === 'whatsapp'
        ? buildWhatsappUrl(settings, buildOrderWhatsappText(orderNumber))
        : null;
      onClearCart();
      setStep('success');
      onOrderCreated(orderId, orderNumber);

      if (waConfirmUrl) {
        window.open(waConfirmUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('PayU')) {
        setErrorMsg(error.message);
      } else {
        try {
          handleFirestoreError(error, OperationType.WRITE, 'orders');
        } catch {
          setErrorMsg('Could not place your order right now. Please try again.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('cart');
    setErrorMsg('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-md" onClick={resetAndClose}>
      <aside
        className="w-full max-w-md bg-card h-full shadow-2xl border-l-2 border-[#50B3FF] flex flex-col animate-slide-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag and Checkout"
      >
        <div className="px-6 py-4 border-b border-oat flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {step === 'checkout' ? (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="p-1.5 -ml-1.5 text-clay hover:text-ink cursor-pointer"
                aria-label="Back to bag"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : null}
            <h2 className="font-display text-2xl font-medium text-ink">
              {step === 'cart' ? `Your Bag (${itemCount})` : step === 'checkout' ? 'Checkout' : 'Order Placed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 text-clay hover:text-ink cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'cart' ? (
          <>
            <div className="px-6 py-2.5 bg-linen border-b border-oat text-xs text-clay">
              {freeShipRemaining > 0 ? (
                <span>
                  Add <strong className="text-ink tabular-nums">{formatINR(freeShipRemaining)}</strong> more for free shipping.
                </span>
              ) : items.length > 0 ? (
                <span className="text-sage font-medium">Free shipping unlocked.</span>
              ) : (
                <span>Free shipping on orders above {formatINR(freeShipThreshold)}.</span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {items.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-display text-2xl text-ink mb-2">Your bag is empty</p>
                  <p className="text-sm text-clay mb-6">
                    Add a DIY kit, finished craft, or watercolor set to begin.
                  </p>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-6 py-2.5 bg-ink text-cta-fg text-sm font-medium rounded-sm cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <div key={item.product.id} className="flex gap-4 pb-5 border-b border-oat/80">
                    <div className="w-20 h-20 overflow-hidden border border-oat bg-linen shrink-0">
                      <CraftArtwork
                        imageUrl={item.product.imageUrl}
                        customDataUrl={productImages[item.product.id]}
                        alt={item.product.title}
                        compact
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-ink leading-snug">
                          {item.product.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemove(item.product.id)}
                          className="text-clay hover:text-rust p-1 cursor-pointer"
                          aria-label={`Remove ${item.product.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-clay mt-0.5">{item.product.category}</p>
                      {item.note ? (
                        <p className="text-xs text-plum mt-1 truncate">Note: {item.note}</p>
                      ) : null}
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-oat bg-card rounded-sm">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.product.id, -1)}
                            className="p-1.5 text-clay hover:text-ink cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-medium tabular-nums text-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.product.id, 1)}
                            className="p-1.5 text-clay hover:text-ink cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-medium text-ink tabular-nums">
                          {formatINR(item.product.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 ? (
              <div className="px-6 py-5 border-t border-oat bg-card space-y-3">
                <div className="flex justify-between text-sm text-clay">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-ink">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm text-clay">
                  <span>Shipping</span>
                  <span className="font-mono tabular-nums text-ink">
                    {shippingFee === 0 ? 'Free' : formatINR(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-ink pt-2 border-t border-oat">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatINR(totalAmount)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-3 bg-ink text-cta-fg text-sm font-medium hover:bg-sage hover:text-white transition-colors cursor-pointer rounded-sm"
                >
                  Proceed to Checkout
                </button>
                {quickBagWaUrl ? (
                  <a
                    href={quickBagWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1E7E45] text-white text-xs font-medium hover:bg-[#176637] transition-colors rounded-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Send Bag on WhatsApp Business
                  </a>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        {step === 'checkout' ? (
          <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {!user ? (
                <div className="p-4 border-2 border-[#50B3FF]/50 bg-sage-soft rounded-[1rem] space-y-2.5">
                  <p className="text-sm font-bold text-ink">
                    Verify your mobile number to track orders &amp; payment
                  </p>
                  <button
                    type="button"
                    onClick={() => onSignIn()}
                    className="w-full py-2.5 rounded-full bg-[#07002F] dark:bg-[#50B3FF] text-[#FAFAFA] dark:text-[#07002F] text-sm font-bold cursor-pointer"
                  >
                    Sign in with Phone (OTP)
                  </button>
                </div>
              ) : null}

              <div>
                <h3 className="text-xs font-semibold text-ink mb-3">Delivery Details</h3>
                <div className="space-y-3">
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-ink"
                  />
                  <input
                    type="tel"
                    required
                    maxLength={LIMITS.PHONE_MAX}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile Number (for PayU & courier updates)"
                    className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-ink"
                  />
                  <textarea
                    required
                    rows={2}
                    maxLength={LIMITS.ADDRESS_MAX}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street Address, House / Landmark"
                    className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-ink resize-none"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.CITY_MAX}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-ink"
                    />
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.POSTAL_MAX}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="PIN Code"
                      className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-ink"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-oat">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-ink">Payment Method</h3>
                  <span className="inline-flex items-center gap-1 text-[11px] text-sage font-medium">
                    <Lock className="w-3 h-3" /> PayU Secured
                  </span>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('payu')}
                    className={`w-full text-left p-3.5 border rounded-sm flex items-start gap-3 cursor-pointer transition-colors ${
                      paymentMethod === 'payu'
                        ? 'border-ink bg-linen'
                        : 'border-oat bg-card hover:border-clay/50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-ink mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        PayU — UPI, Cards, NetBanking & Wallets
                      </p>
                      <p className="text-xs text-clay mt-0.5">
                        {payuStatus.configured
                          ? `Connected (${payuStatus.mode === 'production' ? 'Live' : 'Test Sandbox'}). You will be redirected securely to PayU.`
                          : 'Awaiting merchant keys (PAYU_MERCHANT_KEY & PAYU_MERCHANT_SALT in Secrets).'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('whatsapp')}
                    className={`w-full text-left p-3.5 border rounded-sm flex items-start gap-3 cursor-pointer transition-colors ${
                      paymentMethod === 'whatsapp'
                        ? 'border-sage bg-sage-soft'
                        : 'border-oat bg-card hover:border-clay/50'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4 text-[#25A55C] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-ink">Confirm & Pay via WhatsApp Business</p>
                      <p className="text-xs text-clay mt-0.5">
                        Saves your order here and opens WhatsApp directly with our studio.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`w-full text-left p-3.5 border rounded-sm flex items-start gap-3 cursor-pointer transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-ink bg-linen'
                        : 'border-oat bg-card hover:border-clay/50'
                    }`}
                  >
                    <Truck className="w-4 h-4 text-ink mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-ink">Cash on Delivery (COD)</p>
                      <p className="text-xs text-clay mt-0.5">
                        Pay {formatINR(totalAmount)} at your doorstep when your box arrives.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {errorMsg ? <p className="text-xs text-rust font-medium">{errorMsg}</p> : null}
            </div>

            <div className="px-6 py-5 border-t border-oat bg-card space-y-3">
              <div className="flex justify-between text-base font-semibold text-ink">
                <span>Total Due</span>
                <span className="font-mono tabular-nums">{formatINR(totalAmount)}</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-ink text-cta-fg text-sm font-medium hover:bg-sage hover:text-white disabled:opacity-50 transition-colors cursor-pointer rounded-sm"
              >
                {submitting
                  ? paymentMethod === 'payu'
                    ? 'Connecting to PayU...'
                    : 'Confirming...'
                  : !user
                    ? 'Sign in & Continue'
                    : paymentMethod === 'payu'
                      ? `Pay ${formatINR(totalAmount)} via PayU`
                      : paymentMethod === 'whatsapp'
                        ? 'Place Order & Open WhatsApp'
                        : 'Confirm Cash on Delivery Order'}
              </button>
            </div>
          </form>
        ) : null}

        {step === 'success' && placedOrder ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <CheckCircle2 className="w-12 h-12 text-sage mb-4" />
            <h3 className="font-display text-3xl font-medium text-ink mb-2">
              Order received
            </h3>
            <p className="text-sm text-clay mb-4 leading-relaxed">
              Your order <span className="font-mono text-ink font-medium">{placedOrder.number}</span> totaling{' '}
              <span className="font-mono text-ink font-medium tabular-nums">{formatINR(placedOrder.total)}</span>{' '}
              is saved in your tracking portal.
            </p>
            <button
              type="button"
              onClick={resetAndClose}
              className="w-full py-3 bg-ink text-cta-fg text-sm font-medium hover:bg-sage hover:text-white transition-colors cursor-pointer rounded-sm"
            >
              Track in My Orders
            </button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
