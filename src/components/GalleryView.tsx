import { Heart, LayoutGrid, List, MessageCircle, Pencil, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CraftArtwork } from './CraftArtwork';
import { BUDGET_TIERS } from '../data/catalog';
import { buildWhatsappUrl } from '../lib/media';
import { formatINR, type BudgetFilter, type CraftProduct, type StoreSettings } from '../types';

interface GalleryViewProps {
  products: CraftProduct[];
  productImages: Record<string, string>;
  collections: string[];
  settings: StoreSettings;
  initialCollection?: string;
  initialBudget?: BudgetFilter;
  isAdmin: boolean;
  favorites: string[];
  onToggleFavorite: (productId: string) => void;
  onSelectProduct: (product: CraftProduct) => void;
  onQuickAdd: (product: CraftProduct) => void;
  onEditProduct: (product: CraftProduct) => void;
  onAddNewProduct: () => void;
  onManageCollections: () => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'name_asc';

function matchesBudget(price: number, budget: BudgetFilter): boolean {
  switch (budget) {
    case 'under100':
      return price < 100;
    case '100to250':
      return price >= 100 && price <= 250;
    case '250to500':
      return price > 250 && price <= 500;
    case 'over500':
      return price > 500;
    case 'all':
    default:
      return true;
  }
}

export function GalleryView({
  products,
  productImages,
  collections,
  settings,
  initialCollection = 'All',
  initialBudget = 'all',
  isAdmin,
  favorites,
  onToggleFavorite,
  onSelectProduct,
  onQuickAdd,
  onEditProduct,
  onAddNewProduct,
  onManageCollections,
}: GalleryViewProps) {
  const [category, setCategory] = useState<string>(initialCollection);
  const [budget, setBudget] = useState<BudgetFilter>(initialBudget);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    setCategory(initialCollection);
  }, [initialCollection]);

  useEffect(() => {
    setBudget(initialBudget);
  }, [initialBudget]);

  // Include both configured collections and any category used by existing products
  const allTabs = useMemo(() => {
    const merged = new Set<string>(collections);
    products.forEach((p) => {
      if (p.category) merged.add(p.category);
    });
    return ['All', ...Array.from(merged)];
  }, [collections, products]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCat = category === 'All' || p.category === category;
      const matchesPrice = matchesBudget(p.price, budget);
      const matchesStock = !inStockOnly || p.stock > 0;
      const matchesSaved = !savedOnly || favorites.includes(p.id);
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesPrice && matchesStock && matchesSaved && matchesSearch;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return a.price - b.price;
        case 'price_desc':
          return b.price - a.price;
        case 'name_asc':
          return a.title.localeCompare(b.title);
        case 'featured':
        default:
          return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      }
    });
  }, [products, category, budget, inStockOnly, savedOnly, favorites, searchTerm, sortBy]);

  const hasActiveFilters =
    category !== 'All' || budget !== 'all' || inStockOnly || savedOnly || searchTerm.trim().length > 0;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ochre font-semibold mb-1.5">
            Catalog
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-ink tracking-[-0.025em] mb-2">
            Designs &amp; Supplies
          </h1>
          <p className="text-sm sm:text-base text-clay">
            DIY kids coloring toys, return-gift packs, Tempera colors, artist brushes, and custom collections.
          </p>
        </div>

        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onManageCollections}
              className="px-4 py-2.5 rounded-full border-2 border-oat bg-card text-ink text-xs sm:text-sm font-bold hover:border-[#50B3FF] transition-colors whitespace-nowrap cursor-pointer"
            >
              + New Collection
            </button>
            <button
              type="button"
              onClick={onAddNewProduct}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F177A4] border-2 border-[#9D2F55] text-[#07002F] text-xs sm:text-sm font-bold hover:bg-[#FFF067] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              List Product
            </button>
          </div>
        ) : null}
      </div>

      {/* Dynamic Collection Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-oat">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {allTabs.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`py-1.5 text-sm font-medium border-b whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-ink border-ochre'
                    : 'text-clay border-transparent hover:text-ink'
                }`}
              >
                {cat === 'All' ? `All (${products.length})` : cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-clay absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search designs or supplies..."
            className="w-full pl-9 pr-4 py-2 border-2 border-oat bg-card text-sm text-ink placeholder:text-clay/70 focus:outline-none focus:border-[#50B3FF] rounded-[15px]"
          />
        </div>
      </div>

      {/* Budget Filter, Sort, Stock & View Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-5 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-clay font-medium mr-1">Budget:</span>
          {BUDGET_TIERS.map((tier) => {
            const active = budget === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setBudget(tier.id)}
                className={`px-3.5 py-1.5 border-2 text-xs font-bold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#07002F] bg-[#FFF067] text-[#07002F]'
                    : 'border-oat bg-card text-clay hover:text-ink hover:border-[#F177A4]'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setInStockOnly((v) => !v)}
            className={`px-3.5 py-1.5 border-2 text-xs font-bold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
              inStockOnly
                ? 'border-[#07002F] bg-[#53E84D] text-[#07002F]'
                : 'border-oat bg-card text-clay hover:text-ink hover:border-[#50B3FF]'
            }`}
          >
            In Stock Only
          </button>
          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 border-2 text-xs font-bold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
              savedOnly
                ? 'border-[#9D2F55] bg-[#F177A4] text-[#07002F]'
                : 'border-oat bg-card text-clay hover:text-ink hover:border-[#F177A4]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${savedOnly ? 'fill-[#9D2F55]' : ''}`} />
            Saved ({favorites.length})
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-clay tabular-nums whitespace-nowrap">
            {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
          </span>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-1.5 border border-oat bg-card text-xs font-medium text-ink rounded-sm focus:outline-none focus:border-sage cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>

          <div className="inline-flex border border-oat rounded-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 cursor-pointer transition-colors ${
                layoutMode === 'grid' ? 'bg-ink text-cta-fg' : 'bg-card text-clay hover:text-ink'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('list')}
              aria-label="List view"
              className={`p-1.5 cursor-pointer transition-colors ${
                layoutMode === 'list' ? 'bg-ink text-cta-fg' : 'bg-card text-clay hover:text-ink'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center border border-oat bg-card">
          <h3 className="font-display text-2xl font-medium text-ink mb-2">
            No items match this filter
          </h3>
          <p className="text-sm text-clay mb-5">
            {isAdmin
              ? 'List a new product in this collection or clear your filters.'
              : 'Try a wider budget range or browse all collections.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setBudget('all');
                  setInStockOnly(false);
                  setSavedOnly(false);
                  setSearchTerm('');
                }}
                className="px-5 py-2.5 border border-oat text-ink text-sm font-medium cursor-pointer rounded-sm"
              >
                Reset Filters
              </button>
            ) : null}
            {isAdmin ? (
              <button
                type="button"
                onClick={onAddNewProduct}
                className="px-5 py-2.5 bg-sage text-white text-sm font-medium cursor-pointer rounded-sm"
              >
                + List Product
              </button>
            ) : null}
          </div>
        </div>
      ) : layoutMode === 'list' ? (
        <div className="bg-card border border-oat divide-y divide-oat">
          {filtered.map((product) => {
            const waUrl = buildWhatsappUrl(
              settings,
              `Namaste KalaKritti Crafts! Please share details & bulk rate for: ${product.title} (${formatINR(product.price)}/pc).`
            );
            return (
              <article
                key={product.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-card-hover transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="w-full sm:w-28 aspect-[4/3] overflow-hidden border border-oat bg-linen shrink-0 cursor-pointer"
                  aria-label={`Open ${product.title}`}
                >
                  <CraftArtwork
                    imageUrl={product.imageUrl}
                    customDataUrl={productImages[product.id]}
                    alt={product.title}
                    compact
                  />
                </button>

                <div className="flex-1 min-w-0">
                  <p className="text-xs text-clay mb-0.5">
                    {product.category}
                    <span aria-hidden="true"> · </span>
                    <span className={product.stock > 0 ? '' : 'text-rust'}>
                      {product.stock > 0 ? `${product.stock} in stock` : 'Sold out'}
                    </span>
                    {product.price < 100 ? ' · Under ₹100' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left cursor-pointer"
                  >
                    <h2 className="font-display text-2xl font-medium text-ink hover:text-sage transition-colors leading-tight">
                      {product.title}
                    </h2>
                  </button>
                  <p className="text-sm text-clay mt-1 line-clamp-1">{product.shortDescription}</p>
                </div>

                <div className="flex sm:flex-col sm:items-end justify-between gap-2 shrink-0">
                  <div className="sm:text-right">
                    <span className="font-mono text-base font-medium text-ink tabular-nums">
                      {formatINR(product.price)}
                    </span>
                    <span className="text-[11px] text-clay ml-1">per pc</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => onEditProduct(product)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-oat text-xs text-ink hover:bg-linen cursor-pointer rounded-sm"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    ) : null}
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 border border-oat text-[#27B562] hover:border-[#27B562] rounded-sm transition-colors"
                        aria-label={`Order ${product.title} on WhatsApp`}
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onQuickAdd(product)}
                      className="px-3.5 py-1.5 bg-ink text-cta-fg text-xs font-medium hover:bg-sage hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap rounded-sm transition-colors"
                    >
                      {product.stock > 0 ? '+ Add to Bag' : 'Sold Out'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
          {filtered.map((product) => {
            const waUrl = buildWhatsappUrl(
              settings,
              `Namaste KalaKritti Crafts! Please share details & bulk rate for: ${product.title} (${formatINR(product.price)}/pc).`
            );
            return (
              <article
                key={product.id}
                className="bento-card group flex flex-col bg-card border-2 border-oat hover:border-[#50B3FF] rounded-[1rem] p-4 shadow-[0_6px_18px_rgba(7,0,47,0.05)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[0.75rem] bg-linen border border-oat mb-4">
                  <button
                    type="button"
                    onClick={() => (isAdmin && !productImages[product.id] && !product.imageUrl ? onEditProduct(product) : onSelectProduct(product))}
                    className="w-full h-full block cursor-pointer"
                    aria-label={isAdmin && !productImages[product.id] && !product.imageUrl ? `Upload photo for ${product.title}` : `Open ${product.title}`}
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

                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-clay mb-1">
                      {product.category}
                      <span aria-hidden="true"> · </span>
                      <span className={product.stock > 0 ? '' : 'text-rust'}>
                        {product.stock > 0 ? 'In Stock' : 'Sold Out'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left cursor-pointer"
                    >
                      <h2 className="font-display text-2xl font-medium text-ink group-hover:text-ochre transition-colors leading-tight tracking-[-0.01em]">
                        {product.title}
                      </h2>
                    </button>
                  </div>
                  <div className="text-right shrink-0 pt-1">
                    <span className="font-mono text-sm font-medium text-ink tabular-nums block">
                      {formatINR(product.price)}
                    </span>
                    <span className="text-[11px] text-clay">per pc</span>
                  </div>
                </div>

                <p className="text-sm text-clay mt-2 line-clamp-2 leading-relaxed">
                  {product.shortDescription}
                </p>

                <div className="mt-auto pt-4">
                  <div className="pt-3 border-t border-oat flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-xs font-medium text-clay hover:text-ink underline underline-offset-4 cursor-pointer"
                      >
                        Details / Bulk
                      </button>
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#27B562] hover:underline"
                          aria-label={`Order ${product.title} on WhatsApp`}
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
      )}
    </div>
  );
}
