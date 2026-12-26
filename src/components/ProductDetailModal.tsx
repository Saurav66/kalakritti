import { MessageCircle, Minus, Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { CraftArtwork } from './CraftArtwork';
import { getBulkEstimate } from '../data/catalog';
import { buildWhatsappUrl } from '../lib/media';
import { formatINR, LIMITS, type CraftProduct, type StoreSettings } from '../types';

interface ProductDetailModalProps {
  product: CraftProduct;
  customDataUrl?: string;
  settings: StoreSettings;
  isAdmin: boolean;
  onClose: () => void;
  onAddToCart: (product: CraftProduct, quantity: number, note?: string) => void;
  onEditProduct: (product: CraftProduct) => void;
}

const BULK_PRESETS = [
  { qty: 1, label: 'Single (1)' },
  { qty: 15, label: 'Party (15+)' },
  { qty: 50, label: 'Bulk (50+)' },
  { qty: 100, label: 'Event (100+)' },
];

export function ProductDetailModal({
  product,
  customDataUrl,
  settings,
  isAdmin,
  onClose,
  onAddToCart,
  onEditProduct,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  const bulk = getBulkEstimate(product.price, quantity);

  const waUrl = buildWhatsappUrl(
    settings,
    `Namaste KalaKritti Crafts! I would like to inquire about:\n• ${quantity}x ${product.title}\n• Est. rate: ${formatINR(bulk.unitPrice)}/pc${bulk.discountPercent > 0 ? ` (${bulk.label})` : ''}\n• Est. total: ${formatINR(bulk.total)}${note.trim() ? `\n• Personalization / Note: ${note.trim()}` : ''}\nPlease confirm availability, custom tags, and delivery timeline.`
  );

  const handleSubmit = () => {
    const qtyForCart = Math.min(Math.max(1, product.stock), quantity);
    onAddToCart(product, qtyForCart, note.trim() || undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="bg-card border-2 border-[#50B3FF] rounded-[1rem] max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-12 animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Artwork */}
        <div className="md:col-span-6 bg-linen flex items-center justify-center p-5 md:p-8 min-h-[240px]">
          <div className="w-full aspect-[4/3] overflow-hidden border border-oat bg-card">
            <CraftArtwork
              imageUrl={product.imageUrl}
              customDataUrl={customDataUrl}
              alt={product.title}
              placeholderLabel={isAdmin ? 'Use Edit to upload product photo' : 'Photo coming soon'}
            />
          </div>
        </div>

        {/* Right: Purchase & Bulk Order Module */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-2">
            <p className="text-xs text-clay">
              {product.category} · {product.leadTime || 'Ships in 2–3 business days'}
            </p>
            <div className="flex items-center gap-1">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditProduct(product);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-oat text-xs text-ink hover:bg-linen cursor-pointer rounded-sm"
                >
                  <Pencil className="w-3 h-3" /> Edit
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-clay hover:text-ink cursor-pointer"
                aria-label="Close product details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <h2 id="pdp-title" className="font-display text-3xl sm:text-4xl font-medium text-ink leading-tight mb-2">
            {product.title}
          </h2>

          <div className="flex flex-wrap items-baseline gap-3 mb-4">
            <p className="font-mono text-xl font-medium text-ink tabular-nums">
              {formatINR(bulk.unitPrice)}
              <span className="text-xs text-clay font-sans ml-1">/ pc</span>
            </p>
            {bulk.discountPercent > 0 ? (
              <span className="text-xs text-sage font-medium">
                {bulk.discountPercent}% bulk discount est. (was {formatINR(product.price)})
              </span>
            ) : (
              <span className="text-xs text-clay">
                No strict MOQ · Bulk rates from 15+ pcs
              </span>
            )}
          </div>

          <p className="text-sm text-clay leading-relaxed mb-5">
            {product.description}
          </p>

          {/* Bulk Pack Selector */}
          <div className="mb-5 pb-4 border-b border-oat">
            <p className="text-xs font-semibold text-ink mb-2">Order size (single or bulk return gifts)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BULK_PRESETS.map((preset) => {
                const active =
                  (preset.qty === 1 && quantity < 15) ||
                  (preset.qty === 15 && quantity >= 15 && quantity < 50) ||
                  (preset.qty === 50 && quantity >= 50 && quantity < 100) ||
                  (preset.qty === 100 && quantity >= 100);
                return (
                  <button
                    key={preset.qty}
                    type="button"
                    onClick={() => setQuantity(preset.qty)}
                    className={`px-2 py-2 border text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-sage bg-sage-soft text-ink'
                        : 'border-oat bg-card text-clay hover:text-ink hover:border-clay/60'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {product.includes && product.includes.length > 0 ? (
            <div className="mb-5 pb-4 border-b border-oat">
              <h3 className="text-xs font-semibold text-ink mb-2">Included in every kit / piece</h3>
              <ul className="space-y-1.5 text-sm text-clay">
                {product.includes.map((item) => (
                  <li key={item}>— {item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-clay pb-5 border-b border-oat mb-5">
            {product.materials ? (
              <div>
                <span className="font-semibold text-ink block mb-0.5">Materials</span>
                {product.materials}
              </div>
            ) : null}
            {product.dimensions ? (
              <div>
                <span className="font-semibold text-ink block mb-0.5">Dimensions</span>
                {product.dimensions}
              </div>
            ) : null}
          </div>

          <div className="mb-5">
            <label htmlFor="pdp-note" className="block text-xs font-semibold text-ink mb-1.5">
              Name tag, logo branding, or gift note (optional)
            </label>
            <input
              id="pdp-note"
              type="text"
              maxLength={LIMITS.NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Happy Birthday Aarav tags, pastel paint mix..."
              className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink placeholder:text-clay/70 focus:outline-none focus:border-sage rounded-sm"
            />
          </div>

          <div className="mt-auto space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-oat bg-card rounded-sm">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-clay hover:text-ink cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-11 text-center text-sm font-medium tabular-nums text-ink">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(500, q + 1))}
                  className="p-2.5 text-clay hover:text-ink cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleSubmit}
                className="flex-1 py-2.5 px-4 bg-ink text-cta-fg text-sm font-medium hover:bg-sage hover:text-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap tabular-nums rounded-sm"
              >
                {product.stock > 0
                  ? `Add to Bag · ${formatINR(product.price * Math.min(Math.max(1, product.stock), quantity))}`
                  : 'Out of Stock'}
              </button>
            </div>

            {waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1E7E45] text-white text-sm font-medium hover:bg-[#176637] transition-colors rounded-sm"
              >
                <MessageCircle className="w-4 h-4" />
                {quantity >= 15
                  ? `Get Bulk Quote on WhatsApp (${quantity} pcs)`
                  : 'Order / Ask on WhatsApp Business'}
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
