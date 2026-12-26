import { Check, Copy, MessageCircle, MessageSquare, Package, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildWhatsappUrl } from '../lib/media';
import {
  formatINR,
  formatTimestamp,
  ORDER_STAGES,
  sanitizeId,
  type OrderLineItem,
  type OrderRecord,
  type OrderUpdateLog,
  type StoreSettings,
} from '../types';

interface OrdersPortalViewProps {
  user: { uid: string; displayName: string | null; email: string | null; phoneNumber?: string | null } | null;
  orders: OrderRecord[];
  settings: StoreSettings;
  loading: boolean;
  onSignIn: () => Promise<void>;
  onMessageOrder: (order: OrderRecord) => void;
  onExploreGallery: () => void;
  onNotify?: (message: string) => void;
  initialSelectedId?: string | null;
}

export function OrdersPortalView({
  user,
  orders,
  settings,
  loading,
  onSignIn,
  onMessageOrder,
  onExploreGallery,
  onNotify,
  initialSelectedId,
}: OrdersPortalViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);
  const [items, setItems] = useState<OrderLineItem[]>([]);
  const [updates, setUpdates] = useState<OrderUpdateLog[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    } else if (!selectedId && orders.length > 0) {
      setSelectedId(orders[0].id);
    }
  }, [initialSelectedId, orders, selectedId]);

  const activeOrder = orders.find((o) => o.id === selectedId) || orders[0] || null;

  useEffect(() => {
    if (!user || !activeOrder) {
      setItems([]);
      setUpdates([]);
      return;
    }

    let cancelled = false;
    const loadDetails = async () => {
      setDetailLoading(true);
      try {
        const itemsPath = `orders/${activeOrder.id}/items`;
        const updatesPath = `orders/${activeOrder.id}/updates`;
        const [itemsSnap, updatesSnap] = await Promise.all([
          getDocs(query(collection(db, itemsPath), limit(40))),
          getDocs(query(collection(db, updatesPath), orderBy('createdAt', 'desc'), limit(40))),
        ]);
        if (cancelled) return;
        setItems(itemsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderLineItem, 'id'>) })));
        setUpdates(updatesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderUpdateLog, 'id'>) })));
      } catch (error) {
        if (!cancelled) {
          handleFirestoreError(error, OperationType.LIST, `orders/${activeOrder.id}/details`);
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    };
    loadDetails();
    return () => {
      cancelled = true;
    };
  }, [user, activeOrder?.id, activeOrder?.status]);

  const handleCancelOrder = async (order: OrderRecord) => {
    if (!user || order.status !== 'Order Placed') return;
    setCancelling(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'orders', order.id, 'updates', sanitizeId(`upd_cancel_${Date.now()}`)),
        {
          stage: 'Cancelled',
          note: 'Order cancelled by customer prior to crafting.',
          authorId: user.uid,
          authorName: user.displayName || order.customerName,
          authorRole: 'customer',
          createdAt: serverTimestamp(),
        }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setCancelling(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify?.(`Copied ${label}`);
    } catch {
      onNotify?.(`Could not copy ${label}`);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-5 py-20 text-center">
        <div className="w-14 h-14 rounded-full bg-[#FFF067] border-2 border-[#07002F] flex items-center justify-center mx-auto mb-5">
          <Package className="w-7 h-7 text-[#07002F]" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-[-0.025em] mb-3">
          Track Your Orders
        </h1>
        <p className="text-sm sm:text-base text-clay leading-relaxed mb-7">
          Sign in with your mobile number (SMS OTP) to view all DIY kit orders, crafting progress updates, receipts, and courier tracking codes.
        </p>
        <button
          type="button"
          onClick={() => onSignIn()}
          className="px-7 py-3.5 rounded-full bg-[#07002F] dark:bg-[#50B3FF] text-[#FAFAFA] dark:text-[#07002F] text-sm font-bold hover:bg-[#9D2F55] dark:hover:bg-[#F177A4] transition-colors cursor-pointer"
        >
          Sign in with Mobile Number
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 text-center text-sm text-clay">
        Loading your orders...
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-5 py-20 text-center">
        <Package className="w-10 h-10 text-clay mx-auto mb-4" />
        <h1 className="font-display text-3xl font-semibold text-ink mb-3">
          No orders yet
        </h1>
        <p className="text-sm sm:text-base text-clay leading-relaxed mb-7">
          Once you order a DIY kit, finished keepsake, or custom commission, every milestone from sketching to shipping will appear here.
        </p>
        <button
          type="button"
          onClick={onExploreGallery}
          className="px-6 py-3 rounded-lg bg-sage text-white text-sm font-medium hover:bg-sage-deep transition-colors cursor-pointer"
        >
          Browse the Gallery
        </button>
      </div>
    );
  }

  const stageIndex = activeOrder ? ORDER_STAGES.indexOf(activeOrder.status) : -1;

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="mb-8">
        <p className="text-sm text-clay mb-2">Customer Portal</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
          Track your handmade orders
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Order list sidebar */}
        <div className="lg:col-span-4 space-y-3">
          {orders.map((order) => {
            const active = activeOrder?.id === order.id;
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedId(order.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-card border-sage'
                    : 'bg-card/70 border-oat hover:border-clay/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-xs font-medium text-ink">
                    {order.orderNumber}
                  </span>
                  <span className="font-mono text-xs text-ink tabular-nums">
                    {formatINR(order.totalAmount)}
                  </span>
                </div>
                <p className="text-sm font-medium text-ink truncate">
                  {order.itemsSummary}
                </p>
                <p className="text-xs text-clay mt-1.5">
                  {order.orderType === 'custom' ? 'Custom' : 'Shop'} · {order.status} · {formatTimestamp(order.createdAt)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selected order detail & progress tracker */}
        {activeOrder ? (
          <div className="lg:col-span-8 bg-card border border-oat rounded-2xl p-6 sm:p-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-oat">
              <div>
                <p className="text-xs text-clay mb-1">
                  {activeOrder.orderType === 'custom' ? 'Custom Commission' : 'Storefront Order'} · Placed {formatTimestamp(activeOrder.createdAt)}
                </p>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-ink font-mono tracking-[-0.02em]">
                    {activeOrder.orderNumber}
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleCopy(activeOrder.orderNumber, 'order number')}
                    className="p-1.5 rounded-full border border-oat text-clay hover:text-ink hover:border-[#50B3FF] cursor-pointer transition-colors"
                    aria-label="Copy order number"
                    title="Copy order number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-sm text-clay mt-1">
                  Status: <strong className="text-ink">{activeOrder.status}</strong> · Payment: {activeOrder.paymentStatus}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onMessageOrder(activeOrder)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-ink text-cta-fg text-xs font-bold hover:bg-[#50B3FF] hover:text-[#07002F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Message Studio
                </button>
                {buildWhatsappUrl(
                  settings,
                  `Namaste KalaKritti Crafts! Help with order ${activeOrder.orderNumber} (Status: ${activeOrder.status}).`
                ) ? (
                  <a
                    href={buildWhatsappUrl(
                      settings,
                      `Namaste KalaKritti Crafts! Help with order ${activeOrder.orderNumber} (Status: ${activeOrder.status}).`
                    )!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1E7E45] text-white text-xs font-bold hover:bg-[#176637] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border-2 border-oat text-xs font-bold text-ink hover:border-[#50B3FF] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Receipt
                </button>
                {activeOrder.status === 'Order Placed' ? (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={() => handleCancelOrder(activeOrder)}
                    className="px-4 py-2 rounded-full border-2 border-oat text-xs font-bold text-rust hover:bg-linen transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    {cancelling ? 'Cancelling...' : 'Cancel'}
                  </button>
                ) : null}
              </div>
            </div>

            {/* Horizontal milestone progress bar */}
            {activeOrder.status !== 'Cancelled' ? (
              <div>
                <h3 className="text-xs font-semibold text-ink mb-4">Crafting & Delivery Progress</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ORDER_STAGES.map((stage, idx) => {
                    const done = stageIndex >= idx;
                    const current = stageIndex === idx;
                    return (
                      <div
                        key={stage}
                        className={`p-3 rounded-xl border text-xs ${
                          current
                            ? 'border-sage bg-sage-soft text-ink font-semibold'
                            : done
                              ? 'border-sage/30 bg-linen/50 text-ink'
                              : 'border-oat/80 text-clay/70'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          {done ? (
                            <Check className="w-3.5 h-3.5 text-sage shrink-0" />
                          ) : (
                            <span className="font-mono text-[11px] tabular-nums">{idx + 1}.</span>
                          )}
                          <span className="truncate">{stage}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-linen text-sm text-rust">
                This order has been cancelled. Reach out in Messages if you have questions.
              </div>
            )}

            {/* Studio note & tracking */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-t border-b border-oat text-sm">
              <div>
                <h3 className="text-xs font-semibold text-ink mb-1.5">Shipping To</h3>
                <p className="text-clay leading-relaxed">
                  {activeOrder.customerName}<br />
                  {activeOrder.shippingAddress}<br />
                  {activeOrder.shippingCity}, {activeOrder.shippingPostalCode}
                  {activeOrder.shippingPhone ? <><br />{activeOrder.shippingPhone}</> : null}
                </p>
              </div>
              <div className="space-y-3">
                {activeOrder.trackingCode ? (
                  <div>
                    <h3 className="text-xs font-semibold text-ink mb-1">Tracking Code</h3>
                    <div className="inline-flex items-center gap-2">
                      <p className="font-mono text-sm text-sage font-bold">{activeOrder.trackingCode}</p>
                      <button
                        type="button"
                        onClick={() => void handleCopy(activeOrder.trackingCode!, 'tracking code')}
                        className="p-1 rounded-full border border-oat text-clay hover:text-ink cursor-pointer"
                        aria-label="Copy tracking code"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ) : null}
                {activeOrder.makerNote ? (
                  <div>
                    <h3 className="text-xs font-semibold text-ink mb-1">Note from KalaKritti</h3>
                    <p className="text-clay leading-relaxed">{activeOrder.makerNote}</p>
                  </div>
                ) : null}
                {activeOrder.paymentRef ? (
                  <div>
                    <h3 className="text-xs font-semibold text-ink mb-1">Payment Reference</h3>
                    <p className="font-mono text-xs text-clay">{activeOrder.paymentRef}</p>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Custom brief or line items */}
            {activeOrder.orderType === 'custom' && activeOrder.customBrief ? (
              <div>
                <h3 className="text-xs font-semibold text-ink mb-2">Commission Brief</h3>
                <p className="text-sm text-clay leading-relaxed whitespace-pre-wrap mb-3">
                  {activeOrder.customBrief}
                </p>
                <p className="text-xs text-clay">
                  Palette: <strong className="text-ink">{activeOrder.customPalette || 'Custom'}</strong>
                  {activeOrder.customDimensions ? ` · Size: ${activeOrder.customDimensions}` : ''}
                  {activeOrder.targetDate ? ` · Target: ${activeOrder.targetDate}` : ''}
                </p>
              </div>
            ) : (
              <div>
                <h3 className="text-xs font-semibold text-ink mb-3">Items</h3>
                {detailLoading ? (
                  <p className="text-xs text-clay">Loading items...</p>
                ) : items.length === 0 ? (
                  <p className="text-sm text-clay">{activeOrder.itemsSummary}</p>
                ) : (
                  <div className="divide-y divide-oat border-t border-b border-oat">
                    {items.map((item) => (
                      <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-ink truncate">
                            {item.quantity}x {item.title}
                          </p>
                          <p className="text-xs text-clay">
                            {item.category}
                            {item.note ? ` · Note: ${item.note}` : ''}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-ink shrink-0">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Progress timeline log */}
            <div>
              <h3 className="text-xs font-semibold text-ink mb-3">Studio Progress Log</h3>
              {detailLoading ? (
                <p className="text-xs text-clay">Loading timeline...</p>
              ) : updates.length === 0 ? (
                <p className="text-xs text-clay">Updates from our studio will appear here as crafting progresses.</p>
              ) : (
                <div className="space-y-4">
                  {updates.map((upd) => (
                    <div key={upd.id} className="flex items-start justify-between gap-4 text-sm pb-3 border-b border-oat/60 last:border-0">
                      <div>
                        <p className="font-semibold text-ink">
                          {upd.stage} <span className="font-normal text-xs text-clay">· {upd.authorRole === 'studio' ? 'KalaKritti Studio' : upd.authorName}</span>
                        </p>
                        <p className="text-clay mt-0.5 leading-relaxed">{upd.note}</p>
                      </div>
                      <span className="text-xs text-clay whitespace-nowrap shrink-0">
                        {formatTimestamp(upd.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
