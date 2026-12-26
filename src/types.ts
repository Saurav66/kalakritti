import type { Timestamp } from 'firebase/firestore';

export type ProductCategory = string;

export type OrderStatus =
  | 'Order Placed'
  | 'Sketching'
  | 'Crafting'
  | 'Painting & Glazing'
  | 'Quality Check'
  | 'Ready to Ship'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'card' | 'upi' | 'cod' | 'payu' | 'whatsapp';
export type PaymentStatus = 'Paid' | 'Cash on Delivery' | 'Pending Quote' | 'Pending PayU' | 'Payment Failed';
export type OrderType = 'store' | 'custom';
export type SenderRole = 'customer' | 'studio';

export interface StoreSettings {
  whatsappNumber: string;
  whatsappGreeting: string;
  instagramHandle?: string;
  studioCity?: string;
  studioEmail?: string;
  announcementText?: string;
  freeShippingThreshold?: number;
  standardShippingFee?: number;
  collections?: string[];
}

export const ORDER_STAGES: OrderStatus[] = [
  'Order Placed',
  'Sketching',
  'Crafting',
  'Painting & Glazing',
  'Quality Check',
  'Ready to Ship',
  'Shipped',
  'Delivered',
];

export const DEFAULT_COLLECTIONS: string[] = [
  'POP Toy DIY Kits',
  'Diamond Art Kits',
  'Return Gifts',
  'Corporate Gifts',
  'Personalized Gifts',
  'Art Supplies',
  'Finished Crafts',
];

export const PRODUCT_CATEGORIES: string[] = DEFAULT_COLLECTIONS;

export type BudgetFilter = 'all' | 'under100' | '100to250' | '250to500' | 'over500';

export interface CraftProduct {
  id: string;
  title: string;
  category: ProductCategory;
  artKey: string;
  imageUrl?: string;
  price: number;
  shortDescription: string;
  description: string;
  includes?: string[];
  materials?: string;
  dimensions?: string;
  stock: number;
  isFeatured: boolean;
  leadTime?: string;
  isDefaultSeed?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CartItem {
  product: CraftProduct;
  quantity: number;
  note?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  addressLine?: string;
  city?: string;
  postalCode?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  shippingPhone?: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  orderType: OrderType;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  itemCount: number;
  itemsSummary: string;
  customBrief?: string;
  customPalette?: string;
  customDimensions?: string;
  targetDate?: string;
  makerNote?: string;
  trackingCode?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderLineItem {
  id: string;
  orderId: string;
  customerId: string;
  productId: string;
  title: string;
  category: string;
  artKey: string;
  unitPrice: number;
  quantity: number;
  note?: string;
}

export interface OrderUpdateLog {
  id: string;
  stage: OrderStatus;
  note: string;
  authorId: string;
  authorName: string;
  authorRole: SenderRole;
  createdAt?: Timestamp;
}

export interface ConversationRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  orderId?: string;
  orderNumber?: string;
  subject: string;
  lastMessagePreview: string;
  lastSenderRole: SenderRole;
  status: 'open' | 'resolved';
  unreadByStudio: boolean;
  unreadByCustomer: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MessageRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: SenderRole;
  body: string;
  createdAt?: Timestamp;
}

export type AppView = 'home' | 'gallery' | 'custom' | 'orders' | 'messages' | 'studio';

export const LIMITS = {
  TITLE_MAX: 100,
  SHORT_DESC_MAX: 200,
  DESC_MAX: 1500,
  NOTE_MAX: 240,
  BRIEF_MAX: 1200,
  MAKER_NOTE_MAX: 600,
  SUBJECT_MAX: 120,
  MESSAGE_MAX: 1500,
  ADDRESS_MAX: 300,
  NAME_MAX: 100,
  CITY_MAX: 100,
  PHONE_MAX: 30,
  POSTAL_MAX: 20,
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts as unknown as string);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Just now';
  }
}

export function formatTimeShort(ts?: Timestamp | null): string {
  if (!ts) return 'Now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts as unknown as string);
    return date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Now';
  }
}

export function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function generateOrderNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const alpha = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `KK-${num}${alpha}`;
}
