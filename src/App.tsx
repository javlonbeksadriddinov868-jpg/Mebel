import React, { useState, useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { I18nProvider, useTranslation } from './i18n';
import { AppRoute, Navbar } from './components/Navbar';
import { WelcomePage } from './pages/WelcomePage';
import { CustomerSearchPage } from './pages/CustomerSearchPage';
import { MakerStorefrontPage } from './pages/MakerStorefrontPage';
import { CustomBuilderPage } from './pages/CustomBuilderPage';
import { SavedDesignsPage } from './pages/SavedDesignsPage';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './pages/CartAndCheckoutPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { MakerAuthPage } from './pages/MakerAuthPage';
import { MakerDashboardPage } from './pages/MakerDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CustomerAuthPage } from './pages/CustomerAuthPage';
import {
  api,
  getSavedUiRole,
  setAdminToken,
  setCustomerKey,
  setCustomerToken,
  setMakerToken,
  setSavedUiRole,
} from './services/api';
import {
  CartItem,
  CustomDesign,
  CustomerProfile,
  FurnitureConfig,
  Maker,
  MakerProduct,
  MaterialOption,
  Order,
  PatternOption,
} from './types/woodcraft';

const CART_STORAGE_KEY = 'woodcraft_cart_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname.toLowerCase() === '/admin' ||
    window.location.hash.toLowerCase() === '#admin'
  );
}

