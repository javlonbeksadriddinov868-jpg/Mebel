import React, { useEffect, useState, Suspense, lazy } from 'react';
import {
  LayoutDashboard,
  Armchair,
  PlusCircle,
  Box,
  Package,
  Users,
  Layers,
  Palette,
  UserCircle,
  Settings,
  Bell,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
  LogOut,
  X,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import { api, setMakerToken } from '../services/api';
import {
  AppNotification,
  CurrencyCode,
  FurnitureConfig,
  Language,
  Maker,
  MakerProduct,
  MaterialOption,
  Order,
  OrderStatus,
  PatternCategory,
  PatternOption,
  ReadyMadeCategoryId,
} from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatMoney } from '../utils/pricing';
import {
  GLOBAL_MATERIALS,
  GLOBAL_PATTERNS,
  READY_MADE_CATEGORIES,
} from '../data/catalogPresets';
import { PatternThumbnail } from '../components/PatternThumbnail';
import { TechnicalView2D } from '../components/configurator/TechnicalView2D';

const LazyFurnitureScene = lazy(() =>
  import('../three/FurnitureScene').then((m) => ({ default: m.FurnitureScene }))
);

type DashboardSection =
  | 'overview'
  | 'my_furniture'
  | 'add_furniture'
  | 'custom_orders'
  | 'ready_orders'
  | 'customers'
  | 'materials'
  | 'patterns'
  | 'profile'
  | 'settings';

interface MakerDashboardPageProps {
  maker: Maker;
  onMakerUpdated: (maker: Maker) => void;
  onLogout: () => void;
}

