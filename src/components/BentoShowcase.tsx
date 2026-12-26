import { ArrowRight, Brush, Palette, Plus, Sparkles, Star } from 'lucide-react';
import { useState } from 'react';
import type { CraftProduct } from '../types';

interface BentoShowcaseProps {
  products: CraftProduct[];
  collections: string[];
  isAdmin: boolean;
  onOpenCollection: (collectionName: string) => void;
  onOpenAllShop: () => void;
  onAddNewProduct: () => void;
}

const TEMPERA_SWATCHES = [
  { id: 'pink', label: 'Balloon Pink', hex: '#F177A4', shade: '#9D2F55' },
  { id: 'sky', label: 'Sky Blue', hex: '#50B3FF', shade: '#1473CC' },
  { id: 'sun', label: 'Sunbeam', hex: '#FFF067', shade: '#B59B00' },
  { id: 'green', label: 'Play Green', hex: '#53E84D', shade: '#1C8E18' },
  { id: 'berry', label: 'Berry', hex: '#9D2F55', shade: '#631B34' },
  { id: 'lavender', label: 'Cloud Blue', hex: '#D2E4FF', shade: '#50B3FF' },
];

export function BentoShowcase({
  products,
  collections,
  isAdmin,
  onOpenCollection,
  onOpenAllShop,
  onAddNewProduct,
}: BentoShowcaseProps) {
  const [selectedColor, setSelectedColor] = useState(TEMPERA_SWATCHES[0]);
  const [accentColor, setAccentColor] = useState(TEMPERA_SWATCHES[2]);
  const [activeLayer, setActiveLayer] = useState<'main' | 'accent'>('main');

  const toyCount = products.filter((p) => p.category === 'POP Toy DIY Kits').length;
  const supplyCount = products.filter((p) => p.category === 'Art Supplies').length;

  const handleSwatchClick = (swatch: (typeof TEMPERA_SWATCHES)[number]) => {
    if (activeLayer === 'main') {
      setSelectedColor(swatch);
    } else {
      setAccentColor(swatch);
    }
  };

  return (
    <section
      aria-label="Our DIY Toys, Designs & Tempera Supplies"
      className="graph-paper border-b-2 border-[#50B3FF]/35 py-14 sm:py-20 lg:py-24"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        {/* Playful Bento Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#9D2F55] dark:text-[#F177A4] font-semibold mb-2">
              DIY Kids Studio
            </p>
            <h2 className="balloon-title text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.02] tracking-[-0.03em]">
              Our Kits
            </h2>
            <p className="text-sm sm:text-base text-clay mt-3 max-w-xl">
              Pick a design, choose your own Tempera colors, and paint every toy your way — single pieces or classroom &amp; birthday packs.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={onAddNewProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F177A4] border-2 border-[#9D2F55] text-[#07002F] text-xs font-bold hover:bg-[#FFF067] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Publish Design
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenAllShop}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-card border-2 border-[#50B3FF] text-ink text-xs sm:text-sm font-bold hover:bg-[#50B3FF] hover:text-[#07002F] transition-colors cursor-pointer whitespace-nowrap"
            >
              Browse All ({products.length})
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Things, Inc Bento Grid: 1 large rounded card left + 2 stacked rounded cards right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* LEFT LARGE CARD: DIY Color-Your-Own Toys (equivalent to "Rooms") */}
          <div className="lg:col-span-7 bento-card relative rounded-[1rem] border-[3px] border-[#50B3FF] bg-gradient-to-br from-[#50B3FF] via-[#7CC7FF] to-[#D2E4FF] dark:from-[#123A73] dark:via-[#163566] dark:to-[#0F2447] p-5 sm:p-7 flex flex-col justify-between min-h-[460px] lg:min-h-[540px] shadow-[0_14px_34px_rgba(7,0,47,0.12)] overflow-hidden">
            {/* Decorative floating Sunbeam Kid-Safe Award badge */}
            <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF067] border-2 border-[#07002F] text-[#07002F] text-xs font-bold shadow-[0_3px_0_#07002F]">
                <Star className="w-3.5 h-3.5 fill-[#07002F]" />
                Pick Your Own Colors
              </div>
              <span className="font-mono text-xs font-semibold text-[#07002F] bg-[#FAFAFA]/90 px-3 py-1 rounded-full border border-[#07002F]/15 tabular-nums">
                {toyCount > 0 ? `${toyCount} toy kits` : 'Paint-ready'}
              </span>
            </div>

            {/* Interactive Play Canvas Preview (pure crisp geometric SVG + live Tempera paint switcher) */}
            <div className="relative z-10 my-6 flex-1 flex flex-col items-center justify-center bg-[#FAFAFA]/85 dark:bg-[#0D1A35]/85 backdrop-blur-sm rounded-[1rem] border-2 border-[#07002F]/12 p-5 sm:p-6">
              <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8">
                {/* Isometric-inspired geometric craft star/house painting preview */}
                <div className="w-40 h-40 sm:w-48 sm:h-48 shrink-0 flex items-center justify-center animate-float-slow">
                  <svg
                    viewBox="0 0 200 200"
                    className="w-full h-full drop-shadow-[0_10px_18px_rgba(7,0,47,0.16)]"
                    role="img"
                    aria-label={`DIY painting preview colored in ${selectedColor.label} and ${accentColor.label}`}
                  >
                    {/* Craft easel card */}
                    <rect x="26" y="22" width="148" height="156" rx="22" fill="#FFFFFF" stroke="#07002F" strokeWidth="4" />
                    {/* Playful painted character / star toy shape */}
                    <path
                      d="M100 44 L117 80 L156 85 L127 112 L135 150 L100 131 L65 150 L73 112 L44 85 L83 80 Z"
                      fill={selectedColor.hex}
                      stroke="#07002F"
                      strokeWidth="4"
                      strokeLinejoin="round"
                      className="transition-colors duration-200"
                    />
                    {/* Paint accent circle */}
                    <circle
                      cx="100"
                      cy="101"
                      r="17"
                      fill={accentColor.hex}
                      stroke="#07002F"
                      strokeWidth="3.5"
                      className="transition-colors duration-200"
                    />
                    {/* Paint eyes */}
                    <circle cx="94" cy="99" r="2.6" fill="#07002F" />
                    <circle cx="106" cy="99" r="2.6" fill="#07002F" />
                    <path d="M94 107 Q100 112 106 107" fill="none" stroke="#07002F" strokeWidth="2.4" strokeLinecap="round" />
                    {/* Mini paint dots on card edge */}
                    <circle cx="48" cy="44" r="6" fill="#F177A4" />
                    <circle cx="64" cy="44" r="6" fill="#FFF067" />
                    <circle cx="80" cy="44" r="6" fill="#53E84D" />
                  </svg>
                </div>

                {/* Live Color Switcher */}
                <div className="w-full sm:w-auto flex-1 max-w-[260px] space-y-3 text-center sm:text-left">
                  <div className="inline-flex p-1 rounded-full bg-[#D2E4FF] dark:bg-[#1C2D56] border border-[#50B3FF]/40">
                    <button
                      type="button"
                      onClick={() => setActiveLayer('main')}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        activeLayer === 'main'
                          ? 'bg-[#FAFAFA] text-[#07002F] shadow-sm'
                          : 'text-clay hover:text-ink'
                      }`}
                    >
                      Toy Color
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveLayer('accent')}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        activeLayer === 'accent'
                          ? 'bg-[#FAFAFA] text-[#07002F] shadow-sm'
                          : 'text-clay hover:text-ink'
                      }`}
                    >
                      Center Accent
                    </button>
                  </div>

                  <p className="text-xs font-medium text-clay">
                    Tap a Tempera shade to test your combo:
                  </p>

                  <div className="flex flex-wrap justify-center sm:justify-start gap-2.5">
                    {TEMPERA_SWATCHES.map((sw) => {
                      const active =
                        (activeLayer === 'main' && selectedColor.id === sw.id) ||
                        (activeLayer === 'accent' && accentColor.id === sw.id);
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => handleSwatchClick(sw)}
                          title={sw.label}
                          aria-label={`Paint with ${sw.label}`}
                          style={{ backgroundColor: sw.hex }}
                          className={`w-9 h-9 rounded-full border-2 cursor-pointer transition-transform ${
                            active
                              ? 'border-[#07002F] dark:border-white scale-110 shadow-[0_3px_0_#07002F]'
                              : 'border-[#07002F]/30 hover:scale-105'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <p className="font-mono text-[11px] text-ink/80">
                    {selectedColor.label} + {accentColor.label}
                  </p>
                </div>
              </div>
            </div>

            {/* Floating Cloud White Text Panel */}
            <div className="relative z-10 bg-[#FAFAFA] dark:bg-[#152242] border-2 border-[#07002F]/10 dark:border-[#50B3FF]/30 rounded-[1rem] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 shadow-[0_8px_22px_rgba(7,0,47,0.1)]">
              <div className="max-w-md">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-[-0.02em] leading-tight">
                  DIY Design Toys
                </h3>
                <p className="text-sm text-clay mt-1.5 leading-relaxed">
                  Smooth paint-your-own figurines and cutouts where kids mix colors freely from their own imagination — screen-free fun for home, schools, and birthday tables.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCollection('POP Toy DIY Kits')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#07002F] dark:bg-[#50B3FF] text-[#FAFAFA] dark:text-[#07002F] text-sm font-bold hover:bg-[#9D2F55] dark:hover:bg-[#F177A4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore Toys
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* RIGHT STACKED COLUMN: 2 Rounded Cards */}
          <div className="lg:col-span-5 flex flex-col gap-5 lg:gap-6">
            {/* TOP RIGHT CARD: A Bunch of Designs (equivalent to "A Bunch of Things") */}
            <div className="bento-card flex-1 relative rounded-[1rem] border-[3px] border-[#F177A4] bg-gradient-to-br from-[#FFE0EC] via-[#F9C6D9] to-[#F177A4] dark:from-[#4B1A33] dark:via-[#632243] dark:to-[#9D2F55] p-5 sm:p-6 flex flex-col justify-between min-h-[250px] shadow-[0_12px_28px_rgba(157,47,85,0.16)] overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAFAFA] border-2 border-[#9D2F55] text-[#9D2F55] text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  {collections.length} Collections
                </div>
                <span className="font-mono text-xs font-bold text-[#07002F] bg-[#FFF067] px-2.5 py-1 rounded-full border border-[#07002F]">
                  New drops
                </span>
              </div>

              {/* Compact playful row of design category tiles */}
              <div className="my-4 grid grid-cols-2 gap-2">
                {collections.slice(0, 4).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onOpenCollection(col)}
                    className="text-left px-3 py-2 rounded-[12px] bg-[#FAFAFA]/92 dark:bg-[#152242]/92 border border-[#9D2F55]/25 hover:border-[#07002F] dark:hover:border-[#FFF067] text-xs font-bold text-ink truncate transition-colors cursor-pointer"
                  >
                    {col}
                  </button>
                ))}
              </div>

              <div className="bg-[#FAFAFA] dark:bg-[#152242] rounded-[1rem] p-4 sm:p-5 border border-[#9D2F55]/20 flex items-center justify-between gap-3 shadow-[0_6px_16px_rgba(7,0,47,0.08)]">
                <div className="min-w-0">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-ink tracking-[-0.02em] leading-tight">
                    A Bunch of Designs
                  </h3>
                  <p className="text-xs sm:text-sm text-clay mt-1 leading-snug">
                    Browse animals, space, festive themes, and custom return-gift designs ready to publish.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAllShop}
                  aria-label="Open all designs"
                  className="w-11 h-11 rounded-full bg-[#F177A4] border-2 border-[#9D2F55] text-[#07002F] flex items-center justify-center shrink-0 hover:bg-[#FFF067] transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* BOTTOM RIGHT CARD: Tempera Colors & Brushes (equivalent to "Worlds") */}
            <div className="bento-card flex-1 relative rounded-[1rem] border-[3px] border-[#07002F] dark:border-[#53E84D] bg-gradient-to-br from-[#07002F] via-[#122659] to-[#1D468A] p-5 sm:p-6 flex flex-col justify-between min-h-[250px] shadow-[0_12px_28px_rgba(7,0,47,0.2)] overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#53E84D] border-2 border-[#07002F] text-[#07002F] text-xs font-bold">
                  <Palette className="w-3.5 h-3.5" />
                  Raw Materials
                </div>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="w-4 h-4 rounded-full bg-[#F177A4] border border-white/60" />
                  <span className="w-4 h-4 rounded-full bg-[#FFF067] border border-white/60" />
                  <span className="w-4 h-4 rounded-full bg-[#50B3FF] border border-white/60" />
                  <span className="w-4 h-4 rounded-full bg-[#53E84D] border border-white/60" />
                </div>
              </div>

              <div className="my-4 flex items-center gap-4 text-[#FAFAFA]">
                <div className="w-12 h-12 rounded-2xl bg-[#FAFAFA]/15 border border-[#FAFAFA]/25 flex items-center justify-center shrink-0">
                  <Brush className="w-6 h-6 text-[#FFF067]" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#D2E4FF] tabular-nums">
                    {supplyCount > 0 ? `${supplyCount} supply packs listed` : 'Bulk & refill ready'}
                  </p>
                  <p className="text-sm font-semibold text-white leading-snug mt-0.5">
                    Non-toxic Tempera paint pots, 12 cm &amp; 6.5 cm artist brushes, trays &amp; refill bottles.
                  </p>
                </div>
              </div>

              <div className="bg-[#FAFAFA] dark:bg-[#152242] rounded-[1rem] p-4 sm:p-5 border border-white/20 flex items-center justify-between gap-3 shadow-[0_6px_16px_rgba(7,0,47,0.18)]">
                <div className="min-w-0">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-ink tracking-[-0.02em] leading-tight">
                    Tempera &amp; Brushes
                  </h3>
                  <p className="text-xs sm:text-sm text-clay mt-1 leading-snug">
                    Washable raw art materials crafted for bright coverage on plaster and wood.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCollection('Art Supplies')}
                  aria-label="Shop Tempera colors and brushes"
                  className="w-11 h-11 rounded-full bg-[#53E84D] border-2 border-[#07002F] text-[#07002F] flex items-center justify-center shrink-0 hover:bg-[#FFF067] transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
