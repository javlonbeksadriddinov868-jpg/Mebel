import {
  AppNotification,
  CustomDesign,
  CustomerProfile,
  Maker,
  MakerProduct,
  MaterialOption,
  Order,
  OrderStatus,
  PatternOption,
  PlatformSettings,
  Review,
} from '../types/woodcraft';

// Tokens held strictly in memory (never localStorage); persistent sessions rely on HttpOnly cookies
let makerBearerToken: string | null = null;
let makerGateToken: string | null = null;
let customerBearerToken: string | null = null;
let adminBearerToken: string | null = null;

export function setMakerToken(token: string | null) {
  makerBearerToken = token;
}

export function getMakerToken(): string | null {
  return makerBearerToken;
}

export function setMakerGateToken(token: string | null) {
  makerGateToken = token;
}

export function getMakerGateToken(): string | null {
  return makerGateToken;
}

export function setCustomerToken(token: string | null) {
  customerBearerToken = token;
}

export function getCustomerToken(): string | null {
  return customerBearerToken;
}

export function setAdminToken(token: string | null) {
  adminBearerToken = token;
}

export function getAdminToken(): string | null {
  return adminBearerToken;
}

export function setCustomerKey(key: string) {
  try {
    if (key) localStorage.setItem('woodcraft_customer_key', key);
  } catch {
    // ignore storage errors
  }
}

export type SavedUiRole = 'maker' | 'customer';

export function getSavedUiRole(): SavedUiRole | null {
  try {
    const val = localStorage.getItem('woodcraft_ui_role');
    return val === 'maker' || val === 'customer' ? val : null;
  } catch {
    return null;
  }
}

export function setSavedUiRole(role: SavedUiRole | null) {
  try {
    if (role) {
      localStorage.setItem('woodcraft_ui_role', role);
    } else {
      localStorage.removeItem('woodcraft_ui_role');
    }
  } catch {
    // ignore storage errors
  }
}