export function MakerDashboardPage({
  maker,
  onMakerUpdated,
  onLogout,
}: MakerDashboardPageProps) {
  const { t, lang } = useTranslation();
  const [section, setSection] = useState<DashboardSection>('overview');
  const [products, setProducts] = useState<MakerProduct[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [patterns, setPatterns] = useState<PatternOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Order detail & 3D inspection modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [inspect3DConfig, setInspect3DConfig] = useState<{
    config: FurnitureConfig;
    title: string;
  } | null>(null);
  const [inspectView, setInspectView] = useState<'3d' | '2d'>('3d');
  const [quotePriceInput, setQuotePriceInput] = useState('');
  const [quoteNoteInput, setQuoteNoteInput] = useState('');

  // Product Form (Add or Edit)
  const [editingProduct, setEditingProduct] = useState<MakerProduct | null>(null);
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState<ReadyMadeCategoryId>('wardrobes');
  const [pImages, setPImages] = useState<string[]>([]);
  const [pDesc, setPDesc] = useState('');
  const [pDescLang, setPDescLang] = useState<Language>(lang);
  const [pPrice, setPPrice] = useState('1200');
  const [pCurrency, setPCurrency] = useState<CurrencyCode>(maker.pricingRules.currency || 'USD');
  const [pW, setPW] = useState('200');
  const [pH, setPH] = useState('220');
  const [pD, setPD] = useState('60');
  const [pMat, setPMat] = useState('MDF / Walnut');
  const [pColor, setPColor] = useState('Walnut / Beige');
  const [pStock, setPStock] = useState('2');
  const [pDays, setPDays] = useState('14');
  const [pDelivery, setPDelivery] = useState('Workshop Delivery, Assembly');
  const [pError, setPError] = useState('');
  const [pPreviewOpen, setPPreviewOpen] = useState(false);

  // Materials / Patterns creation
  const [newMatName, setNewMatName] = useState('');
  const [newMatThick, setNewMatThick] = useState('18');
  const [newMatRate, setNewMatRate] = useState('55');
  const [newMatColor, setNewMatColor] = useState('#A67C52');

  const [newPatName, setNewPatName] = useState('');
  const [newPatCat, setNewPatCat] = useState<PatternCategory>('uzbek');
  const [newPatAddon, setNewPatAddon] = useState('24');

  // Profile & Settings
  const [profForm, setProfForm] = useState(maker);
  const [pricingForm, setPricingForm] = useState(maker.pricingRules);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    setProfForm(maker);
    setPricingForm(maker.pricingRules);
  }, [maker]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [prodRes, ordRes, notifRes, catRes] = await Promise.all([
        api.getMakerProducts(),
        api.getMakerOrders(),
        api.getMakerNotifications(),
        api.getMakerCatalog(maker.id),
      ]);
      setProducts(prodRes.products);
      setOrders(ordRes.orders);
      setNotifications(notifRes.notifications);
      setMaterials(catRes.materials);
      setPatterns(catRes.patterns);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [maker.id]);

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;
  const pendingOrdersCount = orders.filter((o) =>
    ['under_review', 'price_confirmed', 'accepted', 'in_production', 'ready'].includes(o.status)
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'delivered');
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.confirmedPrice ?? o.estimatedTotal ?? 0), 0);

  const customOrders = orders.filter((o) => o.items.some((i) => i.type === 'custom'));
  const readyOrders = orders.filter((o) => o.items.some((i) => i.type === 'ready_made'));

  const resetProductForm = () => {
    setEditingProduct(null);
    setPName('');
    setPCat('wardrobes');
    setPImages([]);
    setPDesc('');
    setPDescLang(lang);
    setPPrice('1200');
    setPCurrency(maker.pricingRules.currency || 'USD');
    setPW('200');
    setPH('220');
    setPD('60');
    setPMat('MDF / Walnut');
    setPColor('Walnut / Beige');
    setPStock('2');
    setPDays('14');
    setPDelivery('Workshop Delivery, Assembly');
    setPError('');
  };

  const startEditProduct = (prod: MakerProduct) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPCat(prod.category);
    setPImages(prod.images);
    setPDesc(prod.description);
    setPDescLang(prod.descriptionLang);
    setPPrice(String(prod.price));
    setPCurrency(prod.currency);
    setPW(String(prod.widthCm));
    setPH(String(prod.heightCm));
    setPD(String(prod.depthCm));
    setPMat(prod.material);
    setPColor(prod.color);
    setPStock(String(prod.stock));
    setPDays(String(prod.productionDays));
    setPDelivery(prod.deliveryOptions.join(', '));
    setPError('');
    setSection('add_furniture');
  };

  const handleProductPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (file.size > 4.5 * 1024 * 1024) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPImages((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pImages.length === 0) {
      setPError(t('dashboard.products.photoRequired'));
      return;
    }
    setPError('');
    const payload = {
      name: pName,
      category: pCat,
      images: pImages,
      description: pDesc,
      descriptionLang: pDescLang,
      price: Number(pPrice) || 0,
      currency: pCurrency,
      widthCm: Number(pW) || 100,
      heightCm: Number(pH) || 100,
      depthCm: Number(pD) || 50,
      material: pMat,
      color: pColor,
      stock: Number(pStock) || 0,
      productionDays: Number(pDays) || 7,
      deliveryOptions: pDelivery
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (editingProduct) {
        const res = await api.updateProduct(editingProduct.id, payload);
        setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
      } else {
        const res = await api.createProduct(payload);
        setProducts((prev) => [res.product, ...prev]);
      }
      resetProductForm();
      setSection('my_furniture');
    } catch (err) {
      setPError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const handleTogglePublish = async (prod: MakerProduct) => {
    try {
      const res = await api.updateProduct(prod.id, { published: !prod.published });
      setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
    } catch {
      // ignore
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await api.deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch {
      // ignore
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    updates: { status?: OrderStatus; confirmedPrice?: number; quotationNote?: string }
  ) => {
    try {
      const res = await api.updateMakerOrder(orderId, updates);
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      if (selectedOrder?.id === res.order.id) setSelectedOrder(res.order);
    } catch {
      // ignore
    }
  };

  const handleAddCustomMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatName.trim()) return;
    try {
      const res = await api.addMaterial({
        name: newMatName.trim(),
        thicknessMm: Number(newMatThick) || 18,
        pricePerSqmUsd: Number(newMatRate) || 50,
        defaultColor: newMatColor,
      });
      setMaterials((prev) => [...prev, res.material]);
      setNewMatName('');
    } catch {
      // ignore
    }
  };

  const handleAddCustomPattern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatName.trim()) return;
    try {
      const res = await api.addPattern({
        name: newPatName.trim(),
        category: newPatCat,
        priceAddonUsd: Number(newPatAddon) || 20,
      });
      setPatterns((prev) => [...prev, res.pattern]);
      setNewPatName('');
    } catch {
      // ignore
    }
  };

  const handleSaveProfileOrSettings = async () => {
    setProfileError('');
    const trimmedEmail = (profForm.email || '').trim().toLowerCase();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileError(t('makerAuth.invalidEmail'));
      return;
    }
    try {
      const res = await api.updateMakerMe({
        ...profForm,
        email: trimmedEmail,
        pricingRules: pricingForm,
      });
      onMakerUpdated(res.maker);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2000);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const sidebarItems: { id: DashboardSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: t('dashboard.sidebar.overview'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'my_furniture', label: t('dashboard.sidebar.myFurniture'), icon: <Armchair className="w-4 h-4" /> },
    { id: 'add_furniture', label: t('dashboard.sidebar.addFurniture'), icon: <PlusCircle className="w-4 h-4" /> },
    {
      id: 'custom_orders',
      label: t('dashboard.sidebar.customOrders'),
      icon: <Box className="w-4 h-4" />,
      badge: customOrders.filter((o) => o.status === 'new').length || undefined,
    },
    {
      id: 'ready_orders',
      label: t('dashboard.sidebar.readyOrders'),
      icon: <Package className="w-4 h-4" />,
      badge: readyOrders.filter((o) => o.status === 'new').length || undefined,
    },
    { id: 'customers', label: t('dashboard.sidebar.customers'), icon: <Users className="w-4 h-4" /> },
    { id: 'materials', label: t('dashboard.sidebar.materials'), icon: <Layers className="w-4 h-4" /> },
    { id: 'patterns', label: t('dashboard.sidebar.patterns'), icon: <Palette className="w-4 h-4" /> },
    { id: 'profile', label: t('dashboard.sidebar.profile'), icon: <UserCircle className="w-4 h-4" /> },
    { id: 'settings', label: t('dashboard.sidebar.settings'), icon: <Settings className="w-4 h-4" /> },
  ];

  // Aggregate unique customers from orders
  const customerDirectory = Array.from(
    orders.reduce((map, o) => {
      const existing = map.get(o.customerPhone);
      if (!existing) {
        map.set(o.customerPhone, {
          name: o.customerFullName,
          phone: o.customerPhone,
          city: `${o.customerCity}, ${o.customerCountry}`,
          address: o.customerAddress,
          orderCount: 1,
          lastOrder: o.createdAt,
        });
      } else {
        existing.orderCount += 1;
      }
      return map;
    }, new Map<string, any>()).values()
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E2DDD3] rounded-2xl p-4">
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-[#EEEEEA]">
            <ImageWithFallback
              src={maker.avatarUrl}
              alt={maker.workshopName}
              className="w-12 h-12 rounded-xl object-cover border border-[#E2DDD3] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#20201E] truncate">
                {maker.workshopName}
              </div>
              <div className="text-xs text-[#6B675E] truncate">{maker.fullName}</div>
            </div>
          </div>

          <nav className="space-y-1">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'add_furniture' && section !== 'add_furniture') {
                    resetProductForm();
                  }
                  setSection(item.id);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-xl transition-colors cursor-pointer ${
                  section === item.id
                    ? 'bg-[#20201E] text-white'
                    : 'text-[#5C5850] hover:bg-[#F8F7F3] hover:text-[#20201E]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#B58A5A] text-white">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => {
              setMakerToken(null);
              onLogout();
            }}
            className="mt-4 w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#6B675E] hover:text-red-600 border-t border-[#EEEEEA] pt-4 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('nav.signOut')}</span>
          </button>
        </aside>

        {/* Main Content Panel */}
        <main className="lg:col-span-9 space-y-6">
          {/* Unread Notification Strip */}
          {unreadNotifs > 0 && (
            <div className="bg-white border border-[#A67C52] rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-[#A67C52] shrink-0" />
                <div className="text-xs text-[#20201E]">
                  <strong>{notifications[0]?.title}</strong> — {notifications[0]?.message}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  api.markNotificationsRead();
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                }}
                className="text-xs font-semibold text-[#A67C52] cursor-pointer whitespace-nowrap"
              >
                Mark read
              </button>
            </div>
          )}

          {loading ? (
            <div className="h-64 bg-[#EEEEEA] rounded-2xl animate-pulse" />
          ) : (
            <>
              {/* OVERVIEW */}
              {section === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    <StatCard label={t('dashboard.stats.totalProducts')} value={String(products.length)} />
                    <StatCard label={t('dashboard.stats.newOrders')} value={String(newOrdersCount)} />
                    <StatCard label={t('dashboard.stats.pendingOrders')} value={String(pendingOrdersCount)} />
                    <StatCard label={t('dashboard.stats.completedOrders')} value={String(completedOrders.length)} />
                    <StatCard
                      label={t('dashboard.stats.totalRevenue')}
                      value={formatMoney(totalRevenue, maker.pricingRules.currency || 'USD')}
                    />
                  </div>

                  <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
                    <h2 className="text-base font-semibold text-[#20201E] mb-4">
                      {t('dashboard.stats.recentOrders')}
                    </h2>
                    {orders.length === 0 ? (
                      <p className="text-sm text-[#6B675E]">No orders yet.</p>
                    ) : (
                      <div className="divide-y divide-[#EEEEEA]">
                        {orders.slice(0, 6).map((o) => (
                          <div
                            key={o.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#20201E]">
                                {o.orderNumber}
                              </span>{' '}
                              <span className="text-[#5C5850]">· {o.customerFullName}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono tabular-nums font-semibold">
                                {formatMoney(o.confirmedPrice ?? o.estimatedTotal, o.currency)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrder(o);
                                  setQuotePriceInput(String(o.confirmedPrice ?? o.estimatedTotal ?? ''));
                                  setQuoteNoteInput(o.quotationNote || '');
                                }}
                                className="px-3 py-1 bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 rounded-lg font-medium cursor-pointer"
                              >
                                {t('storefront.viewDetails')}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MY FURNITURE */}
              {section === 'my_furniture' && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-5">
                    <h1 className="font-editorial text-2xl font-semibold text-[#20201E]">
                      {t('dashboard.sidebar.myFurniture')}
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        resetProductForm();
                        setSection('add_furniture');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>{t('dashboard.sidebar.addFurniture')}</span>
                    </button>
                  </div>

                  {products.length === 0 ? (
                    <p className="text-sm text-[#6B675E] py-8 text-center">
                      No products published yet. Upload your own furniture photos to publish.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {products.map((prod) => (
                        <div
                          key={prod.id}
                          className="border border-[#E2DDD3] rounded-xl overflow-hidden flex flex-col justify-between"
                        >
                          <div>
                            <div className="aspect-[4/3] bg-[#EEEEEA]">
                              <ImageWithFallback
                                src={prod.images[0]}
                                alt={prod.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="p-4">
                              <div className="text-[11px] text-[#6B675E]">
                                {t(`categories.${prod.category}`)} ·{' '}
                                {prod.published
                                  ? t('dashboard.products.publishedStatus')
                                  : t('dashboard.products.draftStatus')}
                              </div>
                              <h3 className="text-sm font-semibold text-[#20201E] mt-0.5 truncate">
                                {prod.name}
                              </h3>
                              <div className="text-sm font-mono font-bold text-[#20201E] mt-1">
                                {formatMoney(prod.price, prod.currency)} · Stock: {prod.stock}
                              </div>
                            </div>
                          </div>
                          <div className="px-4 pb-4 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditProduct(prod)}
                              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-xs font-medium bg-[#EEEEEA] rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              {t('common.edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(prod)}
                              className="p-1.5 bg-[#EEEEEA] rounded-lg cursor-pointer"
                              title={
                                prod.published
                                  ? t('dashboard.products.unpublish')
                                  : t('dashboard.products.publish')
                              }
                            >
                              {prod.published ? (
                                <Eye className="w-3.5 h-3.5 text-[#20201E]" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5 text-[#6B675E]" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod.id)}
                              className="p-1.5 bg-[#EEEEEA] hover:bg-red-50 text-red-600 rounded-lg cursor-pointer"
                              title={t('dashboard.products.delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ADD / EDIT FURNITURE */}
              {section === 'add_furniture' && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-5">
                    <h1 className="font-editorial text-2xl font-semibold text-[#20201E]">
                      {editingProduct
                        ? t('dashboard.products.editTitle')
                        : t('dashboard.products.publishTitle')}
                    </h1>
                    <button
                      type="button"
                      onClick={() => setPPreviewOpen(true)}
                      className="px-4 py-2 text-xs font-semibold bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
                    >
                      {t('dashboard.products.preview')}
                    </button>
                  </div>

                  {pError && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{pError}</span>
                    </div>
                  )}

                  <form onSubmit={handleSaveProduct} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.name')} *
                        </label>
                        <input
                          type="text"
                          value={pName}
                          onChange={(e) => setPName(e.target.value)}
                          required
                          className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.category')}
                        </label>
                        <select
                          value={pCat}
                          onChange={(e) => setPCat(e.target.value as ReadyMadeCategoryId)}
                          className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        >
                          {READY_MADE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {t(`categories.${c}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#20201E] mb-1.5">
                        {t('dashboard.products.mainPhoto')} *
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        {pImages.map((img, i) => (
                          <div key={i} className="relative w-24 h-20 rounded-xl overflow-hidden border border-[#E2DDD3]">
                            <ImageWithFallback src={img} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setPImages((prev) => prev.filter((_, idx) => idx !== i))}
                              className="absolute top-1 right-1 p-0.5 bg-black/60 text-white rounded-full cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        <label className="inline-flex items-center gap-2 px-4 py-3 text-xs font-semibold bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 text-[#20201E] rounded-xl cursor-pointer">
                          <Upload className="w-4 h-4 text-[#A67C52]" />
                          <span>{t('makerAuth.uploadPhoto')}</span>
                          <input
                            type="file"
                            multiple
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleProductPhotoUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.description')}
                        </label>
                        <textarea
                          rows={3}
                          value={pDesc}
                          onChange={(e) => setPDesc(e.target.value)}
                          className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.descriptionLang')}
                        </label>
                        <select
                          value={pDescLang}
                          onChange={(e) => setPDescLang(e.target.value as Language)}
                          className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        >
                          <option value="uz">O'zbekcha (uz)</option>
                          <option value="en">English (en)</option>
                          <option value="ru">Русский (ru)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.price')} *
                        </label>
                        <input
                          type="number"
                          value={pPrice}
                          onChange={(e) => setPPrice(e.target.value)}
                          required
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.currency')}
                        </label>
                        <select
                          value={pCurrency}
                          onChange={(e) => setPCurrency(e.target.value as CurrencyCode)}
                          className="w-full px-3 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        >
                          <option value="USD">USD ($)</option>
                          <option value="UZS">UZS</option>
                          <option value="RUB">RUB (₽)</option>
                          <option value="EUR">EUR (€)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.stock')}
                        </label>
                        <input
                          type="number"
                          value={pStock}
                          onChange={(e) => setPStock(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.productionTime')}
                        </label>
                        <input
                          type="number"
                          value={pDays}
                          onChange={(e) => setPDays(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.widthCm')}
                        </label>
                        <input
                          type="number"
                          value={pW}
                          onChange={(e) => setPW(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.heightCm')}
                        </label>
                        <input
                          type="number"
                          value={pH}
                          onChange={(e) => setPH(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.depthCm')}
                        </label>
                        <input
                          type="number"
                          value={pD}
                          onChange={(e) => setPD(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.material')}
                        </label>
                        <input
                          type="text"
                          value={pMat}
                          onChange={(e) => setPMat(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.color')}
                        </label>
                        <input
                          type="text"
                          value={pColor}
                          onChange={(e) => setPColor(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#20201E] mb-1">
                          {t('dashboard.products.deliveryOptions')}
                        </label>
                        <input
                          type="text"
                          value={pDelivery}
                          onChange={(e) => setPDelivery(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="px-6 py-3 text-sm font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                    >
                      {editingProduct
                        ? t('dashboard.products.saveChangesBtn')
                        : t('dashboard.products.publishBtn')}
                    </button>
                  </form>
                </div>
              )}

              {/* CUSTOM ORDERS & READY ORDERS */}
              {(section === 'custom_orders' || section === 'ready_orders') && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
                  <h1 className="font-editorial text-2xl font-semibold text-[#20201E] mb-5">
                    {section === 'custom_orders'
                      ? t('dashboard.sidebar.customOrders')
                      : t('dashboard.sidebar.readyOrders')}
                  </h1>

                  <div className="space-y-4">
                    {(section === 'custom_orders' ? customOrders : readyOrders).length === 0 ? (
                      <p className="text-sm text-[#6B675E] py-6">No orders in this category yet.</p>
                    ) : (
                      (section === 'custom_orders' ? customOrders : readyOrders).map((order) => (
                        <div
                          key={order.id}
                          className="border border-[#E2DDD3] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-4">
                            <ImageWithFallback
                              src={order.items[0]?.imageUrl}
                              alt={order.orderNumber}
                              className="w-16 h-16 rounded-lg object-contain bg-[#F2EFE9] shrink-0"
                            />
                            <div className="text-xs">
                              <div className="font-mono font-bold text-sm text-[#20201E]">
                                {order.orderNumber}
                              </div>
                              <div className="text-[#5C5850]">
                                {order.customerFullName} · {order.customerPhone} · {order.customerCity}
                              </div>
                              <div className="text-[#6B675E] mt-0.5">
                                {order.items.map((i) => `${i.title} (×${i.quantity})`).join(', ')}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="px-2.5 py-1 text-xs font-semibold bg-[#EEEEEA] rounded-lg">
                              {t(`tracking.statuses.${order.status}`)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedOrder(order);
                                setQuotePriceInput(
                                  String(order.confirmedPrice ?? order.estimatedTotal ?? '')
                                );
                                setQuoteNoteInput(order.quotationNote || '');
                              }}
                              className="px-4 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                            >
                              {t('dashboard.orders.orderDetail')}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* CUSTOMERS */}
              {section === 'customers' && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
                  <h1 className="font-editorial text-2xl font-semibold text-[#20201E] mb-4">
                    {t('dashboard.sidebar.customers')}
                  </h1>
                  {customerDirectory.length === 0 ? (
                    <p className="text-sm text-[#6B675E]">No customer records yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#EEEEEA] text-[#6B675E]">
                          <tr>
                            <th className="py-2.5 pr-4">{t('checkout.fullName')}</th>
                            <th className="py-2.5 pr-4">{t('checkout.phone')}</th>
                            <th className="py-2.5 pr-4">{t('checkout.city')}</th>
                            <th className="py-2.5 pr-4">{t('checkout.address')}</th>
                            <th className="py-2.5">Orders</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEEEEA]">
                          {customerDirectory.map((c: any) => (
                            <tr key={c.phone}>
                              <td className="py-3 pr-4 font-semibold text-[#20201E]">{c.name}</td>
                              <td className="py-3 pr-4 font-mono tabular-nums">{c.phone}</td>
                              <td className="py-3 pr-4">{c.city}</td>
                              <td className="py-3 pr-4">{c.address}</td>
                              <td className="py-3 font-mono tabular-nums">{c.orderCount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* MATERIALS LIBRARY */}
              {section === 'materials' && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-6">
                  <h1 className="font-editorial text-2xl font-semibold text-[#20201E]">
                    {t('dashboard.sidebar.materials')}
                  </h1>

                  <form onSubmit={handleAddCustomMaterial} className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 bg-[#F8F7F3] rounded-xl border border-[#E2DDD3]">
                    <input
                      type="text"
                      value={newMatName}
                      onChange={(e) => setNewMatName(e.target.value)}
                      placeholder={t('dashboard.library.materialName')}
                      required
                      className="px-3 py-2 text-xs bg-white border border-[#E2DDD3] rounded-lg"
                    />
                    <input
                      type="number"
                      value={newMatThick}
                      onChange={(e) => setNewMatThick(e.target.value)}
                      placeholder={t('dashboard.library.thickness')}
                      className="px-3 py-2 text-xs font-mono bg-white border border-[#E2DDD3] rounded-lg"
                    />
                    <input
                      type="number"
                      value={newMatRate}
                      onChange={(e) => setNewMatRate(e.target.value)}
                      placeholder={t('dashboard.library.ratePerSqm')}
                      className="px-3 py-2 text-xs font-mono bg-white border border-[#E2DDD3] rounded-lg"
                    />
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={newMatColor}
                        onChange={(e) => setNewMatColor(e.target.value)}
                        className="w-10 h-9 rounded-lg border border-[#E2DDD3]"
                      />
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-lg cursor-pointer"
                      >
                        {t('dashboard.library.addMaterial')}
                      </button>
                    </div>
                  </form>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[...materials, ...GLOBAL_MATERIALS].map((mat) => (
                      <div
                        key={mat.id}
                        className="p-3.5 border border-[#E2DDD3] rounded-xl flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="w-8 h-8 rounded-lg border border-black/10"
                            style={{ backgroundColor: mat.defaultColor }}
                          />
                          <div className="text-xs">
                            <div className="font-semibold text-[#20201E]">{mat.name[lang]}</div>
                            <div className="text-[#6B675E] font-mono">
                              {mat.thicknessMm}mm · ${mat.pricePerSqmUsd}/m²
                            </div>
                          </div>
                        </div>
                        {mat.makerId === maker.id && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteMaterial(mat.id);
                              setMaterials((prev) => prev.filter((m) => m.id !== mat.id));
                            }}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PATTERNS LIBRARY */}
              {section === 'patterns' && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-6">
                  <h1 className="font-editorial text-2xl font-semibold text-[#20201E]">
                    {t('dashboard.sidebar.patterns')}
                  </h1>

                  <form onSubmit={handleAddCustomPattern} className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 bg-[#F8F7F3] rounded-xl border border-[#E2DDD3]">
                    <input
                      type="text"
                      value={newPatName}
                      onChange={(e) => setNewPatName(e.target.value)}
                      placeholder={t('dashboard.library.patternName')}
                      required
                      className="px-3 py-2 text-xs bg-white border border-[#E2DDD3] rounded-lg"
                    />
                    <select
                      value={newPatCat}
                      onChange={(e) => setNewPatCat(e.target.value as PatternCategory)}
                      className="px-3 py-2 text-xs bg-white border border-[#E2DDD3] rounded-lg"
                    >
                      {(['uzbek', 'geometric', 'floral', 'minimalist', 'luxury', 'abstract'] as PatternCategory[]).map(
                        (c) => (
                          <option key={c} value={c}>
                            {t(`builder.patternCategories.${c}`)}
                          </option>
                        )
                      )}
                    </select>
                    <input
                      type="number"
                      value={newPatAddon}
                      onChange={(e) => setNewPatAddon(e.target.value)}
                      placeholder={t('dashboard.library.patternAddon')}
                      className="px-3 py-2 text-xs font-mono bg-white border border-[#E2DDD3] rounded-lg"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-lg cursor-pointer"
                    >
                      {t('dashboard.library.addPattern')}
                    </button>
                  </form>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[...patterns, ...GLOBAL_PATTERNS].map((pat) => (
                      <div key={pat.id} className="p-3 border border-[#E2DDD3] rounded-xl">
                        <div className="h-20 mb-2">
                          <PatternThumbnail pattern={pat} />
                        </div>
                        <div className="flex items-start justify-between gap-1">
                          <div>
                            <div className="text-xs font-semibold text-[#20201E]">
                              {pat.name[lang]}
                            </div>
                            <div className="text-[11px] font-mono text-[#6B675E]">
                              +${pat.priceAddonUsd}
                            </div>
                          </div>
                          {pat.makerId === maker.id && (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.deletePattern(pat.id);
                                setPatterns((prev) => prev.filter((p) => p.id !== pat.id));
                              }}
                              className="p-1 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PROFILE */}
              {section === 'profile' && (
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
                  <h1 className="font-editorial text-2xl font-semibold text-[#20201E]">
                    {t('dashboard.sidebar.profile')}
                  </h1>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('makerAuth.fullName')}</label>
                      <input
                        type="text"
                        value={profForm.fullName}
                        onChange={(e) => setProfForm({ ...profForm, fullName: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('makerAuth.workshopName')}</label>
                      <input
                        type="text"
                        value={profForm.workshopName}
                        onChange={(e) => setProfForm({ ...profForm, workshopName: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('makerAuth.phone')}</label>
                      <input
                        type="text"
                        value={profForm.phone}
                        onChange={(e) => setProfForm({ ...profForm, phone: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('makerAuth.emailRequired')}</label>
                      <input
                        type="email"
                        inputMode="email"
                        value={profForm.email || ''}
                        onChange={(e) => setProfForm({ ...profForm, email: e.target.value })}
                        placeholder="example@gmail.com"
                        className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('makerAuth.city')}</label>
                      <input
                        type="text"
                        value={profForm.city}
                        onChange={(e) => setProfForm({ ...profForm, city: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('makerAuth.address')}</label>
                      <input
                        type="text"
                        value={profForm.address}
                        onChange={(e) => setProfForm({ ...profForm, address: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Workshop Bio</label>
                    <textarea
                      rows={3}
                      value={profForm.bio || ''}
                      onChange={(e) => setProfForm({ ...profForm, bio: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profForm.showPhonePublicly}
                      onChange={(e) =>
                        setProfForm({ ...profForm, showPhonePublicly: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#A67C52]"
                    />
                    <span>{t('dashboard.settings.showPhone')}</span>
                  </label>
                  {profileError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{profileError}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveProfileOrSettings}
                    className="px-6 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                  >
                    {t('dashboard.settings.saveSettings')}
                  </button>
                  {settingsSaved && (
                    <span className="ml-3 text-xs text-[#A67C52] font-medium">
                      {t('dashboard.settings.savedMsg')}
                    </span>
                  )}
                </div>
              )}

              {/* SETTINGS & PRICING RULES */}
              {section === 'settings' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
                    <h1 className="font-editorial text-2xl font-semibold text-[#20201E]">
                      {t('dashboard.settings.pricingRulesTitle')}
                    </h1>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pricingForm.configured}
                        onChange={(e) =>
                          setPricingForm({ ...pricingForm, configured: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#A67C52]"
                      />
                      <span>{t('dashboard.settings.enablePricing')}</span>
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('dashboard.products.currency')}
                        </label>
                        <select
                          value={pricingForm.currency}
                          onChange={(e) =>
                            setPricingForm({
                              ...pricingForm,
                              currency: e.target.value as CurrencyCode,
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        >
                          <option value="USD">USD</option>
                          <option value="UZS">UZS</option>
                          <option value="RUB">RUB</option>
                          <option value="EUR">EUR</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('dashboard.settings.laborPerSqm')}
                        </label>
                        <input
                          type="number"
                          value={pricingForm.baseLaborPerSqm}
                          onChange={(e) =>
                            setPricingForm({
                              ...pricingForm,
                              baseLaborPerSqm: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('dashboard.settings.hingePrice')}
                        </label>
                        <input
                          type="number"
                          value={pricingForm.hingePrice}
                          onChange={(e) =>
                            setPricingForm({
                              ...pricingForm,
                              hingePrice: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('dashboard.settings.drawerSlidePrice')}
                        </label>
                        <input
                          type="number"
                          value={pricingForm.drawerSlidePrice}
                          onChange={(e) =>
                            setPricingForm({
                              ...pricingForm,
                              drawerSlidePrice: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('dashboard.settings.handlePrice')}
                        </label>
                        <input
                          type="number"
                          value={pricingForm.handlePrice}
                          onChange={(e) =>
                            setPricingForm({
                              ...pricingForm,
                              handlePrice: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('dashboard.settings.deliveryFee')}
                        </label>
                        <input
                          type="number"
                          value={pricingForm.deliveryBaseFee}
                          onChange={(e) =>
                            setPricingForm({
                              ...pricingForm,
                              deliveryBaseFee: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveProfileOrSettings}
                      className="px-6 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                    >
                      {t('dashboard.settings.saveSettings')}
                    </button>
                    {settingsSaved && (
                      <span className="ml-3 text-xs text-[#A67C52] font-medium">
                        {t('dashboard.settings.savedMsg')}
                      </span>
                    )}
                  </div>

                  <div className="bg-[#EEEEEA] border border-[#E2DDD3] rounded-2xl p-5 text-xs text-[#5C5850]">
                    <div className="font-semibold text-[#20201E] mb-1">
                      {t('dashboard.settings.firebaseNoticeTitle')}
                    </div>
                    <p>{t('dashboard.settings.firebaseNotConnected')}</p>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ORDER DETAIL MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-[#E2DDD3] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#EEEEEA] pb-3">
              <div>
                <div className="text-xs text-[#6B675E]">{t('dashboard.orders.orderDetail')}</div>
                <h2 className="font-mono text-xl font-bold text-[#20201E]">
                  {selectedOrder.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-lg hover:bg-[#EEEEEA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F8F7F3] p-4 rounded-xl border border-[#EEEEEA] text-xs">
              <div>
                <div className="font-semibold text-[#20201E] mb-1">
                  {t('dashboard.orders.customerInfo')}
                </div>
                <div>{selectedOrder.customerFullName}</div>
                <div className="font-mono">{selectedOrder.customerPhone}</div>
                <div>
                  {selectedOrder.customerAddress}, {selectedOrder.customerCity},{' '}
                  {selectedOrder.customerCountry}
                </div>
              </div>
              <div>
                <div className="font-semibold text-[#20201E] mb-1">
                  {t('checkout.instructions')}
                </div>
                <div className="text-[#5C5850]">
                  {selectedOrder.instructions || '—'}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {selectedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="border border-[#E2DDD3] rounded-xl p-4 flex flex-col sm:flex-row gap-4 justify-between"
                >
                  <div className="flex gap-4">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-24 h-24 rounded-lg object-contain bg-[#F2EFE9] shrink-0"
                    />
                    <div className="text-xs space-y-1">
                      <div className="font-semibold text-sm text-[#20201E]">
                        {item.title} × {item.quantity}
                      </div>
                      <div className="font-mono text-[#5C5850]">{item.specsSummary.dimensions}</div>
                      <div className="text-[#5C5850]">{item.specsSummary.material}</div>
                      <div className="text-[#5C5850]">{item.specsSummary.pattern}</div>
                      <div className="text-[#5C5850]">{item.specsSummary.accessories}</div>
                    </div>
                  </div>
                  {item.config && (
                    <button
                      type="button"
                      onClick={() =>
                        setInspect3DConfig({ config: item.config!, title: item.title })
                      }
                      className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer shrink-0"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>{t('dashboard.orders.inspect3D')}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Maker Quotation & Status Workflow */}
            <div className="border-t border-[#EEEEEA] pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t('dashboard.orders.finalPriceInput')} ({selectedOrder.currency})
                  </label>
                  <input
                    type="number"
                    value={quotePriceInput}
                    onChange={(e) => setQuotePriceInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t('dashboard.orders.quoteNoteInput')}
                  </label>
                  <input
                    type="text"
                    value={quoteNoteInput}
                    onChange={(e) => setQuoteNoteInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleOrderUpdate(selectedOrder.id, {
                      status: 'price_confirmed',
                      confirmedPrice: Number(quotePriceInput) || 0,
                      quotationNote: quoteNoteInput,
                    })
                  }
                  className="px-4 py-2 text-xs font-semibold bg-[#B58A5A] text-white rounded-xl cursor-pointer"
                >
                  {t('dashboard.orders.sendQuotation')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOrderUpdate(selectedOrder.id, { status: 'accepted' })}
                  className="px-4 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                >
                  {t('dashboard.orders.acceptOrder')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOrderUpdate(selectedOrder.id, { status: 'in_production' })}
                  className="px-4 py-2 text-xs font-semibold bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
                >
                  {t('tracking.statuses.in_production')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOrderUpdate(selectedOrder.id, { status: 'ready' })}
                  className="px-4 py-2 text-xs font-semibold bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
                >
                  {t('dashboard.orders.markReady')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOrderUpdate(selectedOrder.id, { status: 'delivered' })}
                  className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {t('dashboard.orders.markDelivered')}
                </button>
                <button
                  type="button"
                  onClick={() => handleOrderUpdate(selectedOrder.id, { status: 'cancelled' })}
                  className="px-4 py-2 text-xs font-semibold bg-red-50 text-red-700 rounded-xl cursor-pointer"
                >
                  {t('dashboard.orders.rejectOrder')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3D CUSTOMER DESIGN INSPECTOR MODAL */}
      {inspect3DConfig && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-5xl w-full h-[85vh] flex flex-col overflow-hidden border border-[#E2DDD3]">
            <div className="px-5 py-3 border-b border-[#EEEEEA] flex items-center justify-between">
              <div className="font-semibold text-sm text-[#20201E]">{inspect3DConfig.title}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInspectView('3d')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                    inspectView === '3d' ? 'bg-[#20201E] text-white' : 'bg-[#EEEEEA]'
                  }`}
                >
                  {t('builder.view3D')}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectView('2d')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                    inspectView === '2d' ? 'bg-[#20201E] text-white' : 'bg-[#EEEEEA]'
                  }`}
                >
                  {t('builder.view2D')}
                </button>
                <button
                  type="button"
                  onClick={() => setInspect3DConfig(null)}
                  className="p-1.5 rounded-lg hover:bg-[#EEEEEA] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              {inspectView === '3d' ? (
                <Suspense fallback={<div className="p-8 text-center">{t('common.loading')}</div>}>
                  <LazyFurnitureScene
                    config={inspect3DConfig.config}
                    materials={[...materials, ...GLOBAL_MATERIALS]}
                    patterns={[...patterns, ...GLOBAL_PATTERNS]}
                  />
                </Suspense>
              ) : (
                <TechnicalView2D
                  config={inspect3DConfig.config}
                  designTitle={inspect3DConfig.title}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT PREVIEW MODAL */}
      {pPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden border border-[#E2DDD3]">
            <div className="aspect-[4/3] bg-[#EEEEEA]">
              <ImageWithFallback src={pImages[0]} alt={pName} className="w-full h-full object-cover" />
            </div>
            <div className="p-5">
              <div className="text-xs text-[#6B675E]">
                {t(`categories.${pCat}`)} · {pW}×{pH}×{pD} cm
              </div>
              <h3 className="text-lg font-semibold text-[#20201E] mt-1">{pName || 'Untitled'}</h3>
              <p className="text-xs text-[#5C5850] mt-2">{pDesc}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="font-mono font-bold text-[#20201E]">
                  {formatMoney(Number(pPrice) || 0, pCurrency)}
                </span>
                <button
                  type="button"
                  onClick={() => setPPreviewOpen(false)}
                  className="px-4 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
      <div className="text-xs text-[#6B675E] truncate">{label}</div>
      <div className="text-xl font-bold font-mono tabular-nums text-[#20201E] mt-1 truncate">
        {value}
      </div>
    </div>
  );
}
