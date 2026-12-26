import type { BudgetFilter, CraftProduct } from '../types';

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 79;

export const ART_TEMPLATES = [
  { key: 'dino_pop_kit', label: 'Dinosaur POP DIY Kit' },
  { key: 'sea_life_pop_kit', label: 'Ocean & Sea Life POP Kit' },
  { key: 'alphabet_pop_kit', label: 'Alphabet Paint-Your-Own Kit' },
  { key: 'santa_pop_kit', label: 'Festive Santa POP Kit' },
  { key: 'diamond_art_kit', label: 'Character Diamond Art Kit' },
  { key: 'lotus_diya_kit', label: 'Lotus Diya Return Gift' },
  { key: 'corporate_hamper', label: 'Corporate Branded Hamper' },
  { key: 'insulated_lunch_bag', label: 'Personalized Lunch Bag' },
  { key: 'mini_brushes_pack', label: 'Artist & Mini Brushes Pack' },
  { key: 'mineral_watercolor_12', label: '12-Pan Watercolor & Tempera' },
  { key: 'painted_goddess_bust', label: 'Hand-Painted Sculpture' },
  { key: 'floral_bust_kit', label: 'Floral Bust DIY Kit' },
  { key: 'rainbow_trinket_kit', label: 'Arch Trinket Dish Kit' },
  { key: 'botanical_frame_kit', label: 'Botanical Relief Kit' },
  { key: 'terracotta_vase', label: 'Hand-Painted Clay Vase' },
  { key: 'artisan_brush_roll', label: 'Fine Detail Brush Roll' },
];

export interface GiftOccasion {
  id: string;
  label: string;
  subtitle: string;
  collection?: string;
  budget?: BudgetFilter;
  presetType?: string;
}

export const GIFT_OCCASIONS: GiftOccasion[] = [
  {
    id: 'birthday',
    label: 'Birthday Return Gifts',
    subtitle: 'Screen-free kits under ₹180',
    budget: '100to250',
  },
  {
    id: 'under100',
    label: 'Favors Under ₹100',
    subtitle: 'Diamond art, diyas & brushes',
    budget: 'under100',
  },
  {
    id: 'corporate',
    label: 'Corporate Events',
    subtitle: 'Logo-printed bulk hampers',
    collection: 'Corporate Gifts',
  },
  {
    id: 'festive',
    label: 'Festive & Christmas',
    subtitle: 'Santa POP kits & lotus diyas',
    collection: 'Return Gifts',
  },
  {
    id: 'personalized',
    label: 'One-of-One Personalized',
    subtitle: 'Names, monograms & photos',
    collection: 'Personalized Gifts',
  },
  {
    id: 'schools',
    label: 'Schools & Activity Packs',
    subtitle: 'Bulk POP kits, paints & brushes',
    collection: 'POP Toy DIY Kits',
  },
];

export const BUDGET_TIERS: { id: BudgetFilter; label: string; hint: string }[] = [
  { id: 'all', label: 'All Prices', hint: 'Full catalog' },
  { id: 'under100', label: 'Under ₹100', hint: 'Party favors' },
  { id: '100to250', label: '₹100 – ₹250', hint: 'POP DIY kits' },
  { id: '250to500', label: '₹250 – ₹500', hint: 'Custom & corporate' },
  { id: 'over500', label: '₹500+', hint: 'Finished keepsakes' },
];

export interface BulkTierInfo {
  label: string;
  discountPercent: number;
  unitPrice: number;
  total: number;
}

export function getBulkEstimate(unitPrice: number, quantity: number): BulkTierInfo {
  const qty = Math.max(1, quantity);
  let label = 'Single / Retail';
  let discountPercent = 0;

  if (qty >= 100) {
    label = 'Corporate Wholesale (100+ pcs)';
    discountPercent = 22;
  } else if (qty >= 50) {
    label = 'Bulk Return Pack (50+ pcs)';
    discountPercent = 15;
  } else if (qty >= 15) {
    label = 'Party Pack (15+ pcs)';
    discountPercent = 8;
  }

  const discountedUnit = Math.max(1, Math.round(unitPrice * (1 - discountPercent / 100)));
  return {
    label,
    discountPercent,
    unitPrice: discountedUnit,
    total: discountedUnit * qty,
  };
}