function WoodcraftShell() {
  const { t } = useTranslation();

  const [sessionReady, setSessionReady] = useState(false);
  const [route, setRoute] = useState<AppRoute>(() => (isAdminUrl() ? 'admin' : 'welcome'));
  const [selectedMaker, setSelectedMaker] = useState<Maker | null>(null);
  const [builderMaterials, setBuilderMaterials] = useState<MaterialOption[]>([]);
  const [builderPatterns, setBuilderPatterns] = useState<PatternOption[]>([]);
  const [reopenConfig, setReopenConfig] = useState<FurnitureConfig | null>(null);
  const [reopenTitle, setReopenTitle] = useState<string>('');

  const [loggedInMaker, setLoggedInMaker] = useState<Maker | null>(null);
  const [loggedInCustomer, setLoggedInCustomer] = useState<CustomerProfile | null>(null);
  const [authFallbackMode, setAuthFallbackMode] = useState<'register' | 'login'>('register');
  const [makerAuthPrefill, setMakerAuthPrefill] = useState('');
  const [cookieBlockedHint, setCookieBlockedHint] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [pendingCartItem, setPendingCartItem] = useState<CartItem | null>(null);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getSession()
      .then((sess) => {
        if (!active) return;
        if (sess.role === 'maker' && sess.maker) {
          setLoggedInMaker(sess.maker);
          setSavedUiRole('maker');
          setCookieBlockedHint(false);
          if (!isAdminUrl()) {
            setRoute('maker_dashboard');
          }
        } else if (sess.role === 'customer' && sess.customer) {
          setLoggedInCustomer(sess.customer);
          setCustomerKey(sess.customer.customerKey);
          setSavedUiRole('customer');
          setCookieBlockedHint(false);
          if (sess.lastMaker) {
            setSelectedMaker(sess.lastMaker);
          }
          if (!isAdminUrl()) {
            setRoute(sess.lastMaker ? 'storefront' : 'customer_search');
          }
        } else if (!isAdminUrl()) {
          const savedRole = getSavedUiRole();
          if (savedRole === 'maker') {
            setAuthFallbackMode('login');
            setCookieBlockedHint(!sess.cookiesReceived);
            setRoute('maker_auth');
          } else if (savedRole === 'customer') {
            setRoute('customer_search');
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSessionReady(true);
      });

    const handleHashOrShortcut = () => {
      if (isAdminUrl()) {
        setRoute('admin');
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setRoute('admin');
      }
    };

    window.addEventListener('hashchange', handleHashOrShortcut);
    window.addEventListener('popstate', handleHashOrShortcut);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('hashchange', handleHashOrShortcut);
      window.removeEventListener('popstate', handleHashOrShortcut);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const navigate = (nextRoute: AppRoute) => {
    if (nextRoute === 'builder' && !selectedMaker) {
      setRoute('customer_search');
      return;
    }
    if (nextRoute === 'storefront' && !selectedMaker) {
      setRoute('customer_search');
      return;
    }
    if (nextRoute === 'maker_dashboard' && !loggedInMaker) {
      setRoute('maker_auth');
      return;
    }
    if (nextRoute !== 'builder') {
      setReopenConfig(null);
      setReopenTitle('');
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoutRole = async () => {
    try {
      await api.logout('all');
    } catch {
      // ignore
    }
    setMakerToken(null);
    setCustomerToken(null);
    setAdminToken(null);
    setSavedUiRole(null);
    setCookieBlockedHint(false);
    setAuthFallbackMode('register');
    setLoggedInMaker(null);
    setLoggedInCustomer(null);
    setSelectedMaker(null);
    setRoute('welcome');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addItemToCart = (item: CartItem) => {
    if (cart.length > 0 && cart[0].makerId !== item.makerId) {
      setPendingCartItem(item);
      return;
    }
    setCart((prev) => {
      if (item.type === 'ready_made' && item.productId) {
        const existingIdx = prev.findIndex(
          (p) => p.type === 'ready_made' && p.productId === item.productId
        );
        if (existingIdx >= 0) {
          return prev.map((p, idx) =>
            idx === existingIdx ? { ...p, quantity: p.quantity + item.quantity } : p
          );
        }
      }
      return [...prev, item];
    });
  };

  const handleAddReadyProductToCart = (product: MakerProduct, maker: Maker) => {
    addItemToCart({
      id: `cart_prod_${product.id}_${Date.now()}`,
      type: 'ready_made',
      makerId: maker.id,
      makerName: maker.workshopName,
      productId: product.id,
      title: product.name,
      imageUrl: product.images[0] || '',
      quantity: 1,
      unitPrice: product.price,
      priceConfigured: true,
      currency: product.currency,
      specsSummary: {
        dimensions: `${product.widthCm} × ${product.heightCm} × ${product.depthCm} cm`,
        material: product.material,
        color: product.color,
        pattern: '',
        accessories: '',
      },
    });
  };

  const handleUpdateCartQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) => (it.id === id ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0)
    );
  };

  const handleRemoveCartItem = (id: string) => {
    setCart((prev) => prev.filter((it) => it.id !== id));
  };

  const handleOpenStorefrontForMaker = (maker: Maker) => {
    setSelectedMaker(maker);
    setRoute('storefront');
    if (loggedInCustomer) {
      api.updateCustomerMe({ lastMakerId: maker.id }).catch(() => {});
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchBuilder = (
    maker: Maker,
    customMaterials: MaterialOption[],
    customPatterns: PatternOption[],
    initialCfg?: FurnitureConfig | null,
    initialDesignTitle?: string
  ) => {
    setSelectedMaker(maker);
    setBuilderMaterials(customMaterials);
    setBuilderPatterns(customPatterns);
    setReopenConfig(initialCfg ?? null);
    setReopenTitle(initialDesignTitle ?? '');
    setRoute('builder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReopenSavedDesign = async (design: CustomDesign) => {
    try {
      const cat = await api.getMakerCatalog(design.makerId);
      handleLaunchBuilder(
        cat.maker,
        cat.materials,
        cat.patterns,
        design.config,
        design.title
      );
    } catch {
      if (selectedMaker) {
        handleLaunchBuilder(selectedMaker, [], [], design.config, design.title);
      } else {
        setRoute('customer_search');
      }
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (!sessionReady) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center">
        <div className="text-center">
          <div className="font-editorial text-3xl font-semibold text-[#20201E]">WOODCRAFT</div>
          <div className="mt-2 text-xs text-[#6B675E]">{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#20201E] flex flex-col">
      <Navbar
        route={route}
        onNavigate={navigate}
        cartCount={cartCount}
        selectedMaker={selectedMaker}
        loggedInMaker={loggedInMaker}
        loggedInCustomer={loggedInCustomer}
        onLogoutRole={handleLogoutRole}
      />

      <main className="flex-1">
        {route === 'welcome' && (
          <WelcomePage
            onSelectMakerRole={() => {
              setAuthFallbackMode('register');
              setCookieBlockedHint(false);
              navigate(loggedInMaker ? 'maker_dashboard' : 'maker_auth');
            }}
            onSelectCustomerRole={() => {
              setSavedUiRole('customer');
              setCookieBlockedHint(false);
              navigate('customer_search');
            }}
            onNavigate={navigate}
          />
        )}

        {route === 'customer_auth' && (
          <CustomerAuthPage
            key={`cauth_${authFallbackMode}_${loggedInCustomer?.id || 'anon'}`}
            existingCustomer={loggedInCustomer}
            defaultMode={authFallbackMode}
            cookieBlockedHint={cookieBlockedHint}
            onBack={() => {
              if (!loggedInCustomer) setSavedUiRole(null);
              setCookieBlockedHint(false);
              navigate(loggedInCustomer ? 'customer_search' : 'welcome');
            }}
            onSuccess={(customer) => {
              setLoggedInCustomer(customer);
              setLoggedInMaker(null);
              setCustomerKey(customer.customerKey);
              setSavedUiRole('customer');
              setCookieBlockedHint(false);
              setRoute('customer_search');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {route === 'customer_search' && (
          <CustomerSearchPage
            onSelectMaker={handleOpenStorefrontForMaker}
            onOpenMakerAuth={(prefill) => {
              setMakerAuthPrefill(prefill || '');
              setAuthFallbackMode('register');
              setCookieBlockedHint(false);
              navigate(loggedInMaker ? 'maker_dashboard' : 'maker_auth');
            }}
          />
        )}

        {route === 'storefront' && selectedMaker && (
          <MakerStorefrontPage
            maker={selectedMaker}
            onBackToSearch={() => navigate('customer_search')}
            onLaunchBuilder={(m, mats, pats) => handleLaunchBuilder(m, mats, pats)}
            onAddProductToCart={handleAddReadyProductToCart}
          />
        )}

        {route === 'builder' && selectedMaker && (
          <CustomBuilderPage
            key={`${selectedMaker.id}_${reopenTitle || 'new'}`}
            maker={selectedMaker}
            makerMaterials={builderMaterials}
            makerPatterns={builderPatterns}
            initialConfig={reopenConfig}
            initialTitle={reopenTitle}
            onBackToStorefront={() => navigate('storefront')}
            onAddToCart={addItemToCart}
          />
        )}

        {route === 'saved_designs' && (
          <SavedDesignsPage
            onReopenDesign={handleReopenSavedDesign}
            onAddToCart={addItemToCart}
          />
        )}

        {route === 'cart' && (
          <CartPage
            items={cart}
            selectedMaker={selectedMaker}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onProceedCheckout={() => navigate('checkout')}
            onBrowseCatalog={() =>
              navigate(selectedMaker ? 'storefront' : 'customer_search')
            }
            onOpenBuilder={() => navigate('builder')}
          />
        )}

        {route === 'checkout' && (
          <CheckoutPage
            items={cart}
            customerProfile={loggedInCustomer}
            onOrderConfirmed={(order) => {
              setLastOrder(order);
              setCart([]);
              setRoute('confirmation');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackToCart={() => navigate('cart')}
          />
        )}

        {route === 'confirmation' && lastOrder && (
          <OrderConfirmationPage
            order={lastOrder}
            onTrackOrder={() => navigate('tracking')}
            onReturnStorefront={() =>
              navigate(selectedMaker ? 'storefront' : 'customer_search')
            }
          />
        )}

        {route === 'tracking' && (
          <OrderTrackingPage initialOrderNumber={lastOrder?.orderNumber} />
        )}

        {route === 'maker_auth' && (
          <MakerAuthPage
            key={`mauth_${authFallbackMode}_${makerAuthPrefill}`}
            defaultMode={authFallbackMode}
            cookieBlockedHint={cookieBlockedHint}
            initialWorkshopOrName={makerAuthPrefill}
            onBack={() => {
              if (!loggedInMaker) setSavedUiRole(null);
              setMakerAuthPrefill('');
              setCookieBlockedHint(false);
              navigate('welcome');
            }}
            onSuccess={(maker) => {
              setLoggedInMaker(maker);
              setLoggedInCustomer(null);
              setMakerAuthPrefill('');
              setSavedUiRole('maker');
              setCookieBlockedHint(false);
              setRoute('maker_dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {route === 'maker_dashboard' && loggedInMaker && (
          <MakerDashboardPage
            maker={loggedInMaker}
            onMakerUpdated={(updated) => setLoggedInMaker(updated)}
            onLogout={handleLogoutRole}
          />
        )}

        {route === 'admin' && (
          <AdminDashboardPage
            onExitAdmin={() => {
              if (window.location.hash === '#admin') {
                window.history.replaceState(null, '', window.location.pathname);
              }
              setRoute(
                loggedInMaker
                  ? 'maker_dashboard'
                  : loggedInCustomer || getSavedUiRole() === 'customer'
                    ? 'customer_search'
                    : 'welcome'
              );
            }}
          />
        )}
      </main>

      {/* Single-Maker Cart Conflict Modal */}
      {pendingCartItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2DDD3] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D8C3A5]/40 text-[#A67C52] flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-sans text-base font-semibold text-[#20201E]">
                  {t('cart.clearAndSwitch')}
                </h2>
                <p className="mt-1 text-xs text-[#5C5850] leading-relaxed">
                  {t('cart.differentMakerWarning')}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingCartItem(null)}
                className="px-4 py-2 text-xs font-medium bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCart([pendingCartItem]);
                  setPendingCartItem(null);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
              >
                {t('cart.clearAndSwitch')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <WoodcraftShell />
    </I18nProvider>
  );
}
