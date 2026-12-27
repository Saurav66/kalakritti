import { ArrowRight, Gift, Heart, MessageCircle, PackageCheck, Pencil, Plus, Sparkles, Truck } from 'lucide-react';
import { useState } from 'react';
import { BentoShowcase } from './BentoShowcase';
import { CraftArtwork } from './CraftArtwork';
import { BUDGET_TIERS, getBulkEstimate, GIFT_OCCASIONS } from '../data/catalog';
import { buildWhatsappUrl } from '../lib/media';
import {
  formatINR,
  type AppView,
  type BudgetFilter,
  type CraftProduct,
  type StoreSettings,
} from '../types';

interface HomeViewProps {
  products: CraftProduct[];
  productImages: Record<string, string>;
  collections: string[];
  settings: StoreSettings;
  isAdmin: boolean;
  favorites: string[];
  onToggleFavorite: (productId: string) => void;
  onNavigate: (view: AppView) => void;
  onOpenCollection: (collectionName: string) => void;
  onOpenShopFilter: (opts: { collection?: string; budget?: BudgetFilter }) => void;
  onSelectProduct: (product: CraftProduct) => void;
  onQuickAdd: (product: CraftProduct) => void;
  onEditProduct: (product: CraftProduct) => void;
  onAddNewProduct: () => void;
}

const BULK_QTY_OPTIONS = [15, 30, 50, 100, 200];

const CATEGORY_NOTES: Record<string, string> = {
  'POP Toy DIY Kits': 'Screen-free plaster figurines ready to paint with Tempera colors & brush.',
  'Diamond Art Kits': 'Compact gem-art return gifts under ₹100 with stylus, wax, and tray.',
  'Return Gifts': 'Budget-friendly birthday favors, festive Santa kits, and lotus diyas.',
  'Corporate Gifts': 'Branded gift hampers with logo printing for employees & client events.',
  'Personalized Gifts': 'Name-printed lunch bags, custom keepsakes, and thoughtful gifts.',
  'Art Supplies': 'Non-toxic Tempera paint pots, 12 cm & 6.5 cm artist brushes, and refill packs.',
  'Finished Crafts': 'Hand-painted ready-to-gift keepsakes and home decor accents.',
};