export function getOrCreateCustomerKey(): string {
  const keyName = 'woodcraft_customer_key';
  try {
    let existing = localStorage.getItem(keyName);
    if (!existing) {
      existing = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(keyName, existing);
    }
    return existing;
  } catch {
    return `cust_session_${Math.random().toString(36).slice(2, 8)}`;
  }
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  authRole?: 'maker' | 'customer' | 'admin'
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (authRole === 'maker' && makerBearerToken) {
    headers.Authorization = `Bearer ${makerBearerToken}`;
  } else if (authRole === 'customer' && customerBearerToken) {
    headers.Authorization = `Bearer ${customerBearerToken}`;
  } else if (authRole === 'admin' && adminBearerToken) {
    headers.Authorization = `Bearer ${adminBearerToken}`;
  }

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () =>
    apiFetch<{ status: string; firebaseConnected: boolean; storageMode: string }>('/api/health'),

  getMakerGateStatus: () =>
    apiFetch<{ configured: boolean; usesEnv: boolean; unlocked: boolean }>(
      '/api/auth/maker/gate-status'
    ),

  claimMakerGate: (passcode: string) =>
    apiFetch<{ gateToken: string }>('/api/auth/maker/claim-gate', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  verifyMakerGate: (passcode: string) =>
    apiFetch<{ gateToken: string }>('/api/auth/maker/verify-gate', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  registerMaker: (payload: {
    fullName: string;
    phone: string;
    email: string;
    workshopName: string;
    country: string;
    city: string;
    address: string;
    avatarDataUrl?: string;
    password: string;
  }) =>
    apiFetch<{ token: string; maker: Maker }>('/api/auth/maker/register', {
      method: 'POST',
      headers: makerGateToken ? { 'X-Maker-Gate': makerGateToken } : undefined,
      body: JSON.stringify(payload),
    }),

  loginMaker: (identifier: string, password: string) =>
    apiFetch<{ token: string; maker: Maker }>('/api/auth/maker/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  getSession: () =>
    apiFetch<{
      role: 'maker' | 'customer' | null;
      maker: Maker | null;
      customer: CustomerProfile | null;
      lastMaker: Maker | null;
      adminAuthed: boolean;
      cookiesReceived?: boolean;
    }>('/api/auth/session'),

  logout: (scope: 'all' | 'maker' | 'customer' | 'admin' = 'all') =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ scope }),
    }),

  registerCustomer: (payload: {
    fullName: string;
    phone: string;
    country: string;
    city: string;
    address: string;
    customerKey?: string;
  }) =>
    apiFetch<{ token: string; customer: CustomerProfile }>('/api/auth/customer/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginCustomerByPhone: (phone: string) =>
    apiFetch<{ token: string; customer: CustomerProfile }>('/api/auth/customer/login', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }),

  updateCustomerMe: (payload: Partial<CustomerProfile>) =>
    apiFetch<{ customer: CustomerProfile }>(
      '/api/customer/me',
      { method: 'PATCH', body: JSON.stringify(payload) },
      'customer'
    ),

  getMakerMe: () => apiFetch<{ maker: Maker }>('/api/auth/me', {}, 'maker'),

  updateMakerMe: (payload: Partial<Maker> & { avatarDataUrl?: string }) =>
    apiFetch<{ maker: Maker }>(
      '/api/makers/me',
      { method: 'PATCH', body: JSON.stringify(payload) },
      'maker'
    ),

  searchMakers: (query: string) =>
    apiFetch<{
      makers: Maker[];
      sampleNames: string[];
      directory?: {
        id: string;
        workshopName: string;
        fullName: string;
        city: string;
        country: string;
      }[];
    }>(`/api/makers/search?q=${encodeURIComponent(query)}`),

  getMakerCatalog: (makerId: string) =>
    apiFetch<{
      maker: Maker;
      products: MakerProduct[];
      materials: MaterialOption[];
      patterns: PatternOption[];
      reviews: Review[];
    }>(`/api/makers/${encodeURIComponent(makerId)}/catalog`),

  getMakerProducts: () => apiFetch<{ products: MakerProduct[] }>('/api/maker/products', {}, 'maker'),

  createProduct: (payload: Record<string, unknown>) =>
    apiFetch<{ product: MakerProduct }>(
      '/api/products',
      { method: 'POST', body: JSON.stringify(payload) },
      'maker'
    ),

  updateProduct: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ product: MakerProduct }>(
      `/api/products/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'maker'
    ),

  deleteProduct: (id: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'maker'
    ),

  addMaterial: (payload: Record<string, unknown>) =>
    apiFetch<{ material: MaterialOption }>(
      '/api/materials',
      { method: 'POST', body: JSON.stringify(payload) },
      'maker'
    ),

  deleteMaterial: (id: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/materials/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'maker'
    ),

  addPattern: (payload: Record<string, unknown>) =>
    apiFetch<{ pattern: PatternOption }>(
      '/api/patterns',
      { method: 'POST', body: JSON.stringify(payload) },
      'maker'
    ),

  deletePattern: (id: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/patterns/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'maker'
    ),

  listDesigns: (customerKey: string) =>
    apiFetch<{ designs: CustomDesign[] }>(
      `/api/designs?customerKey=${encodeURIComponent(customerKey)}`
    ),

  saveDesign: (payload: Record<string, unknown>) =>
    apiFetch<{ design: CustomDesign }>('/api/designs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteDesign: (id: string, customerKey: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/designs/${encodeURIComponent(id)}?customerKey=${encodeURIComponent(customerKey)}`,
      { method: 'DELETE' }
    ),

  placeOrder: (payload: Record<string, unknown>) =>
    apiFetch<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  trackOrders: (params: { q?: string; customerKey?: string }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.customerKey) qs.set('customerKey', params.customerKey);
    return apiFetch<{ orders: Order[] }>(`/api/orders/track?${qs.toString()}`);
  },

  getMakerOrders: () => apiFetch<{ orders: Order[] }>('/api/maker/orders', {}, 'maker'),

  updateMakerOrder: (
    id: string,
    payload: { status?: OrderStatus; confirmedPrice?: number; quotationNote?: string }
  ) =>
    apiFetch<{ order: Order }>(
      `/api/maker/orders/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'maker'
    ),

  getMakerNotifications: () =>
    apiFetch<{ notifications: AppNotification[] }>('/api/maker/notifications', {}, 'maker'),

  markNotificationsRead: () =>
    apiFetch<{ ok: boolean }>('/api/maker/notifications/read', { method: 'POST' }, 'maker'),

  postReview: (payload: {
    makerId: string;
    customerName: string;
    rating: number;
    comment: string;
  }) =>
    apiFetch<{ review: Review; rating: number; reviewCount: number }>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminStatus: () => apiFetch<{ claimed: boolean; usesEnv: boolean }>('/api/auth/admin/status'),

  adminClaim: (passcode: string) =>
    apiFetch<{ token: string }>('/api/auth/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogin: (passcode: string) =>
    apiFetch<{ token: string }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminOverview: () =>
    apiFetch<{
      makers: Maker[];
      products: MakerProduct[];
      orders: Order[];
      customDesigns: CustomDesign[];
      customers: {
        name: string;
        phone: string;
        city: string;
        country: string;
        address?: string;
        ordersCount: number;
        lastOrderAt: string;
      }[];
      categories: { id: string; enabled: boolean }[];
      activityLogs?: {
        id: string;
        type: string;
        actor: string;
        detail: string;
        createdAt: string;
      }[];
      activeSessionsCount?: number;
      reviewsCount?: number;
      makerGateConfigured?: boolean;
      makerGateUsesEnv?: boolean;
      settings: PlatformSettings;
    }>('/api/admin/overview', {}, 'admin'),

  adminUpdateMaker: (id: string, payload: { approved?: boolean; suspended?: boolean }) =>
    apiFetch<{ maker: Maker }>(
      `/api/admin/makers/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'admin'
    ),

  adminModerateProduct: (id: string, moderated: 'approved' | 'flagged') =>
    apiFetch<{ product: MakerProduct }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ moderated }) },
      'admin'
    ),

  adminUpdateCategories: (categories: { id: string; enabled: boolean }[]) =>
    apiFetch<{ categories: { id: string; enabled: boolean }[] }>(
      '/api/admin/categories',
      { method: 'PATCH', body: JSON.stringify({ categories }) },
      'admin'
    ),

  adminUpdateSettings: (settings: Partial<PlatformSettings> & { newMakerAccessCode?: string }) =>
    apiFetch<{ settings: PlatformSettings; makerGateConfigured?: boolean }>(
      '/api/admin/settings',
      { method: 'PATCH', body: JSON.stringify(settings) },
      'admin'
    ),
};