export const DEFAULT_CATALOG: CraftProduct[] = [
  {
    id: 'kk_jungle_animals_kit',
    title: 'Jungle Animals POP Toy DIY Kit',
    category: 'POP Toy DIY Kits',
    artKey: 'floral_bust_kit',
    price: 150,
    shortDescription: 'Bear, Lion & Hippo smooth plaster figurines with watercolors and brush — perfect kids return gift.',
    description:
      'A screen-free, hands-on POP Toy coloring kit featuring three adorable hand-cast jungle friends—a sitting teddy bear, smiling lion, and happy hippo. Smooth matte finish takes watercolor and tempera colors evenly. Available as single pieces or discounted bulk birthday party packs with custom name tags.',
    includes: [
      '3x Molded POP jungle figurines (Bear, Lion & Hippo)',
      '6x Non-toxic tempera / watercolor paint pots',
      '1x Fine tip craft paintbrush (bulk brush upgrades available)',
      'Gift-ready clear party pouch or custom label box',
    ],
    materials: 'Fine Plaster of Paris (POP) marble blend, non-toxic washable colors',
    dimensions: 'Approx. 7–9 cm each figurine',
    stock: 200,
    isFeatured: true,
    leadTime: 'Ready to ship · Bulk dispatch in 2–4 days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_diamond_art_kit',
    title: 'Character Diamond Art Return Gift Kit',
    category: 'Diamond Art Kits',
    artKey: 'diamond_art_kit',
    price: 55,
    shortDescription: 'Sparkly DIY diamond gem art kit under ₹100. No strict MOQ — bulk party rates on WhatsApp.',
    description:
      'Our bestseller budget return gift for kids and party tables! Each pocket-sized kit includes a pre-printed adhesive design card, sorted colorful resin gems, applicator stylus pen, wax pad, and sorting tray for hours of calming screen-free crafting.',
    includes: [
      '1x Pre-printed adhesive character card / keychain',
      'Sorted colorful diamond resin gem packets',
      '1x Applicator pen, wax pad & mini tray',
    ],
    materials: 'Eco-friendly resin rhinestones, thick coated card base',
    dimensions: 'Approx. 10 × 10 cm craft card',
    stock: 300,
    isFeatured: true,
    leadTime: 'Ships next business day',
    isDefaultSeed: true,
  },
  {
    id: 'kk_dinosaur_pop_kit',
    title: 'Dinosaur Paint-Your-Own POP Kit',
    category: 'POP Toy DIY Kits',
    artKey: 'dino_pop_kit',
    price: 150,
    shortDescription: 'T-Rex & Stegosaurus plaster figurines with paint strip and brush for creative kids play.',
    description:
      'A roar-some hands-on painting set designed to build fine motor skills and imagination without screens. Each set ships cushioned and gift-ready—ideal for birthday return gifts, school activities, and weekend craft tables.',
    includes: [
      '3x Dinosaur POP plaster figurines',
      '6x Vibrant washable paint shades',
      '1x Wooden-handle paintbrush',
      'Gift-ready kraft sleeve (custom birthday tag on 15+ pcs)',
    ],
    materials: 'Smooth hand-cast POP, non-toxic tempera pigments',
    dimensions: 'Approx. 7–9 cm each figure',
    stock: 150,
    isFeatured: true,
    leadTime: 'Ships in 1–2 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_sea_life_pop_kit',
    title: 'Ocean & Sea Life POP Coloring Kit',
    category: 'POP Toy DIY Kits',
    artKey: 'sea_life_pop_kit',
    price: 160,
    shortDescription: 'Whale, starfish & sea turtle plaster figurines with aqua, coral, and sunshine paints.',
    description:
      'Dive into color with smooth ocean-themed POP figures ready for bright watercolor washes. Kids love mixing teal, coral, and lemon shades on the textured starfish and friendly sea turtle.',
    includes: [
      '3x Ocean-themed POP figurines (Whale, Turtle & Starfish)',
      '6x Washable paint pots',
      '1x Detail craft brush',
    ],
    materials: 'Fine casting POP, child-safe watercolors',
    dimensions: 'Approx. 6–8 cm each figure',
    stock: 120,
    isFeatured: false,
    leadTime: 'Ships in 2 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_alphabet_pop_kit',
    title: 'Alphabet Painting DIY Learning Kit',
    category: 'POP Toy DIY Kits',
    artKey: 'alphabet_pop_kit',
    price: 180,
    shortDescription: 'Chunky plaster letters ready to paint — fun phonics craft for preschools & birthdays.',
    description:
      'Make early learning playful! Pair chunky hand-cast POP alphabet letters with washable tempera shades and a soft brush. Ask on WhatsApp to customize specific initials or names for return gift packs.',
    includes: [
      'Set of 4x molded POP alphabet letters (or custom initials)',
      '6x Bright primary paint pots',
      '1x Smooth craft brush',
    ],
    materials: 'Smooth Plaster of Paris, washable tempera paints',
    dimensions: 'Approx. 6 cm tall letters',
    stock: 90,
    isFeatured: false,
    leadTime: 'Ships in 2–3 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_santa_pop_kit',
    title: 'Festive Santa & Christmas POP Kit',
    category: 'Return Gifts',
    artKey: 'santa_pop_kit',
    price: 140,
    shortDescription: 'Mini Santa, tree & star plaster figures with festive paints for holiday gifting.',
    description:
      'Bring festive magic to school parties, Secret Santa tables, and family evenings. Pre-order bulk Christmas packs with red/green ribbon wrap and personalized holiday tags.',
    includes: [
      '3x Holiday POP figurines (Santa, Tree & Star)',
      '6x Festive paints including shimmer gold',
      '1x Fine tip paintbrush',
    ],
    materials: 'Smooth casting POP, washable acrylic/tempera colors',
    dimensions: 'Approx. 6–8 cm each figure',
    stock: 180,
    isFeatured: true,
    leadTime: 'Ships in 2–4 business days (bulk pre-orders open)',
    isDefaultSeed: true,
  },
  {
    id: 'kk_lotus_diya_kit',
    title: 'Sacred Lotus Diya Return Gift Favor',
    category: 'Return Gifts',
    artKey: 'lotus_diya_kit',
    price: 95,
    shortDescription: 'Budget-friendly molded lotus diya favor for weddings, Diwali, and housewarmings.',
    description:
      'A thoughtful festive return gift under ₹100. Choose unpainted DIY lotus diyas with mini gold/ochre paint pots or ready-painted terracotta favors packed in organza pouches.',
    includes: [
      '1x Sculpted lotus clay diya (or DIY pair)',
      'Mini ochre & gold paint accent pot',
      'Gift pouch packing for bulk events',
    ],
    materials: 'Kiln-dried terracotta / clay blend, mineral pigments',
    dimensions: '8.5 cm diameter',
    stock: 250,
    isFeatured: false,
    leadTime: 'Ships in 2–3 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_corporate_hamper',
    title: 'Custom Branded Corporate Gift Hamper',
    category: 'Corporate Gifts',
    artKey: 'corporate_hamper',
    price: 499,
    shortDescription: 'Logo-printed office hamper with notebook, pen, desk keepsake & gift box packing.',
    description:
      'Curated corporate gifting tailored for employee onboarding, client appreciation, conferences, and Diwali hampers. Send your logo and quantity on WhatsApp Business for custom branding mockups and wholesale rates.',
    includes: [
      '1x Hardbound diary / kraft notebook (logo customizable)',
      '1x Matte metal pen & custom ceramic/desk favor',
      '1x Rigid keepsake gift box with branded sleeve',
    ],
    materials: 'Recycled textured board, metal stationery, ceramic/craft accents',
    dimensions: '26 × 20 × 9 cm gift hamper box',
    stock: 100,
    isFeatured: true,
    leadTime: 'Custom branding ships in 5–7 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_insulated_lunch_bag',
    title: 'Personalized Insulated Lunch Tote Bag',
    category: 'Personalized Gifts',
    artKey: 'insulated_lunch_bag',
    price: 299,
    shortDescription: 'Thermal foil-lined lunch bag customized with names, initials, or company logos.',
    description:
      'A practical everyday personalized gift loved for kids’ school lunches, office teams, and return gift upgrades. Sturdy woven exterior with easy-wipe thermal lining keeps meals warm or cool on the go.',
    includes: [
      '1x Thermal insulated zip lunch bag',
      'Custom name / monogram or brand print option',
      'Gift-ready protective sleeve',
    ],
    materials: 'Durable coated canvas exterior, food-safe aluminum thermal lining',
    dimensions: '23 × 16 × 19 cm',
    stock: 80,
    isFeatured: true,
    leadTime: 'Custom prints ship in 3–4 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_artist_brushes_pack',
    title: 'Artist & Mini Craft Brushes (Pack of 10)',
    category: 'Art Supplies',
    artKey: 'mini_brushes_pack',
    price: 85,
    shortDescription: 'Mix of 12 cm artist brushes & 6.5 cm mini brushes — ideal for DIY kit packing.',
    description:
      'Stock up for school workshops, party DIY kits, or studio painting! Wholesale bulk rates available directly on WhatsApp starting at ₹3.50/pc (12 cm) and ₹4/pc (6.5 cm mini) for 100+ pcs.',
    includes: [
      '5x Artist Brushes (12 cm wooden handle)',
      '5x Cute Mini Brushes (6.5 cm — fits return gift pouches)',
    ],
    materials: 'Smooth wooden shafts, soft nylon bristles, metal ferrule',
    dimensions: '12 cm & 6.5 cm lengths',
    stock: 500,
    isFeatured: false,
    leadTime: 'Ships next business day',
    isDefaultSeed: true,
  },
  {
    id: 'kk_mineral_watercolor_12',
    title: '12-Shade Tempera & Watercolor Set',
    category: 'Art Supplies',
    artKey: 'mineral_watercolor_12',
    price: 240,
    shortDescription: 'Vibrant water-soluble shades tailored for POP figurines, paper, and clay crafts.',
    description:
      'Richly pigmented washable paint set that glides smoothly over plaster POP toys, terracotta diyas, and cold-press art sheets. Ideal add-on with every return gift kit.',
    includes: [
      '12x Bright tempera / watercolor shades',
      '1x Mixing tray lid',
      '1x Student round brush',
    ],
    materials: 'Non-toxic student-grade washable pigments',
    dimensions: '14 × 8 × 2 cm compact case',
    stock: 110,
    isFeatured: false,
    leadTime: 'Ships in 1–2 business days',
    isDefaultSeed: true,
  },
  {
    id: 'kk_painted_goddess_bust',
    title: 'Hand-Painted Blossom Keepsake Sculpture',
    category: 'Finished Crafts',
    artKey: 'painted_goddess_bust',
    price: 1250,
    shortDescription: 'One-of-one finished studio piece painted in layered pastel washes & satin lacquer.',
    description:
      'Finished by hand in our studio across six slow drying coats. Sealed with velvety protective lacquer and packed in a gift-ready keepsake box—ideal for anniversaries, housewarmings, and custom gifting.',
    includes: [
      '1x Finished signed sculpture',
      'Personal gift message card',
      'Rigid gift-ready keepsake box',
    ],
    materials: 'Sealed marble-dust plaster, watercolor washes & matte lacquer',
    dimensions: '14 cm height × 10 cm width',
    stock: 8,
    isFeatured: false,
    leadTime: 'Ships in 3–4 business days',
    isDefaultSeed: true,
  },
];

export const CUSTOM_PALETTES = [
  'Bright Kids Primary & Pastel',
  'Earthy Sage & Ochre',
  'Festive Red, Gold & Ivory',
  'Corporate Brand Colors (specify below)',
  'Custom (described in brief)',
];
