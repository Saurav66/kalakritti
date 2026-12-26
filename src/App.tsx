/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CustomOrderView } from './components/CustomOrderView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { GalleryView } from './components/GalleryView';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MessagesView } from './components/MessagesView';
import { OrdersPortalView } from './components/OrdersPortalView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductEditorModal } from './components/ProductEditorModal';
import { StudioManagerView } from './components/StudioManagerView';
import { WhatsappButton } from './components/WhatsappButton';
import { DEFAULT_CATALOG } from './data/catalog';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import { DEFAULT_STORE_SETTINGS } from './lib/media';
import {
  DEFAULT_COLLECTIONS,
  type AppView,
  type BudgetFilter,
  type CartItem,
  type ConversationRecord,
  type CraftProduct,
  type OrderRecord,
  type StoreSettings,
  type UserProfile,
} from './types';

const CART_STORAGE_KEY = 'kalakritti_bag_v1';
const THEME_STORAGE_KEY = 'kalakritti_theme_v2';
const FAVORITES_STORAGE_KEY = 'kalakritti_favorites_v1';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [galleryCollection, setGalleryCollection] = useState<string>('All');
  const [galleryBudget, setGalleryBudget] = useState<BudgetFilter>('all');
  const [studioTab, setStudioTab] = useState<'orders' | 'catalog' | 'connections'>('orders');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [products, setProducts] = useState<CraftProduct[]>(DEFAULT_CATALOG);
  const [productImages, setProductImages] = useState<Record<string, string>>({});
  const [usingDefaultCatalog, setUsingDefaultCatalog] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [payuStatus, setPayuStatus] = useState<{ configured: boolean; mode: 'test' | 'production' }>({
    configured: false,
    mode: 'test',
  });

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [convosLoading, setConvosLoading] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<CraftProduct | null>(null);
  const [editorState, setEditorState] = useState<{ open: boolean; product: CraftProduct | null }>({
    open: false,
    product: null,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [focusOrderId, setFocusOrderId] = useState<string | null>(null);
  const [draftOrderForMsg, setDraftOrderForMsg] = useState<OrderRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email === ADMIN_EMAIL
  );

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage errors
    }
  }, [favorites]);

  const handleToggleFavorite = useCallback((productId: string) => {
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load PayU server readiness status (public flag only — never secrets)
  useEffect(() => {
    fetch('/api/payu/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; mode?: 'test' | 'production' } | null) => {
        if (data && typeof data.configured === 'boolean') {
          setPayuStatus({
            configured: data.configured,
            mode: data.mode === 'production' ? 'production' : 'test',
          });
        }
      })
      .catch(() => {});
  }, []);

  // Load public catalog + uploaded custom product images
  const loadCatalog = useCallback(async () => {
    try {
      const [prodSnap, imgSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(50))),
        getDocs(query(collection(db, 'productImages'), limit(50))),
      ]);

      const imgMap: Record<string, string> = {};
      imgSnap.docs.forEach((d) => {
        const data = d.data() as { dataUrl?: string };
        if (data.dataUrl) imgMap[d.id] = data.dataUrl;
      });
      setProductImages(imgMap);

      if (!prodSnap.empty) {
        setProducts(
          prodSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CraftProduct, 'id'>),
          }))
        );
        setUsingDefaultCatalog(false);
      } else {
        setProducts(DEFAULT_CATALOG);
        setUsingDefaultCatalog(true);
      }
    } catch {
      // Keep default catalog visible gracefully
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'store'));
      if (snap.exists()) {
        setSettings({
          ...DEFAULT_STORE_SETTINGS,
          ...(snap.data() as Partial<StoreSettings>),
        });
      }
    } catch {
      // Use defaults until owner configures WhatsApp Business
    }
  }, []);

  useEffect(() => {
    loadCatalog();
    loadSettings();
  }, [loadCatalog, loadSettings, user?.uid]);

  // Handle PayU redirect verification after customer returns from PayU checkout
  useEffect(() => {
    if (!authReady || !user) return;
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    const txnid = params.get('txnid');
    const orderId = params.get('orderId');

    if (!payment || !txnid) return;

    fetch(`/api/payu/verify/${encodeURIComponent(txnid)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(async (result: { found?: boolean; status?: string; mihpayid?: string } | null) => {
        if (orderId && result?.found) {
          const isPaid = result.status === 'success';
          await updateDoc(doc(db, 'orders', orderId), {
            paymentStatus: isPaid ? 'Paid' : 'Payment Failed',
            paymentRef: (result.mihpayid || txnid).slice(0, 80),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setFocusOrderId(orderId);
          setActiveView('orders');
          showToast(isPaid ? 'PayU payment confirmed!' : 'PayU payment did not complete.');
        }
        window.history.replaceState({}, '', window.location.pathname);
      })
      .catch(() => {
        window.history.replaceState({}, '', window.location.pathname);
      });
  }, [authReady, user, showToast]);

  // Load saved profile
  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      return;
    }
    getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        if (snap.exists()) setProfile(snap.data() as UserProfile);
      })
      .catch(() => {});
  }, [authReady, user?.uid]);

  // Live orders listener
  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    const q = isAdmin
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
      : query(
          collection(db, 'orders'),
          where('customerId', '==', user.uid),
          orderBy('createdAt', 'desc'),
          limit(50)
        );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setOrders(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<OrderRecord, 'id'>),
          }))
        );
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );
    return unsubscribe;
  }, [authReady, user?.uid, isAdmin]);

  // Live conversations listener
  useEffect(() => {
    if (!authReady || !user) {
      setConversations([]);
      return;
    }
    setConvosLoading(true);
    const q = isAdmin
      ? query(collection(db, 'conversations'), orderBy('updatedAt', 'desc'), limit(40))
      : query(
          collection(db, 'conversations'),
          where('customerId', '==', user.uid),
          orderBy('updatedAt', 'desc'),
          limit(40)
        );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setConversations(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ConversationRecord, 'id'>),
          }))
        );
        setConvosLoading(false);
      },
      (error) => {
        setConvosLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'conversations');
      }
    );
    return unsubscribe;
  }, [authReady, user?.uid, isAdmin]);

  const handleSignIn = useCallback(async () => {
    setAuthModalOpen(true);
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
    showToast('Signed in to KalaKritti Crafts');
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveView('home');
    showToast('Signed out');
  }, [showToast]);

  const handleAddToCart = useCallback(
    (product: CraftProduct, quantity = 1, note?: string) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.product.id === product.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(Math.max(1, product.stock), next[idx].quantity + quantity),
            note: note || next[idx].note,
          };
          return next;
        }
        return [...prev, { product, quantity, note }];
      });
      showToast(`Added ${product.title} to your bag`);
    },
    [showToast]
  );

  const handleUpdateQty = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.max(0, Math.min(item.product.stock || 50, item.quantity + delta)) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const handleRemoveFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const collections = useMemo(() => {
    const base =
      settings.collections && settings.collections.length > 0
        ? settings.collections
        : DEFAULT_COLLECTIONS;
    const merged = new Set<string>(base);
    products.forEach((p) => {
      if (p.category && p.category.trim().length >= 2) {
        merged.add(p.category.trim());
      }
    });
    return Array.from(merged);
  }, [settings.collections, products]);

  const persistCollections = useCallback(
    async (nextCols: string[]) => {
      const cleaned = Array.from(
        new Set(nextCols.map((c) => c.trim().slice(0, 40)).filter((c) => c.length >= 2))
      ).slice(0, 24);
      const payload: Record<string, unknown> = {
        whatsappNumber: settings.whatsappNumber || '',
        whatsappGreeting: settings.whatsappGreeting || '',
        collections: cleaned,
        updatedAt: serverTimestamp(),
      };
      if (settings.instagramHandle !== undefined) {
        payload.instagramHandle = settings.instagramHandle.slice(0, 60);
      }
      if (settings.studioCity !== undefined) {
        payload.studioCity = settings.studioCity.slice(0, 80);
      }
      if (settings.studioEmail !== undefined) {
        payload.studioEmail = settings.studioEmail.slice(0, 160);
      }
      if (settings.announcementText !== undefined) {
        payload.announcementText = settings.announcementText.slice(0, 160);
      }
      if (typeof settings.freeShippingThreshold === 'number') {
        payload.freeShippingThreshold = settings.freeShippingThreshold;
      }
      if (typeof settings.standardShippingFee === 'number') {
        payload.standardShippingFee = settings.standardShippingFee;
      }

      await setDoc(doc(db, 'settings', 'store'), payload);
      setSettings((prev) => ({ ...prev, collections: cleaned }));
    },
    [settings]
  );

  const handleCreateCollection = useCallback(
    async (name: string) => {
      const trimmed = name.trim().slice(0, 40);
      if (trimmed.length < 2) {
        throw new Error('Collection name must be at least 2 characters.');
      }
      const existing =
        settings.collections && settings.collections.length > 0
          ? settings.collections
          : DEFAULT_COLLECTIONS;
      if (existing.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
        showToast(`"${trimmed}" already exists`);
        return;
      }
      if (existing.length >= 24) {
        throw new Error('Maximum 24 custom collections allowed.');
      }
      await persistCollections([...existing, trimmed]);
      showToast(`Added "${trimmed}" collection`);
    },
    [settings.collections, persistCollections, showToast]
  );

  const handleRemoveCollection = useCallback(
    async (name: string) => {
      const existing =
        settings.collections && settings.collections.length > 0
          ? settings.collections
          : DEFAULT_COLLECTIONS;
      const next = existing.filter((c) => c !== name);
      await persistCollections(next);
      if (galleryCollection === name) {
        setGalleryCollection('All');
      }
      showToast(`Removed "${name}" from collections`);
    },
    [settings.collections, persistCollections, galleryCollection, showToast]
  );

  const navigateTo = useCallback((view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCollection = useCallback((collectionName: string) => {
    setGalleryCollection(collectionName);
    setGalleryBudget('all');
    setActiveView('gallery');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenShopFilter = useCallback(
    (opts: { collection?: string; budget?: BudgetFilter }) => {
      setGalleryCollection(opts.collection || 'All');
      setGalleryBudget(opts.budget || 'all');
      setActiveView('gallery');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleManageCollections = useCallback(() => {
    setStudioTab('catalog');
    setActiveView('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openWhatsappSettings = useCallback(() => {
    setStudioTab('connections');
    setActiveView('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadMessages = conversations.filter((c) =>
    isAdmin ? c.unreadByStudio : c.unreadByCustomer
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <Header
        activeView={activeView}
        onNavigate={navigateTo}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        isAdmin={isAdmin}
        userLabel={user?.phoneNumber || user?.email || null}
        onSignIn={handleSignIn}
        unreadMessages={unreadMessages}
        announcementText={settings.announcementText}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1">
        <ErrorBoundary>
          {activeView === 'home' ? (
            <HomeView
              products={products}
              productImages={productImages}
              collections={collections}
              settings={settings}
              isAdmin={isAdmin}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onNavigate={navigateTo}
              onOpenCollection={handleOpenCollection}
              onOpenShopFilter={handleOpenShopFilter}
              onSelectProduct={setSelectedProduct}
              onQuickAdd={(p) => handleAddToCart(p, 1)}
              onEditProduct={(p) => setEditorState({ open: true, product: p })}
              onAddNewProduct={() => setEditorState({ open: true, product: null })}
            />
          ) : null}

          {activeView === 'gallery' ? (
            <GalleryView
              products={products}
              productImages={productImages}
              collections={collections}
              settings={settings}
              initialCollection={galleryCollection}
              initialBudget={galleryBudget}
              isAdmin={isAdmin}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={setSelectedProduct}
              onQuickAdd={(p) => handleAddToCart(p, 1)}
              onEditProduct={(p) => setEditorState({ open: true, product: p })}
              onAddNewProduct={() => setEditorState({ open: true, product: null })}
              onManageCollections={handleManageCollections}
            />
          ) : null}

          {activeView === 'custom' ? (
            <CustomOrderView
              user={
                user
                  ? {
                      uid: user.uid,
                      displayName: user.displayName,
                      email: user.email,
                      phoneNumber: user.phoneNumber,
                      emailVerified: user.emailVerified,
                    }
                  : null
              }
              profile={profile}
              settings={settings}
              onSignIn={handleSignIn}
              onCreated={(orderId) => {
                setFocusOrderId(orderId);
                showToast('Custom request submitted');
              }}
            />
          ) : null}

          {activeView === 'orders' ? (
            <OrdersPortalView
              user={
                user
                  ? {
                      uid: user.uid,
                      displayName: user.displayName,
                      email: user.email,
                      phoneNumber: user.phoneNumber,
                    }
                  : null
              }
              orders={orders}
              settings={settings}
              loading={ordersLoading}
              onSignIn={handleSignIn}
              initialSelectedId={focusOrderId}
              onMessageOrder={(order) => {
                setDraftOrderForMsg(order);
                navigateTo('messages');
              }}
              onExploreGallery={() => navigateTo('gallery')}
              onNotify={showToast}
            />
          ) : null}

          {activeView === 'messages' ? (
            <MessagesView
              user={
                user
                  ? {
                      uid: user.uid,
                      displayName: user.displayName,
                      email: user.email,
                      phoneNumber: user.phoneNumber,
                    }
                  : null
              }
              isAdmin={isAdmin}
              conversations={conversations}
              orders={orders}
              loading={convosLoading}
              onSignIn={handleSignIn}
              draftOrderRef={draftOrderForMsg}
              onClearDraftOrder={() => setDraftOrderForMsg(null)}
            />
          ) : null}

          {activeView === 'studio' && isAdmin ? (
            <StudioManagerView
              user={
                user
                  ? {
                      uid: user.uid,
                      displayName: user.displayName,
                      email: user.email,
                    }
                  : null
              }
              orders={orders}
              products={products}
              productImages={productImages}
              collections={collections}
              settings={settings}
              payuStatus={payuStatus}
              usingDefaultCatalog={usingDefaultCatalog}
              initialTab={studioTab}
              onCatalogChanged={loadCatalog}
              onSettingsChanged={loadSettings}
              onCreateCollection={handleCreateCollection}
              onRemoveCollection={handleRemoveCollection}
              onEditProduct={(p) => setEditorState({ open: true, product: p })}
              onAddNewProduct={() => setEditorState({ open: true, product: null })}
            />
          ) : null}
        </ErrorBoundary>
      </main>

      <Footer
        settings={settings}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigateTo}
        userLabel={user?.phoneNumber || user?.email || null}
        onSignOut={handleSignOut}
        onSignIn={handleSignIn}
      />

      <WhatsappButton
        settings={settings}
        isAdmin={isAdmin}
        onOpenSettings={openWhatsappSettings}
      />

      {selectedProduct ? (
        <ProductDetailModal
          product={selectedProduct}
          customDataUrl={productImages[selectedProduct.id]}
          settings={settings}
          isAdmin={isAdmin}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
          onEditProduct={(p) => setEditorState({ open: true, product: p })}
        />
      ) : null}

      {editorState.open && isAdmin ? (
        <ProductEditorModal
          product={editorState.product}
          customDataUrl={editorState.product ? productImages[editorState.product.id] : undefined}
          collections={collections}
          onCreateCollection={handleCreateCollection}
          onClose={() => setEditorState({ open: false, product: null })}
          onSaved={(msg) => {
            showToast(msg);
            loadCatalog();
          }}
        />
      ) : null}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        productImages={productImages}
        settings={settings}
        payuStatus={payuStatus}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveFromCart}
        onClearCart={() => setCart([])}
        user={
          user
            ? {
                uid: user.uid,
                displayName: user.displayName,
                email: user.email,
                phoneNumber: user.phoneNumber,
                emailVerified: user.emailVerified,
              }
            : null
        }
        profile={profile}
        onSignIn={handleSignIn}
        onOrderCreated={(orderId) => {
          setFocusOrderId(orderId);
          setActiveView('orders');
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onPhoneVerified={(verifiedPhone) => {
          showToast(`Verified ${verifiedPhone}`);
        }}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-ink text-cta-fg text-sm font-bold shadow-lg whitespace-nowrap border-2 border-[#50B3FF]/40"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