export function HomeView({
  products,
  productImages,
  collections,
  settings,
  isAdmin,
  favorites,
  onToggleFavorite,
  onNavigate,
  onOpenCollection,
  onOpenShopFilter,
  onSelectProduct,
  onQuickAdd,
  onEditProduct,
  onAddNewProduct,
}: HomeViewProps) {
  const featured = products.filter((p) => p.isFeatured).slice(0, 6);
  const displayList = featured.length >= 3 ? featured : products.slice(0, 6);
  const waUrl = buildWhatsappUrl(settings);
  const freeShippingThreshold = settings.freeShippingThreshold ?? 999;
  const standardShippingFee = settings.standardShippingFee ?? 79;

  const estimatorOptions = products.slice(0, 5);
  const [estProductId, setEstProductId] = useState(estimatorOptions[0]?.id || '');
  const [estQty, setEstQty] = useState<number>(30);
  const estProduct = products.find((p) => p.id === estProductId) || products[0];
  const estBulk = estProduct ? getBulkEstimate(estProduct.price, estQty) : null;
  const estWaUrl =
    estProduct && estBulk
      ? buildWhatsappUrl(
          settings,
          `Namaste KalaKritti Crafts! Bulk Quote Request:\n• Item: ${estProduct.title}\n• Quantity: ${estQty} pcs\n• Tier: ${estBulk.label}\n• Est. rate: ${formatINR(estBulk.unitPrice)}/pc (Total ~${formatINR(estBulk.total)})\nPlease confirm custom tags/logo options & delivery date.`
        )
      : waUrl;

  return (
    <div>
      <section className="sky-field-backdrop border-b border-oat">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-12 pb-14 sm:pt-16 sm:pb-20 text-center animate-fade-up">
          <div className="max-w-3xl mx-auto space-y-5">
            <p className="inline-flex items-center rounded-full border border-[#50B3FF]/35 bg-white/70 dark:bg-[#101B36]/80 px-3.5 py-1.5 font-mono text-[11px] sm:text-xs tracking-[0.04em] text-[#07002F]/80 dark:text-[#D2E4FF] font-medium">
              DIY craft kits <span className="mx-2 text-[#9D2F55]">·</span> Paints <span className="mx-2 text-[#9D2F55]">·</span> Gifts
            </p>
            <h1 className="text-[2.5rem] sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.05] tracking-[-0.04em] text-[#07002F] dark:text-[#FAFAFA] text-balance">
              Make it. Paint it. Make it yours.
            </h1>
            <p className="text-base sm:text-lg text-[#07002F]/75 dark:text-[#D2E4FF] leading-relaxed max-w-2xl mx-auto">
              Screen-free craft kits, Tempera colors, and thoughtful gifts for little makers — for home, parties, and classrooms.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#07002F] dark:bg-[#FAFAFA] text-[#FAFAFA] dark:text-[#07002F] text-sm font-bold hover:bg-[#9D2F55] dark:hover:bg-[#F177A4] transition-colors cursor-pointer whitespace-nowrap shadow-[0_5px_14px_rgba(7,0,47,0.16)]"
              >
                Shop the collection
                <ArrowRight className="w-4 h-4" />
              </button>
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FAFAFA] border-2 border-[#07002F] text-[#07002F] text-sm font-bold hover:bg-[#53E84D] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#1E7E45]" />
                  Order on WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenCollection('Art Supplies')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FAFAFA] border-2 border-[#07002F] text-[#07002F] text-sm font-bold hover:bg-[#FFF067] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Shop Tempera &amp; Brushes
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Shopping information" className="border-b border-oat bg-card">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-6 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-[#E7F1FC] dark:bg-[#203753] text-[#225487] dark:text-[#B7D9FF] flex items-center justify-center">
              <PackageCheck className="w-[18px] h-[18px]" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">Know what’s in your kit</p>
              <p className="text-xs text-clay mt-0.5 leading-relaxed">Check each listing for materials and included pieces.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-[#E8F5EA] dark:bg-[#203B2B] text-[#24623B] dark:text-[#A9E5B8] flex items-center justify-center">
              <Truck className="w-[18px] h-[18px]" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">
                {freeShippingThreshold > 0
                  ? `Free shipping at ${formatINR(freeShippingThreshold)}+`
                  : 'Free shipping on every order'}
              </p>
              <p className="text-xs text-clay mt-0.5 leading-relaxed">
                {freeShippingThreshold > 0
                  ? `${formatINR(standardShippingFee)} shipping below ${formatINR(freeShippingThreshold)}.`
                  : 'Shipping is on us.'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-[#FCE8F0] dark:bg-[#492B3B] text-[#842C4A] dark:text-[#FFC2D7] flex items-center justify-center">
              <MessageCircle className="w-[18px] h-[18px]" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">Planning a party or class?</p>
              <button
                type="button"
                onClick={() => onNavigate('custom')}
                className="text-xs font-semibold text-sage hover:underline underline-offset-2 mt-0.5 cursor-pointer"
              >
                Ask about bulk and custom orders
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Shelf: Live Published Designs & Raw Materials */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-16 lg:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-oat mb-10">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.06em] text-ochre font-semibold mb-1.5">
              Published Catalog
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-[-0.025em]">
              Popular Designs &amp; Supplies
            </h2>
            <p className="text-sm sm:text-base text-clay mt-1.5">
              {isAdmin
                ? 'Owner mode active — click Edit on any card to upload your real toy photos and set prices.'
                : 'Ready-to-paint figurines, return-gift packs, Tempera colors, and brushes.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={onAddNewProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F177A4] border-2 border-[#9D2F55] text-[#07002F] text-xs font-bold hover:bg-[#FFF067] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                List Product
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-ink underline underline-offset-4 hover:text-ochre transition-colors whitespace-nowrap cursor-pointer"
            >
              View all ({products.length})
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayList.map((product) => {
            const itemWaUrl = buildWhatsappUrl(
              settings,
              `Namaste KalaKritti Crafts! Please share availability & bulk rates for: ${product.title} (${formatINR(product.price)}/pc).`
            );
            return (
              <article
                key={product.id}
                className="bento-card group flex flex-col bg-card border border-oat hover:border-[#50B3FF] rounded-2xl p-4 shadow-[0_8px_24px_rgba(7,0,47,0.045)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[0.75rem] bg-linen border border-oat mb-4">
                  <button
                    type="button"
                    onClick={() => (isAdmin && !productImages[product.id] && !product.imageUrl ? onEditProduct(product) : onSelectProduct(product))}
                    className="w-full h-full block cursor-pointer"
                    aria-label={isAdmin && !productImages[product.id] && !product.imageUrl ? `Upload photo for ${product.title}` : `View ${product.title}`}
                  >
                    <CraftArtwork
                      imageUrl={product.imageUrl}
                      customDataUrl={productImages[product.id]}
                      alt={product.title}
                      placeholderLabel={isAdmin ? 'Click to upload photo' : 'Photo coming soon'}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(product.id)}
                    aria-label={favorites.includes(product.id) ? `Remove ${product.title} from saved` : `Save ${product.title}`}
                    className={`absolute top-2.5 left-2.5 w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                      favorites.includes(product.id)
                        ? 'bg-[#F177A4] border-[#9D2F55] text-[#07002F]'
                        : 'bg-[#FAFAFA]/90 border-[#07002F]/15 text-[#07002F] hover:bg-[#FFF067]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${favorites.includes(product.id) ? 'fill-[#9D2F55]' : ''}`} />
                  </button>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => onEditProduct(product)}
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAFAFA] border border-[#07002F]/20 text-xs font-bold text-[#07002F] hover:bg-[#FFF067] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                  ) : null}
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-clay mb-1">
                      {product.category}
                      {product.price < 100 ? ' · Under ₹100' : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left cursor-pointer"
                    >
                      <h3 className="text-xl font-bold text-ink group-hover:text-ochre transition-colors leading-tight tracking-[-0.015em]">
                        {product.title}
                      </h3>
                    </button>
                  </div>
                  <div className="text-right shrink-0 pt-0.5">
                    <span className="font-mono text-sm font-semibold text-ink tabular-nums block">
                      {formatINR(product.price)}
                    </span>
                    <span className="text-[11px] text-clay">per pc</span>
                  </div>
                </div>

                <p className="text-sm text-clay mt-2 line-clamp-2 leading-relaxed">
                  {product.shortDescription}
                </p>

                <div className="mt-auto pt-4">
                  <div className="pt-3 border-t border-oat flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-xs font-semibold text-clay hover:text-ink underline underline-offset-4 cursor-pointer transition-colors"
                      >
                        Bulk / Details
                      </button>
                      {itemWaUrl ? (
                        <a
                          href={itemWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-[#53E84D] hover:underline"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onQuickAdd(product)}
                      className="px-3.5 py-1.5 rounded-full bg-ink text-cta-fg text-xs font-bold hover:bg-[#50B3FF] hover:text-[#07002F] disabled:opacity-40 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      {product.stock > 0 ? '+ Add' : 'Sold Out'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <BentoShowcase
        products={products}
        collections={collections}
        isAdmin={isAdmin}
        onOpenCollection={onOpenCollection}
        onOpenAllShop={() => onNavigate('gallery')}
        onAddNewProduct={onAddNewProduct}
      />

      {/* Shop by Category & Budget */}
      <section className="graph-paper border-t border-b border-oat py-16 lg:py-20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.06em] text-ochre font-semibold mb-1.5">
                  All Collections
                </p>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-[-0.025em]">
                  Shop by Category
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {BUDGET_TIERS.filter((t) => t.id !== 'all').map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => onOpenShopFilter({ budget: tier.id })}
                    className="px-3.5 py-1.5 rounded-full border-2 border-oat bg-card text-xs font-bold text-ink hover:border-[#F177A4] hover:bg-[#FFE0EC] hover:text-[#07002F] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {collections.map((col) => {
                const count = products.filter((p) => p.category === col).length;
                const desc = CATEGORY_NOTES[col] || 'Custom collection — add designs & photos anytime.';
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onOpenCollection(col)}
                    className="bento-card group text-left p-5 rounded-[1rem] bg-card border-2 border-oat hover:border-[#50B3FF] flex flex-col justify-between gap-4 cursor-pointer min-h-[144px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <h3 className="text-lg font-bold text-ink group-hover:text-sage transition-colors leading-tight">
                          {col}
                        </h3>
                        <span className="font-mono text-xs font-semibold text-ochre tabular-nums shrink-0">
                          {count}
                        </span>
                      </div>
                      <p className="text-xs text-clay leading-relaxed">{desc}</p>
                    </div>
                    <span className="text-xs font-bold text-ink group-hover:text-sage inline-flex items-center gap-1">
                      Browse <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {GIFT_OCCASIONS.map((occ) => (
              <button
                key={occ.id}
                type="button"
                onClick={() => onOpenShopFilter({ collection: occ.collection, budget: occ.budget })}
                className="bento-card group text-left p-5 rounded-[1rem] border-2 border-oat bg-card hover:border-[#F177A4] flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-ink group-hover:text-ochre transition-colors">
                    {occ.label}
                  </h3>
                  <p className="text-xs sm:text-sm text-clay mt-0.5">{occ.subtitle}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-clay group-hover:text-ochre group-hover:translate-x-1 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Bulk Return Gift, School & Party Estimator */}
      {estProduct && estBulk ? (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-xs font-semibold text-ochre uppercase tracking-[0.06em]">
                Bulk Party &amp; School Orders
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-ink leading-[1.08] tracking-[-0.025em]">
                Planning a birthday or classroom workshop?
              </h2>
              <p className="text-sm sm:text-base text-clay leading-relaxed">
                Estimate instant pricing for DIY coloring toys, Tempera paint sets, brushes, and custom name-tagged return packs.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                {estWaUrl ? (
                  <a
                    href={estWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#1E7E45] text-white text-sm font-bold hover:bg-[#176637] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Bulk Quote on WhatsApp
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => onNavigate('custom')}
                  className="px-5 py-3 rounded-full border-2 border-oat-strong bg-card text-ink text-sm font-bold hover:bg-[#FFF067] hover:border-[#07002F] hover:text-[#07002F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Custom Design Request
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-card border-2 border-[#50B3FF] rounded-[1rem] p-6 sm:p-8 space-y-6 shadow-[0_10px_28px_rgba(7,0,47,0.08)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="est-product" className="block text-xs font-bold text-ink mb-2">
                    Select Design / Supply Pack
                  </label>
                  <select
                    id="est-product"
                    value={estProduct.id}
                    onChange={(e) => setEstProductId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border-2 border-oat bg-paper text-sm text-ink rounded-[15px] focus:outline-none focus:border-[#50B3FF]"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({formatINR(p.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-bold text-ink mb-2">Quantity (pcs)</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BULK_QTY_OPTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setEstQty(q)}
                        className={`px-3.5 py-2 border-2 text-xs font-mono font-semibold tabular-nums rounded-full cursor-pointer transition-colors ${
                          estQty === q
                            ? 'border-[#07002F] bg-[#FFF067] text-[#07002F]'
                            : 'border-oat bg-paper text-clay hover:text-ink hover:border-[#50B3FF]'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div className="bg-paper rounded-[0.75rem] border border-oat p-4">
                  <p className="text-[11px] font-mono text-clay">Rate / pc</p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-ink tabular-nums mt-1">
                    {formatINR(estBulk.unitPrice)}
                  </p>
                </div>
                <div className="bg-paper rounded-[0.75rem] border border-oat p-4">
                  <p className="text-[11px] font-mono text-clay">Savings</p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-[#15803D] dark:text-[#53E84D] tabular-nums mt-1">
                    {estBulk.discountPercent}% off
                  </p>
                </div>
                <div className="bg-paper rounded-[0.75rem] border border-oat p-4">
                  <p className="text-[11px] font-mono text-clay">Est. Total</p>
                  <p className="font-mono text-lg sm:text-2xl font-bold text-ochre tabular-nums mt-1">
                    {formatINR(estBulk.total)}
                  </p>
                </div>
              </div>
              <p className="text-xs text-clay leading-relaxed">
                Tier: <strong className="text-ink">{estBulk.label}</strong>. Custom tags, Tempera refill packs, and delivery dates are confirmed directly on WhatsApp or in Messages.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Promise Strip */}
      <section className="border-t border-oat bg-card">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Sparkles,
              bg: 'bg-[#FFF6D6] text-[#7A5600] dark:bg-[#463B22] dark:text-[#FFE39A]',
              title: 'Pick Your Own Colors',
              text: 'Every design invites kids to pick shades freely instead of rigid fill-by-number rules.',
            },
            {
              icon: Gift,
              bg: 'bg-[#FCE8F0] text-[#842C4A] dark:bg-[#492B3B] dark:text-[#FFC2D7]',
              title: 'Dozens of Designs',
              text: 'Find animals, festive favorites, space themes, and more in the growing collection.',
            },
            {
              icon: PackageCheck,
              bg: 'bg-[#E8F5EA] text-[#24623B] dark:bg-[#203B2B] dark:text-[#A9E5B8]',
              title: 'Tempera & Brushes',
              text: 'Stock smooth washable Tempera paint pots and artist brushes alongside every DIY toy.',
            },
            {
              icon: Truck,
              bg: 'bg-[#E7F1FC] text-[#225487] dark:bg-[#203753] dark:text-[#B7D9FF]',
              title: 'Pan-India Shipping',
              text: 'Order from anywhere in India and follow your delivery updates along the way.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.bg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-ink tracking-[-0.015em]">{item.title}</h3>
                <p className="text-sm text-clay leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
