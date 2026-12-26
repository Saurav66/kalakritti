import { CheckCircle2, ExternalLink, MessageCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_CATALOG } from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildWhatsappUrl, normalizeWhatsappDigits } from '../lib/media';
import {
  formatINR,
  formatTimestamp,
  LIMITS,
  ORDER_STAGES,
  sanitizeId,
  type CraftProduct,
  type OrderRecord,
  type OrderStatus,
  type PaymentStatus,
  type StoreSettings,
} from '../types';
import { CraftArtwork } from './CraftArtwork';

interface StudioManagerViewProps {
  user: { uid: string; displayName: string | null; email: string | null } | null;
  orders: OrderRecord[];
  products: CraftProduct[];
  productImages: Record<string, string>;
  collections: string[];
  settings: StoreSettings;
  payuStatus: { configured: boolean; mode: 'test' | 'production' };
  usingDefaultCatalog: boolean;
  initialTab?: 'orders' | 'catalog' | 'connections';
  onCatalogChanged: () => void;
  onSettingsChanged: () => void;
  onCreateCollection: (name: string) => Promise<void>;
  onRemoveCollection: (name: string) => Promise<void>;
  onEditProduct: (product: CraftProduct) => void;
  onAddNewProduct: () => void;
}

export function StudioManagerView({
  user,
  orders,
  products,
  productImages,
  collections,
  settings,
  payuStatus,
  usingDefaultCatalog,
  initialTab = 'orders',
  onCatalogChanged,
  onSettingsChanged,
  onCreateCollection,
  onRemoveCollection,
  onEditProduct,
  onAddNewProduct,
}: StudioManagerViewProps) {
  const [tab, setTab] = useState<'orders' | 'catalog' | 'connections'>(initialTab);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [stageDraft, setStageDraft] = useState<OrderStatus>('Crafting');
  const [noteDraft, setNoteDraft] = useState('');
  const [trackingDraft, setTrackingDraft] = useState('');
  const [quoteDraft, setQuoteDraft] = useState('');
  const [paymentDraft, setPaymentDraft] = useState<PaymentStatus>('Pending Quote');
  const [savingOrder, setSavingOrder] = useState(false);

  const [newCollectionName, setNewCollectionName] = useState('');
  const [savingCol, setSavingCol] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');

  const [waNumber, setWaNumber] = useState(settings.whatsappNumber || '');
  const [waGreeting, setWaGreeting] = useState(settings.whatsappGreeting || '');
  const [instagramHandle, setInstagramHandle] = useState(settings.instagramHandle || '');
  const [studioCity, setStudioCity] = useState(settings.studioCity || '');
  const [studioEmail, setStudioEmail] = useState(settings.studioEmail || '');
  const [announcementText, setAnnouncementText] = useState(settings.announcementText || '');
  const [freeThreshold, setFreeThreshold] = useState(String(settings.freeShippingThreshold ?? 999));
  const [shipFee, setShipFee] = useState(String(settings.standardShippingFee ?? 79));
  const [savingSettings, setSavingSettings] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setWaNumber(settings.whatsappNumber || '');
    setWaGreeting(settings.whatsappGreeting || '');
    setInstagramHandle(settings.instagramHandle || '');
    setStudioCity(settings.studioCity || '');
    setStudioEmail(settings.studioEmail || '');
    setAnnouncementText(settings.announcementText || '');
    setFreeThreshold(String(settings.freeShippingThreshold ?? 1499));
    setShipFee(String(settings.standardShippingFee ?? 99));
  }, [settings]);

  const openOrderEditor = (order: OrderRecord) => {
    setActiveOrderId(order.id);
    setStageDraft(order.status === 'Cancelled' ? 'Order Placed' : order.status);
    setNoteDraft(order.makerNote || '');
    setTrackingDraft(order.trackingCode || '');
    setQuoteDraft(String(order.totalAmount));
    setPaymentDraft(order.paymentStatus);
    setFeedback('');
  };

  const handleSaveOrderUpdate = async (order: OrderRecord) => {
    if (!user) return;
    setSavingOrder(true);
    setFeedback('');
    try {
      const nextTotal = Math.max(0, Number(quoteDraft) || order.totalAmount);
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: stageDraft,
        paymentStatus: paymentDraft,
        subtotal: Math.max(0, nextTotal - order.shippingFee),
        totalAmount: nextTotal,
        makerNote: noteDraft.trim().slice(0, LIMITS.MAKER_NOTE_MAX),
        trackingCode: trackingDraft.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'orders', order.id, 'updates', sanitizeId(`upd_studio_${Date.now()}`)),
        {
          stage: stageDraft,
          note: (noteDraft.trim() || `Order moved to ${stageDraft}.`).slice(0, LIMITS.MAKER_NOTE_MAX),
          authorId: user.uid,
          authorName: 'KalaKritti Studio',
          authorRole: 'studio',
          createdAt: serverTimestamp(),
        }
      );
      await batch.commit();
      setFeedback(`Updated ${order.orderNumber} to ${stageDraft}.`);
      setActiveOrderId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCollectionName.trim().slice(0, 40);
    if (clean.length < 2) return;
    setSavingCol(true);
    setFeedback('');
    try {
      await onCreateCollection(clean);
      setNewCollectionName('');
      setFeedback(`Added custom collection "${clean}".`);
    } catch {
      setFeedback('Could not save collection.');
    } finally {
      setSavingCol(false);
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setFeedback('');
    try {
      const batch = writeBatch(db);
      DEFAULT_CATALOG.slice(0, 20).forEach((item) => {
        const docData: Record<string, unknown> = {
          title: item.title,
          category: item.category,
          artKey: item.artKey,
          price: item.price,
          shortDescription: item.shortDescription,
          description: item.description,
          includes: item.includes || [],
          materials: item.materials || '',
          dimensions: item.dimensions || '',
          stock: item.stock,
          isFeatured: item.isFeatured,
          leadTime: item.leadTime || 'Ships in 2–3 business days',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (item.imageUrl) docData.imageUrl = item.imageUrl;
        batch.set(doc(db, 'products', item.id), docData);
      });
      await batch.commit();
      setFeedback('Published all 12 POP Toy DIY, return gift, corporate, and art supply items to your live shop.');
      onCatalogChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteProduct = async (product: CraftProduct) => {
    if (product.isDefaultSeed) return;
    try {
      await deleteDoc(doc(db, 'products', product.id));
      if (productImages[product.id]) {
        await deleteDoc(doc(db, 'productImages', product.id)).catch(() => {});
      }
      setFeedback(`Removed ${product.title}.`);
      onCatalogChanged();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
    }
  };

  const handleSaveConnections = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback('');
    try {
      const cleanedWa = normalizeWhatsappDigits(waNumber);
      await setDoc(doc(db, 'settings', 'store'), {
        whatsappNumber: cleanedWa,
        whatsappGreeting: waGreeting.trim().slice(0, 240) || 'Namaste KalaKritti Crafts!',
        instagramHandle: instagramHandle.trim().slice(0, 60),
        studioCity: studioCity.trim().slice(0, 80),
        studioEmail: studioEmail.trim().slice(0, 160),
        announcementText: announcementText.trim().slice(0, 160),
        freeShippingThreshold: Math.max(0, Math.min(100000, Number(freeThreshold) || 0)),
        standardShippingFee: Math.max(0, Math.min(5000, Number(shipFee) || 0)),
        collections,
        updatedAt: serverTimestamp(),
      });
      onSettingsChanged();
      setFeedback(
        cleanedWa
          ? 'Saved! WhatsApp Business is now connected across your website.'
          : 'Saved store settings.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/store');
    } finally {
      setSavingSettings(false);
    }
  };

  const testWaUrl = buildWhatsappUrl({
    ...settings,
    whatsappNumber: waNumber,
    whatsappGreeting: waGreeting,
  });

  const revenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-oat mb-8">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-ink">
            Studio Manager
          </h1>
          <p className="text-sm text-clay mt-1.5">
            Create custom collections, upload product photos, set prices, and connect WhatsApp & PayU.
          </p>
        </div>

        <div className="flex items-center gap-5 sm:gap-6 text-sm font-medium overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'orders' as const, label: `Orders (${orders.length})` },
            { id: 'catalog' as const, label: `Catalog & Collections (${products.length})` },
            { id: 'connections' as const, label: 'WhatsApp & PayU' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1.5 border-b whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'text-ink border-sage'
                  : 'text-clay border-transparent hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inline summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-8 border-b border-oat mb-8 text-sm">
        <div>
          <span className="text-clay block text-xs mb-0.5">Total Orders</span>
          <span className="font-mono text-2xl text-ink tabular-nums">{orders.length}</span>
        </div>
        <div>
          <span className="text-clay block text-xs mb-0.5">Order Value</span>
          <span className="font-mono text-2xl text-ink tabular-nums">{formatINR(revenue)}</span>
        </div>
        <div>
          <span className="text-clay block text-xs mb-0.5">WhatsApp Business</span>
          <span className={`text-sm font-medium ${settings.whatsappNumber ? 'text-[#27B562]' : 'text-rust'}`}>
            {settings.whatsappNumber ? `Connected (+${settings.whatsappNumber})` : 'Not connected'}
          </span>
        </div>
        <div>
          <span className="text-clay block text-xs mb-0.5">PayU Gateway</span>
          <span className={`text-sm font-medium ${payuStatus.configured ? 'text-sage' : 'text-ochre'}`}>
            {payuStatus.configured
              ? `Ready (${payuStatus.mode === 'production' ? 'Live' : 'Test'})`
              : 'Add keys in Secrets'}
          </span>
        </div>
      </div>

      {feedback ? (
        <div className="mb-6 px-4 py-3 border border-sage/40 bg-sage-soft text-sm text-sage font-medium">
          {feedback}
        </div>
      ) : null}

      {/* ORDERS TAB */}
      {tab === 'orders' ? (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="py-16 text-center border border-oat bg-card text-sm text-clay">
              No customer orders yet.
            </div>
          ) : (
            orders.map((order) => {
              const editing = activeOrderId === order.id;
              return (
                <div key={order.id} className="bg-card border border-oat p-5 sm:p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-clay mb-1">
                        <span className="font-mono text-ink font-medium">{order.orderNumber}</span>
                        {' · '}
                        {order.orderType === 'custom' ? 'Custom' : 'Shop'}
                        {' · '}
                        {formatTimestamp(order.createdAt)}
                        {' · '}
                        {order.customerName}
                      </p>
                      <h3 className="text-base font-semibold text-ink truncate">
                        {order.itemsSummary}
                      </h3>
                      <p className="text-xs text-clay mt-1">
                        Stage: <strong className="text-ink">{order.status}</strong> · {order.paymentStatus} ·{' '}
                        <span className="font-mono tabular-nums">{formatINR(order.totalAmount)}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => (editing ? setActiveOrderId(null) : openOrderEditor(order))}
                      className="px-4 py-2 border border-oat text-xs font-medium text-ink hover:bg-linen whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
                    >
                      {editing ? 'Close' : 'Update Progress'}
                    </button>
                  </div>

                  {editing ? (
                    <div className="mt-5 pt-5 border-t border-oat grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">Order Stage</label>
                        <select
                          value={stageDraft}
                          onChange={(e) => setStageDraft(e.target.value as OrderStatus)}
                          className="w-full px-3 py-2 border border-oat bg-paper text-sm text-ink rounded-sm"
                        >
                          {[...ORDER_STAGES, 'Cancelled' as OrderStatus].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">Payment Status</label>
                        <select
                          value={paymentDraft}
                          onChange={(e) => setPaymentDraft(e.target.value as PaymentStatus)}
                          className="w-full px-3 py-2 border border-oat bg-paper text-sm text-ink rounded-sm"
                        >
                          {(['Pending Quote', 'Pending PayU', 'Paid', 'Cash on Delivery', 'Payment Failed'] as PaymentStatus[]).map((ps) => (
                            <option key={ps} value={ps}>{ps}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">Total Amount (INR)</label>
                        <input
                          type="number"
                          min={0}
                          value={quoteDraft}
                          onChange={(e) => setQuoteDraft(e.target.value)}
                          className="w-full px-3 py-2 border border-oat bg-paper text-sm text-ink tabular-nums rounded-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">Tracking Code</label>
                        <input
                          type="text"
                          maxLength={80}
                          value={trackingDraft}
                          onChange={(e) => setTrackingDraft(e.target.value)}
                          placeholder="e.g., DTDC-9482716"
                          className="w-full px-3 py-2 border border-oat bg-paper text-sm text-ink font-mono rounded-sm"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-ink mb-1">Progress Note</label>
                        <textarea
                          rows={2}
                          maxLength={LIMITS.MAKER_NOTE_MAX}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          className="w-full px-3 py-2 border border-oat bg-paper text-sm text-ink rounded-sm resize-none"
                        />
                      </div>
                      <div className="md:col-span-2 flex justify-end">
                        <button
                          type="button"
                          disabled={savingOrder}
                          onClick={() => handleSaveOrderUpdate(order)}
                          className="px-5 py-2.5 bg-sage text-white text-sm font-medium hover:bg-sage-deep rounded-sm cursor-pointer"
                        >
                          {savingOrder ? 'Saving...' : 'Save Update'}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* CATALOG & CUSTOM COLLECTIONS TAB */}
      {tab === 'catalog' ? (
        <div className="space-y-8">
          {/* Custom Collections Manager */}
          <div className="bg-card border border-oat p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-medium text-ink">
                Custom Collections
              </h2>
              <p className="text-xs text-clay mt-1">
                Add any new collection (like Festive Diyas, Birthday Return Gifts, or Clay Magnets). It immediately shows up on the Home page, Shop filters, and Product Editor.
              </p>
            </div>

            <form onSubmit={handleAddCollection} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                maxLength={40}
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="New collection name (e.g., Festive Diyas)"
                className="flex-1 px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm focus:outline-none focus:border-sage"
              />
              <button
                type="submit"
                disabled={savingCol || newCollectionName.trim().length < 2}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-sage text-white text-sm font-medium hover:bg-sage-deep disabled:opacity-40 rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Collection
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-1">
              {collections.map((col) => (
                <div
                  key={col}
                  className="inline-flex items-center gap-2 px-3 py-1.5 border border-oat bg-linen text-xs text-ink rounded-sm"
                >
                  <span>{col}</span>
                  {collections.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => onRemoveCollection(col)}
                      className="text-clay hover:text-rust cursor-pointer"
                      aria-label={`Remove ${col} collection`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {/* Product Items */}
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="text-xs sm:text-sm text-clay tabular-nums">
                <strong className="text-ink">{products.length}</strong> products listed
                <span aria-hidden="true"> · </span>
                <strong className="text-ink">{products.filter((p) => p.stock > 0).length}</strong> in stock
                <span aria-hidden="true"> · </span>
                <strong className="text-ink">{products.filter((p) => p.isFeatured).length}</strong> featured on Home
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 sm:flex-none sm:w-56">
                  <Search className="w-3.5 h-3.5 text-clay absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter products..."
                    className="w-full pl-8 pr-3 py-2 border border-oat bg-card text-xs text-ink rounded-sm focus:outline-none focus:border-sage"
                  />
                </div>
                {usingDefaultCatalog ? (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedCatalog}
                    className="px-4 py-2 border border-oat bg-card text-ink text-xs font-medium hover:bg-linen cursor-pointer rounded-sm whitespace-nowrap"
                  >
                    {seeding ? 'Publishing...' : 'Publish All Starter Items'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onAddNewProduct}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-ink text-cta-fg text-sm font-medium hover:bg-sage hover:text-white cursor-pointer rounded-sm whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  List New Product
                </button>
              </div>
            </div>

            <div className="bg-card border border-oat divide-y divide-oat">
              {products
                .filter((p) => {
                  const q = catalogSearch.trim().toLowerCase();
                  return (
                    !q ||
                    p.title.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q)
                  );
                })
                .map((p) => (
                  <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="w-24 h-20 border border-oat bg-linen overflow-hidden shrink-0">
                      <CraftArtwork
                        imageUrl={p.imageUrl}
                        customDataUrl={productImages[p.id]}
                        alt={p.title}
                        compact
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-xl font-medium text-ink truncate">{p.title}</h3>
                      <p className="text-xs text-clay mt-0.5 tabular-nums">
                        {p.category}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono text-ink font-medium">{formatINR(p.price)}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={p.stock <= 10 ? 'text-rust font-medium' : ''}>
                          {p.stock <= 0 ? 'Out of stock' : p.stock <= 10 ? `Low stock (${p.stock})` : `Stock: ${p.stock}`}
                        </span>
                        {p.isFeatured ? ' · Featured' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditProduct(p)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-linen border border-oat text-xs font-medium text-ink hover:bg-sage hover:text-white transition-colors cursor-pointer rounded-sm whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit Photo & Price
                      </button>
                      {!p.isDefaultSeed ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="p-2 text-clay hover:text-rust cursor-pointer"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* WHATSAPP & PAYU TAB */}
      {tab === 'connections' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <form onSubmit={handleSaveConnections} className="lg:col-span-7 bg-card border border-oat p-5 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display text-3xl font-medium text-ink mb-1">
                WhatsApp Business & Store Info
              </h2>
              <p className="text-xs text-clay">
                Enter your WhatsApp Business number with country code (for India start with 91, e.g., 919876543210).
              </p>
            </div>

            <div>
              <label htmlFor="wa-num" className="block text-xs font-semibold text-ink mb-1">
                WhatsApp Business Number
              </label>
              <input
                id="wa-num"
                type="tel"
                maxLength={20}
                value={waNumber}
                onChange={(e) => setWaNumber(e.target.value)}
                placeholder="e.g., 919876543210"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink font-mono rounded-sm"
              />
            </div>

            <div>
              <label htmlFor="wa-greet" className="block text-xs font-semibold text-ink mb-1">
                Default Greeting Message
              </label>
              <textarea
                id="wa-greet"
                rows={2}
                maxLength={240}
                value={waGreeting}
                onChange={(e) => setWaGreeting(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm resize-none"
              />
            </div>

            <div>
              <label htmlFor="ann-text" className="block text-xs font-semibold text-ink mb-1">
                Top Announcement Bar
              </label>
              <input
                id="ann-text"
                type="text"
                maxLength={160}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ship-free" className="block text-xs font-semibold text-ink mb-1">
                  Free Shipping Above (₹)
                </label>
                <input
                  id="ship-free"
                  type="number"
                  min={0}
                  value={freeThreshold}
                  onChange={(e) => setFreeThreshold(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink font-mono tabular-nums rounded-sm"
                />
              </div>
              <div>
                <label htmlFor="ship-fee" className="block text-xs font-semibold text-ink mb-1">
                  Standard Shipping Fee (₹)
                </label>
                <input
                  id="ship-fee"
                  type="number"
                  min={0}
                  value={shipFee}
                  onChange={(e) => setShipFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink font-mono tabular-nums rounded-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                maxLength={60}
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="Instagram handle"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
              <input
                type="text"
                maxLength={80}
                value={studioCity}
                onChange={(e) => setStudioCity(e.target.value)}
                placeholder="Studio City"
                className="w-full px-3.5 py-2.5 border border-oat bg-paper text-sm text-ink rounded-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 bg-sage text-white text-sm font-medium hover:bg-sage-deep disabled:opacity-50 rounded-sm cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Connections'}
              </button>
              {testWaUrl ? (
                <a
                  href={testWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#27B562]/50 text-[#27B562] text-sm font-medium hover:bg-[#1E7E45] hover:text-white transition-colors rounded-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  Test WhatsApp
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}
            </div>
          </form>

          <div className="lg:col-span-5">
            <div className="bg-card border border-oat p-5 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-medium text-ink">
                  PayU Payment Gateway
                </h2>
                {payuStatus.configured ? <CheckCircle2 className="w-5 h-5 text-sage shrink-0" /> : null}
              </div>

              <p className="text-sm text-clay leading-relaxed">
                Status:{' '}
                <strong className={payuStatus.configured ? 'text-sage' : 'text-ochre'}>
                  {payuStatus.configured
                    ? `Connected (${payuStatus.mode === 'production' ? 'Live' : 'Test Sandbox'})`
                    : 'Waiting for Merchant Keys'}
                </strong>
              </p>

              <p className="text-xs text-clay leading-relaxed">
                Signing hashes are generated strictly on the server so your PayU Salt never touches the browser.
              </p>

              <div className="pt-3 border-t border-oat text-xs text-clay space-y-2">
                <p className="font-semibold text-ink">Add these Secrets in AI Studio:</p>
                <p className="font-mono text-ink bg-linen px-3 py-2 border border-oat/70">PAYU_MERCHANT_KEY</p>
                <p className="font-mono text-ink bg-linen px-3 py-2 border border-oat/70">PAYU_MERCHANT_SALT</p>
                <p className="font-mono text-ink bg-linen px-3 py-2 border border-oat/70">PAYU_ENV = test</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
