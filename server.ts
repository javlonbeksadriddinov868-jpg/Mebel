import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'woodcraft-store.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Ephemeral fallback signing key when SESSION_SECRET is unset
const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface SessionRecord {
  sub: string;
  role: 'maker' | 'customer' | 'admin' | 'maker_gate';
  exp: number;
  createdAt: string;
}

interface ActivityLogEntry {
  id: string;
  type:
    | 'maker_registered'
    | 'maker_login'
    | 'product_created'
    | 'design_saved'
    | 'order_placed'
    | 'order_updated'
    | 'review_posted'
    | 'storefront_viewed';
  actor: string;
  detail: string;
  createdAt: string;
}

interface StoreSchema {
  makers: any[];
  makerCredentials: Record<string, { salt: string; hash: string }>;
  customers: any[];
  products: any[];
  materials: any[];
  patterns: any[];
  customDesigns: any[];
  orders: any[];
  notifications: any[];
  reviews: any[];
  categories: { id: string; enabled: boolean }[];
  adminCredential: { salt: string; hash: string } | null;
  makerGateCredential?: { salt: string; hash: string } | null;
  activityLogs?: ActivityLogEntry[];
  sessions: Record<string, SessionRecord>;
  settings: {
    platformName: string;
    defaultCurrency: 'USD' | 'UZS' | 'RUB' | 'EUR';
    requireMakerApproval: boolean;
    allowCustomMaterialRequests: boolean;
  };
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, cred: { salt: string; hash: string }): boolean {
  const derived = crypto.scryptSync(password, cred.salt, 64);
  const target = Buffer.from(cred.hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
  ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

function normalizeSearchText(input: unknown): string {
  if (typeof input !== 'string') return '';
  let s = input.trim().toLowerCase();
  s = s.replace(/['ʻʼ’`ʹ]/g, '');
  let out = '';
  for (const ch of s) {
    out += CYR_TO_LAT[ch] ?? ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function digitsOnly(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.replace(/\D+/g, '');
}

function phonesMatch(a: unknown, b: unknown): boolean {
  const da = digitsOnly(a);
  const db = digitsOnly(b);
  if (!da || !db) return false;
  if (da === db) return true;
  // Match local 9-digit numbers across +998 / 998 / 90... formats
  return da.length >= 9 && db.length >= 9 && da.slice(-9) === db.slice(-9);
}

function isValidEmail(input: unknown): boolean {
  if (typeof input !== 'string') return false;
  const trimmed = input.trim();
  return trimmed.length >= 5 && trimmed.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

type SessionRole = 'maker' | 'customer' | 'admin' | 'maker_gate';

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signToken(payload: { sub: string; role: SessionRole; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyStatelessToken(token: string): { sub: string; role: SessionRole; exp: number } | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const COOKIE_MAKER = 'wc_maker_session';
const COOKIE_MAKER_GATE = 'wc_maker_gate';
const COOKIE_CUSTOMER = 'wc_customer_session';
const COOKIE_ADMIN = 'wc_admin_session';

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function setSessionCookie(res: Response, name: string, token: string, maxAgeDays = 30) {
  const maxAge = maxAgeDays * 86400;
  res.append(
    'Set-Cookie',
    `${name}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response, name: string) {
  res.append(
    'Set-Cookie',
    `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function verifyCookieCsrf(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function sanitizeImageInput(input: unknown): string | null {
  if (typeof input !== 'string' || !input.trim()) return null;
  const val = input.trim();
  // Allow existing server asset paths or uploaded paths
  if (val.startsWith('/src/assets/images/') || val.startsWith('/api/uploads/')) {
    return val;
  }
  // Validate base64 image data URL and save to /data/uploads for clean storage
  const match = val.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) return null; // 5MB max
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `img_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/api/uploads/${filename}`;
}

const DEFAULT_READY_MADE_CATEGORIES: { id: string; enabled: boolean }[] = [
  { id: 'wardrobes', enabled: true },
  { id: 'kitchen_furniture', enabled: true },
  { id: 'bedroom_furniture', enabled: true },
  { id: 'beds', enabled: true },
  { id: 'tables', enabled: true },
  { id: 'chairs', enabled: true },
  { id: 'sofas', enabled: true },
  { id: 'tv_stands', enabled: true },
  { id: 'office_furniture', enabled: true },
  { id: 'shelves', enabled: true },
  { id: 'custom_furniture', enabled: true },
  { id: 'nightstands', enabled: true },
  { id: 'dressers', enabled: true },
  { id: 'desks', enabled: true },
  { id: 'coffee_tables', enabled: true },
  { id: 'vanities', enabled: true },
  { id: 'shoe_cabinets', enabled: true },
  { id: 'hallway_racks', enabled: true },
  { id: 'vitrines', enabled: true },
  { id: 'sideboards', enabled: true },
  { id: 'kitchen_islands', enabled: true },
  { id: 'bar_counters', enabled: true },
  { id: 'benches', enabled: true },
  { id: 'kids_furniture', enabled: true },
  { id: 'armchairs', enabled: true },
  { id: 'wine_racks', enabled: true },
  { id: 'other', enabled: true },
];

function createInitialSeed(): StoreSchema {
  const now = new Date().toISOString();
  const demoMaker1Id = 'maker_karimov_demo';
  const demoMaker2Id = 'maker_samarkand_demo';
  const demoMaker3Id = 'maker_nordic_demo';

  const demoCred = hashPassword('woodcraft-demo-2026');

  return {
    makers: [
      {
        id: demoMaker1Id,
        fullName: 'Dilshod Karimov',
        workshopName: 'Usta Karimov Atelier',
        phone: '+998 90 123 45 67',
        showPhonePublicly: true,
        email: 'karimov@woodcraft-demo.uz',
        country: 'Uzbekistan',
        city: 'Tashkent',
        address: 'Chilonzor 9, Workshop 14, Tashkent',
        avatarUrl: '/src/assets/images/maker_atelier_avatar_1795686317444.jpg',
        bio: 'Bespoke architectural wardrobes, walnut cabinetry, and hand-carved Uzbek Girih joinery since 2012.',
        approved: true,
        suspended: false,
        isDemo: true,
        allowCustomMaterials: true,
        pricingRules: {
          configured: true,
          currency: 'USD',
          baseLaborPerSqm: 38,
          materialRatesPerSqm: {
            mat_mdf_matte: 42,
            mat_ldsp_beech: 30,
            mat_natural_walnut: 95,
            mat_natural_oak: 88,
            mat_plywood_birch: 48,
            mat_laminated_pro: 38,
          },
          patternAddonPerSqm: 18,
          hingePrice: 9,
          drawerSlidePrice: 18,
          handlePrice: 8,
          ledLightPrice: 28,
          deliveryBaseFee: 45,
        },
        rating: 4.9,
        reviewCount: 18,
        createdAt: now,
      },
      {
        id: demoMaker2Id,
        fullName: 'Rustam Alimov',
        workshopName: 'Samarkand Woodworks',
        phone: '+998 91 555 24 10',
        showPhonePublicly: true,
        email: 'samarkand@woodcraft-demo.uz',
        country: 'Uzbekistan',
        city: 'Samarkand',
        address: 'Registon Industrial Lane 7, Samarkand',
        avatarUrl: '/src/assets/images/maker_atelier_avatar_1795686317444.jpg',
        bio: 'Heritage Samarkand woodworking studio crafting kitchens, carved sideboards, and solid oak dining tables.',
        approved: true,
        suspended: false,
        isDemo: true,
        allowCustomMaterials: true,
        pricingRules: {
          configured: true,
          currency: 'UZS',
          baseLaborPerSqm: 440000,
          materialRatesPerSqm: {
            mat_mdf_matte: 520000,
            mat_ldsp_beech: 370000,
            mat_natural_walnut: 1180000,
            mat_natural_oak: 1090000,
            mat_plywood_birch: 590000,
            mat_laminated_pro: 480000,
          },
          patternAddonPerSqm: 220000,
          hingePrice: 110000,
          drawerSlidePrice: 210000,
          handlePrice: 95000,
          ledLightPrice: 340000,
          deliveryBaseFee: 500000,
        },
        rating: 4.8,
        reviewCount: 12,
        createdAt: now,
      },
      {
        id: demoMaker3Id,
        fullName: 'Elena Voronova',
        workshopName: 'Nordic Oak Studio',
        phone: '+7 701 340 88 12',
        showPhonePublicly: false,
        email: 'nordic@woodcraft-demo.ru',
        country: 'Kazakhstan',
        city: 'Almaty',
        address: 'Dostyk Ave 112, Atelier B',
        avatarUrl: '/src/assets/images/maker_atelier_avatar_1795686317444.jpg',
        bio: 'Minimalist Scandinavian cabinetry and quote-based architectural millwork.',
        approved: true,
        suspended: false,
        isDemo: true,
        allowCustomMaterials: false,
        pricingRules: {
          configured: false,
          currency: 'USD',
          baseLaborPerSqm: 0,
          materialRatesPerSqm: {},
          patternAddonPerSqm: 0,
          hingePrice: 0,
          drawerSlidePrice: 0,
          handlePrice: 0,
          ledLightPrice: 0,
          deliveryBaseFee: 0,
        },
        rating: 4.7,
        reviewCount: 7,
        createdAt: now,
      },
    ],
    makerCredentials: {
      [demoMaker1Id]: demoCred,
      [demoMaker2Id]: demoCred,
      [demoMaker3Id]: demoCred,
    },
    customers: [],
    products: [
      {
        id: 'prod_demo_1',
        makerId: demoMaker1Id,
        makerName: 'Usta Karimov Atelier',
        name: 'Tashkent Fluted Walnut & Sand Wardrobe',
        category: 'wardrobes',
        images: ['/src/assets/images/cat_wardrobe_studio_1795686316519.jpg'],
        description:
          'Tall 5-door architectural wardrobe crafted from quarter-sawn walnut veneer and matte sand MDF with brushed brass pulls.',
        descriptionLang: 'en',
        price: 1850,
        currency: 'USD',
        widthCm: 240,
        heightCm: 230,
        depthCm: 62,
        material: 'Natural Walnut & Matte MDF',
        color: 'Walnut / Sand Beige',
        stock: 3,
        productionDays: 14,
        deliveryOptions: ['Tashkent White-Glove Installation', 'Workshop Pickup'],
        published: true,
        moderated: 'approved',
        isDemo: true,
        createdAt: now,
      },
      {
        id: 'prod_demo_2',
        makerId: demoMaker1Id,
        makerName: 'Usta Karimov Atelier',
        name: 'Alabaster & Oak Minimalist Kitchen Set',
        category: 'kitchen_furniture',
        images: ['/src/assets/images/cat_kitchen_studio_1795686316269.jpg'],
        description:
          'Modular upper and lower kitchen cabinetry with soft-close Blum hardware, solid oak accents, and matte alabaster doors.',
        descriptionLang: 'en',
        price: 3400,
        currency: 'USD',
        widthCm: 320,
        heightCm: 225,
        depthCm: 60,
        material: 'Natural Oak & Laminated MDF',
        color: 'Warm Alabaster / Natural Oak',
        stock: 2,
        productionDays: 21,
        deliveryOptions: ['Full Kitchen Installation'],
        published: true,
        moderated: 'approved',
        isDemo: true,
        createdAt: now,
      },
      {
        id: 'prod_demo_3',
        makerId: demoMaker2Id,
        makerName: 'Samarkand Woodworks',
        name: 'Girih Carved Oak TV Sideboard',
        category: 'tv_stands',
        images: ['/src/assets/images/cat_sideboard_studio_1795686318152.jpg'],
        description:
          "Samarqand geometrik naqshlari bilan o'yilgan tabiiy eman yog'ochidan tayyorlangan zamonaviy TV tumba.",
        descriptionLang: 'uz',
        price: 11200000,
        currency: 'UZS',
        widthCm: 210,
        heightCm: 60,
        depthCm: 45,
        material: 'Tabiiy eman (Oak)',
        color: 'Natural Oak',
        stock: 4,
        productionDays: 10,
        deliveryOptions: ['Samarkand & Tashkent Delivery'],
        published: true,
        moderated: 'approved',
        isDemo: true,
        createdAt: now,
      },
      {
        id: 'prod_demo_4',
        makerId: demoMaker3Id,
        makerName: 'Nordic Oak Studio',
        name: 'Showroom Built-in Wardrobe Composition',
        category: 'wardrobes',
        images: ['/src/assets/images/hero_workshop_craft_1795686316158.jpg'],
        description:
          'Встроенный шкаф с открытой центральной нишей, выдвижными ящиками и мягкой подсветкой полок.',
        descriptionLang: 'ru',
        price: 2150,
        currency: 'USD',
        widthCm: 260,
        heightCm: 240,
        depthCm: 60,
        material: 'Орех и матовый МДФ',
        color: 'Орех / Бежевый',
        stock: 1,
        productionDays: 18,
        deliveryOptions: ['Delivery & Assembly'],
        published: true,
        moderated: 'approved',
        isDemo: true,
        createdAt: now,
      },
    ],
    materials: [],
    patterns: [],
    customDesigns: [],
    orders: [],
    notifications: [],
    reviews: [
      {
        id: 'rev_demo_1',
        makerId: demoMaker1Id,
        customerName: 'Azizbek T.',
        rating: 5,
        comment: 'Ordered a 240cm wardrobe from the 3D configurator — arrived matching our exact measurements.',
        createdAt: now,
      },
      {
        id: 'rev_demo_2',
        makerId: demoMaker2Id,
        customerName: 'Madina K.',
        rating: 5,
        comment: 'Samarqand naqshli tumba sifati juda yuqori!',
        createdAt: now,
      },
    ],
    categories: DEFAULT_READY_MADE_CATEGORIES.map((c) => ({ ...c })),
    adminCredential: null,
    makerGateCredential: null,
    activityLogs: [],
    sessions: {},
    settings: {
      platformName: 'WOODCRAFT',
      defaultCurrency: 'USD',
      requireMakerApproval: false,
      allowCustomMaterialRequests: true,
    },
  };
}

function loadStore(): StoreSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialSeed();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoreSchema;
    let mutated = false;
    if (!Array.isArray(parsed.customers)) {
      parsed.customers = [];
      mutated = true;
    }
    if (!parsed.sessions || typeof parsed.sessions !== 'object') {
      parsed.sessions = {};
      mutated = true;
    }
    if (!Array.isArray(parsed.activityLogs)) {
      parsed.activityLogs = [];
      mutated = true;
    }
    if (parsed.makerGateCredential === undefined) {
      parsed.makerGateCredential = null;
      mutated = true;
    }
    const existingIds = new Set((parsed.categories || []).map((c) => c.id));
    const missing = DEFAULT_READY_MADE_CATEGORIES.filter((c) => !existingIds.has(c.id));
    if (missing.length > 0) {
      parsed.categories = [...(parsed.categories || []), ...missing.map((c) => ({ ...c }))];
      mutated = true;
    }
    if (mutated) {
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
    }
    return parsed;
  } catch {
    const initial = createInitialSeed();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
}

let store: StoreSchema = loadStore();

function saveStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2));
  fs.renameSync(tmpFile, DB_FILE);
}

function recordActivity(
  type: ActivityLogEntry['type'],
  actor: string,
  detail: string
) {
  if (!Array.isArray(store.activityLogs)) {
    store.activityLogs = [];
  }
  store.activityLogs.unshift({
    id: `act_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    type,
    actor: String(actor || 'User').slice(0, 120),
    detail: String(detail || '').slice(0, 260),
    createdAt: new Date().toISOString(),
  });
  if (store.activityLogs.length > 250) {
    store.activityLogs.length = 250;
  }
}

function issueSessionToken(sub: string, role: SessionRole, ttlMs: number): string {
  const now = Date.now();
  // Prune expired sessions opportunistically
  for (const [k, rec] of Object.entries(store.sessions)) {
    if (!rec || typeof rec.exp !== 'number' || rec.exp < now) {
      delete store.sessions[k];
    }
  }
  const rawToken = crypto.randomBytes(32).toString('base64url');
  store.sessions[hashSessionToken(rawToken)] = {
    sub,
    role,
    exp: now + ttlMs,
    createdAt: new Date(now).toISOString(),
  };
  saveStore();
  return rawToken;
}

function verifyToken(token: string): { sub: string; role: SessionRole; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const hashed = hashSessionToken(token);
  const rec = store.sessions[hashed];
  if (rec && typeof rec.exp === 'number' && rec.exp > Date.now()) {
    return { sub: rec.sub, role: rec.role, exp: rec.exp };
  }
  return verifyStatelessToken(token);
}

function revokeTokenIfPresent(token?: string | null) {
  if (!token) return;
  delete store.sessions[hashSessionToken(token)];
}

function publicMakerView(m: any) {
  return {
    ...m,
    phone: m.showPhonePublicly ? m.phone : '',
  };
}

interface AuthedRequest extends Request {
  auth?: { sub: string; role: SessionRole };
}

function extractRoleAuth(req: Request, role: SessionRole, cookieName: string) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const parsed = verifyToken(header.slice(7));
    if (parsed && parsed.role === role) {
      return { parsed, usedCookie: false };
    }
  }
  if (role === 'maker_gate') {
    const gateHeader = req.headers['x-maker-gate'];
    if (typeof gateHeader === 'string' && gateHeader.trim()) {
      const parsed = verifyToken(gateHeader.trim());
      if (parsed && parsed.role === 'maker_gate') {
        return { parsed, usedCookie: false };
      }
    }
  }
  const cookies = parseCookies(req);
  if (cookies[cookieName]) {
    const parsed = verifyToken(cookies[cookieName]);
    if (parsed && parsed.role === role) {
      return { parsed, usedCookie: true };
    }
  }
  return { parsed: null, usedCookie: false };
}

function isMakerGateConfigured(): boolean {
  const envGate = process.env.MAKER_ACCESS_CODE?.trim();
  return Boolean(envGate || store.makerGateCredential || store.adminCredential);
}

function verifyMakerGateCode(passcode: string): boolean {
  const envGate = process.env.MAKER_ACCESS_CODE?.trim();
  if (envGate) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envGate);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const targetCred = store.makerGateCredential || store.adminCredential;
  return Boolean(targetCred && verifyPassword(passcode, targetCred));
}

function requireMakerAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const { parsed, usedCookie } = extractRoleAuth(req, 'maker', COOKIE_MAKER);
  if (!parsed) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  if (usedCookie && !verifyCookieCsrf(req)) {
    res.status(403).json({ error: 'CSRF validation failed' });
    return;
  }
  req.auth = { sub: parsed.sub, role: parsed.role };
  next();
}

function requireCustomerAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const { parsed, usedCookie } = extractRoleAuth(req, 'customer', COOKIE_CUSTOMER);
  if (!parsed) {
    res.status(401).json({ error: 'Customer session required' });
    return;
  }
  if (usedCookie && !verifyCookieCsrf(req)) {
    res.status(403).json({ error: 'CSRF validation failed' });
    return;
  }
  req.auth = { sub: parsed.sub, role: parsed.role };
  next();
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const { parsed, usedCookie } = extractRoleAuth(req, 'admin', COOKIE_ADMIN);
  if (!parsed) {
    res.status(401).json({ error: 'Admin authorization required' });
    return;
  }
  if (usedCookie && !verifyCookieCsrf(req)) {
    res.status(403).json({ error: 'CSRF validation failed' });
    return;
  }
  req.auth = { sub: parsed.sub, role: parsed.role };
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  // Serve validated uploaded images safely
  app.use('/api/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      firebaseConnected: false,
      storageMode: 'express_json_store',
    });
  });

  // Maker Access Gate (protects Maker registration with owner passcode)
  app.get('/api/auth/maker/gate-status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const envGate = Boolean(process.env.MAKER_ACCESS_CODE?.trim());
    const gateCheck = extractRoleAuth(req, 'maker_gate', COOKIE_MAKER_GATE);
    res.json({
      configured: isMakerGateConfigured(),
      usesEnv: envGate,
      unlocked: Boolean(gateCheck.parsed),
    });
  });

  app.post('/api/auth/maker/claim-gate', (req, res) => {
    if (isMakerGateConfigured()) {
      res.status(409).json({ error: 'Maker access code is already configured.' });
      return;
    }
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || passcode.trim().length < 4) {
      res.status(400).json({ error: 'Access code must be at least 4 characters.' });
      return;
    }
    store.makerGateCredential = hashPassword(passcode.trim());
    const gateToken = issueSessionToken('maker_gate', 'maker_gate', 2 * 3600_000);
    setSessionCookie(res, COOKIE_MAKER_GATE, gateToken, 1);
    res.status(201).json({ gateToken });
  });

  app.post('/api/auth/maker/verify-gate', (req, res) => {
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || !passcode.trim()) {
      res.status(400).json({ error: 'Access code required.' });
      return;
    }
    if (!isMakerGateConfigured()) {
      res.status(409).json({ error: 'Maker access code is not configured yet.' });
      return;
    }
    if (!verifyMakerGateCode(passcode.trim())) {
      res.status(401).json({ error: 'Invalid maker access code.' });
      return;
    }
    const gateToken = issueSessionToken('maker_gate', 'maker_gate', 2 * 3600_000);
    setSessionCookie(res, COOKIE_MAKER_GATE, gateToken, 1);
    res.json({ gateToken });
  });

  // Maker Registration (creates new maker OR signs into matching phone/email if password verifies)
  app.post('/api/auth/maker/register', (req, res) => {
    if (isMakerGateConfigured()) {
      const gateCheck = extractRoleAuth(req, 'maker_gate', COOKIE_MAKER_GATE);
      if (!gateCheck.parsed) {
        res.status(403).json({ error: 'Maker access code verification required.' });
        return;
      }
      if (gateCheck.usedCookie && !verifyCookieCsrf(req)) {
        res.status(403).json({ error: 'CSRF validation failed' });
        return;
      }
    }

    const {
      fullName,
      phone,
      email,
      workshopName,
      country,
      city,
      address,
      avatarDataUrl,
      password,
    } = req.body || {};

    if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof phone !== 'string' ||
      !phone.trim() ||
      !isValidEmail(email) ||
      typeof workshopName !== 'string' ||
      !workshopName.trim() ||
      typeof password !== 'string' ||
      password.length < 4
    ) {
      res.status(400).json({ error: 'All required maker registration fields including a valid Gmail address must be provided.' });
      return;
    }

    const normEmail = String(email).trim().toLowerCase().slice(0, 120);
    const safeCountry = typeof country === 'string' && country.trim() ? country.trim().slice(0, 80) : 'Uzbekistan';
    const safeCity = typeof city === 'string' ? city.trim().slice(0, 80) : '';
    const safeAddress = typeof address === 'string' ? address.trim().slice(0, 200) : '';

    const duplicate = store.makers.find(
      (m) =>
        phonesMatch(m.phone, phone) ||
        (m.email && m.email.trim().toLowerCase() === normEmail)
    );
    if (duplicate) {
      const cred = store.makerCredentials[duplicate.id];
      if (cred && verifyPassword(password, cred) && !duplicate.suspended) {
        duplicate.fullName = fullName.trim().slice(0, 120);
        duplicate.workshopName = workshopName.trim().slice(0, 120);
        duplicate.country = safeCountry;
        if (safeCity) duplicate.city = safeCity;
        if (safeAddress) duplicate.address = safeAddress;
        duplicate.email = normEmail;
        const savedAvatar = sanitizeImageInput(avatarDataUrl);
        if (savedAvatar) duplicate.avatarUrl = savedAvatar;
        saveStore();

        const token = issueSessionToken(duplicate.id, 'maker', 30 * 86400_000);
        setSessionCookie(res, COOKIE_MAKER, token, 30);
        clearSessionCookie(res, COOKIE_CUSTOMER);
        res.status(200).json({ token, maker: duplicate });
        return;
      }
      res.status(409).json({ error: 'A workshop with this phone or email already exists.' });
      return;
    }

    const savedAvatar = sanitizeImageInput(avatarDataUrl) || '';
    const id = `maker_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const newMaker = {
      id,
      fullName: fullName.trim().slice(0, 120),
      workshopName: workshopName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 40),
      showPhonePublicly: true,
      email: normEmail,
      country: safeCountry,
      city: safeCity,
      address: safeAddress,
      avatarUrl: savedAvatar,
      bio: '',
      approved: !store.settings.requireMakerApproval,
      suspended: false,
      isDemo: false,
      allowCustomMaterials: true,
      pricingRules: {
        configured: false,
        currency: 'USD',
        baseLaborPerSqm: 35,
        materialRatesPerSqm: {},
        patternAddonPerSqm: 15,
        hingePrice: 8,
        drawerSlidePrice: 15,
        handlePrice: 6,
        ledLightPrice: 25,
        deliveryBaseFee: 40,
      },
      rating: 5.0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
    };

    store.makers.push(newMaker);
    store.makerCredentials[id] = hashPassword(password);
    recordActivity(
      'maker_registered',
      newMaker.workshopName,
      `${newMaker.fullName} (${newMaker.email})${newMaker.city ? ` · ${newMaker.city}` : ''}`
    );
    saveStore();

    const token = issueSessionToken(id, 'maker', 30 * 86400_000);
    setSessionCookie(res, COOKIE_MAKER, token, 30);
    clearSessionCookie(res, COOKIE_CUSTOMER);
    res.status(201).json({ token, maker: newMaker });
  });

  // Maker Login (supports phone, email, workshop name, or maker full name)
  app.post('/api/auth/maker/login', (req, res) => {
    const { identifier, password } = req.body || {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Missing credentials' });
      return;
    }
    const q = identifier.trim().toLowerCase();
    const qNorm = normalizeSearchText(identifier);
    const candidates = store.makers.filter((m) => {
      const mEmail = (m.email || '').trim().toLowerCase();
      const mShop = normalizeSearchText(m.workshopName);
      const mName = normalizeSearchText(m.fullName);
      return (
        phonesMatch(m.phone, identifier) ||
        (mEmail && mEmail === q) ||
        (qNorm && mShop === qNorm) ||
        (qNorm && mName === qNorm)
      );
    });
    const maker = candidates.find((m) => {
      const cred = store.makerCredentials[m.id];
      return Boolean(cred && verifyPassword(password, cred));
    });
    if (!maker) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    if (maker.suspended) {
      res.status(403).json({ error: 'Workshop account is currently suspended.' });
      return;
    }
    recordActivity('maker_login', maker.workshopName, `${maker.fullName} signed in`);
    const token = issueSessionToken(maker.id, 'maker', 30 * 86400_000);
    setSessionCookie(res, COOKIE_MAKER, token, 30);
    clearSessionCookie(res, COOKIE_CUSTOMER);
    res.json({ token, maker });
  });

  app.get('/api/auth/me', requireMakerAuth, (req: AuthedRequest, res) => {
    const maker = store.makers.find((m) => m.id === req.auth!.sub);
    if (!maker) {
      res.status(404).json({ error: 'Maker not found' });
      return;
    }
    res.json({ maker });
  });

  // Customer Onboarding & Persistent Profile
  app.post('/api/auth/customer/register', (req, res) => {
    const { fullName, phone, country, city, address, customerKey } = req.body || {};
    if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof phone !== 'string' ||
      !phone.trim() ||
      typeof country !== 'string' ||
      !country.trim() ||
      typeof city !== 'string' ||
      !city.trim() ||
      typeof address !== 'string' ||
      !address.trim()
    ) {
      res.status(400).json({ error: 'All customer profile fields are required.' });
      return;
    }

    const normPhone = phone.replace(/\s+/g, '').toLowerCase();
    const now = new Date().toISOString();
    let customer = store.customers.find(
      (c) => c.phone.replace(/\s+/g, '').toLowerCase() === normPhone
    );

    if (customer) {
      customer.fullName = fullName.trim().slice(0, 120);
      customer.phone = phone.trim().slice(0, 40);
      customer.country = country.trim().slice(0, 80);
      customer.city = city.trim().slice(0, 80);
      customer.address = address.trim().slice(0, 260);
      customer.updatedAt = now;
    } else {
      const safeKey =
        typeof customerKey === 'string' && customerKey.trim()
          ? customerKey.trim().slice(0, 100)
          : `cust_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      customer = {
        id: `cprof_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        customerKey: safeKey,
        fullName: fullName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        country: country.trim().slice(0, 80),
        city: city.trim().slice(0, 80),
        address: address.trim().slice(0, 260),
        lastMakerId: '',
        createdAt: now,
        updatedAt: now,
      };
      store.customers.unshift(customer);
    }

    saveStore();
    const token = issueSessionToken(customer.id, 'customer', 90 * 86400_000);
    setSessionCookie(res, COOKIE_CUSTOMER, token, 90);
    clearSessionCookie(res, COOKIE_MAKER);
    res.status(201).json({ token, customer });
  });

  app.post('/api/auth/customer/login', (req, res) => {
    const { phone } = req.body || {};
    if (typeof phone !== 'string' || !phone.trim()) {
      res.status(400).json({ error: 'Phone number is required.' });
      return;
    }
    const normPhone = phone.replace(/\s+/g, '').toLowerCase();
    let customer = store.customers.find(
      (c) => c.phone.replace(/\s+/g, '').toLowerCase() === normPhone
    );
    // Also check historical orders if customer hasn't registered via the profile card yet
    if (!customer) {
      const orderMatch = store.orders.find(
        (o) => o.customerPhone.replace(/\s+/g, '').toLowerCase() === normPhone
      );
      if (orderMatch) {
        const now = new Date().toISOString();
        customer = {
          id: `cprof_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
          customerKey: orderMatch.customerKey || `cust_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
          fullName: orderMatch.customerFullName,
          phone: orderMatch.customerPhone,
          country: orderMatch.customerCountry,
          city: orderMatch.customerCity,
          address: orderMatch.customerAddress,
          lastMakerId: orderMatch.makerId || '',
          createdAt: orderMatch.createdAt || now,
          updatedAt: now,
        };
        store.customers.unshift(customer);
        saveStore();
      }
    }
    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found for this phone number.' });
      return;
    }
    const token = issueSessionToken(customer.id, 'customer', 90 * 86400_000);
    setSessionCookie(res, COOKIE_CUSTOMER, token, 90);
    clearSessionCookie(res, COOKIE_MAKER);
    res.json({ token, customer });
  });

  app.patch('/api/customer/me', requireCustomerAuth, (req: AuthedRequest, res) => {
    const customer = store.customers.find((c) => c.id === req.auth!.sub);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }
    const { fullName, phone, country, city, address, lastMakerId } = req.body || {};
    if (typeof fullName === 'string' && fullName.trim()) customer.fullName = fullName.trim().slice(0, 120);
    if (typeof phone === 'string' && phone.trim()) customer.phone = phone.trim().slice(0, 40);
    if (typeof country === 'string' && country.trim()) customer.country = country.trim().slice(0, 80);
    if (typeof city === 'string' && city.trim()) customer.city = city.trim().slice(0, 80);
    if (typeof address === 'string' && address.trim()) customer.address = address.trim().slice(0, 260);
    if (typeof lastMakerId === 'string') customer.lastMakerId = lastMakerId.trim().slice(0, 100);
    customer.updatedAt = new Date().toISOString();
    saveStore();
    res.json({ customer });
  });

  // Restore Session from HttpOnly Cookies
  app.get('/api/auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const makerCheck = extractRoleAuth(req, 'maker', COOKIE_MAKER);
    const customerCheck = extractRoleAuth(req, 'customer', COOKIE_CUSTOMER);
    const adminCheck = extractRoleAuth(req, 'admin', COOKIE_ADMIN);

    let maker: any = null;
    if (makerCheck.parsed) {
      const found = store.makers.find((m) => m.id === makerCheck.parsed!.sub && !m.suspended);
      if (found) maker = found;
    }

    let customer: any = null;
    let lastMaker: any = null;
    if (customerCheck.parsed) {
      const found = store.customers.find((c) => c.id === customerCheck.parsed!.sub);
      if (found) {
        customer = found;
        if (found.lastMakerId) {
          const lm = store.makers.find((m) => m.id === found.lastMakerId && m.approved && !m.suspended);
          if (lm) lastMaker = publicMakerView(lm);
        }
      }
    }

    const activeRole = maker ? 'maker' : customer ? 'customer' : null;
    res.json({
      role: activeRole,
      maker,
      customer,
      lastMaker,
      adminAuthed: Boolean(adminCheck.parsed),
      cookiesReceived: Boolean(req.headers.cookie),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!verifyCookieCsrf(req)) {
      res.status(403).json({ error: 'CSRF validation failed' });
      return;
    }
    const cookies = parseCookies(req);
    const scope = req.body?.scope || 'all';
    if (scope === 'maker' || scope === 'all') {
      revokeTokenIfPresent(cookies[COOKIE_MAKER]);
      clearSessionCookie(res, COOKIE_MAKER);
      revokeTokenIfPresent(cookies[COOKIE_MAKER_GATE]);
      clearSessionCookie(res, COOKIE_MAKER_GATE);
    }
    if (scope === 'customer' || scope === 'all') {
      revokeTokenIfPresent(cookies[COOKIE_CUSTOMER]);
      clearSessionCookie(res, COOKIE_CUSTOMER);
    }
    if (scope === 'admin' || scope === 'all') {
      revokeTokenIfPresent(cookies[COOKIE_ADMIN]);
      clearSessionCookie(res, COOKIE_ADMIN);
    }
    saveStore();
    res.json({ ok: true });
  });

  // Admin Auth (env ADMIN_PASSCODE or one-time first-run claim)
  app.get('/api/auth/admin/status', (_req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    res.json({
      claimed: hasEnvPasscode || Boolean(store.adminCredential),
      usesEnv: hasEnvPasscode,
    });
  });

  app.post('/api/auth/admin/claim', (req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    if (hasEnvPasscode || store.adminCredential) {
      res.status(409).json({ error: 'Admin access is already configured.' });
      return;
    }
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string' || passcode.length < 4) {
      res.status(400).json({ error: 'Passcode must be at least 4 characters.' });
      return;
    }
    store.adminCredential = hashPassword(passcode);
    const token = issueSessionToken('admin', 'admin', 7 * 86400_000);
    setSessionCookie(res, COOKIE_ADMIN, token, 7);
    res.status(201).json({ token });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const { passcode } = req.body || {};
    if (typeof passcode !== 'string') {
      res.status(400).json({ error: 'Passcode required' });
      return;
    }
    const envCode = process.env.ADMIN_PASSCODE?.trim();
    if (envCode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envCode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid admin passcode' });
        return;
      }
      const token = issueSessionToken('admin', 'admin', 7 * 86400_000);
      setSessionCookie(res, COOKIE_ADMIN, token, 7);
      res.json({ token });
      return;
    }
    if (!store.adminCredential || !verifyPassword(passcode, store.adminCredential)) {
      res.status(401).json({ error: 'Invalid admin passcode' });
      return;
    }
    const token = issueSessionToken('admin', 'admin', 7 * 86400_000);
    setSessionCookie(res, COOKIE_ADMIN, token, 7);
    res.json({ token });
  });

  // Maker Search (supports full name, workshop name, Gmail/email, city, address, public phone, Cyrillic/Latin)
  app.get('/api/makers/search', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawQ = String(req.query.q || '').trim();
    const rawLower = rawQ.toLowerCase();
    const nq = normalizeSearchText(rawQ);
    const activeMakers = store.makers.filter((m) => m.approved && !m.suspended);
    const sampleNames = activeMakers.map((m) => m.workshopName);
    const directory = activeMakers.map((m) => ({
      id: m.id,
      workshopName: m.workshopName,
      fullName: m.fullName,
      city: m.city,
      country: m.country,
    }));

    if (!nq) {
      res.json({ makers: [], sampleNames, directory });
      return;
    }

    const qNoSpace = rawQ.replace(/[\s\-()+]+/g, '').toLowerCase();
    const qDigits = digitsOnly(rawQ);
    const tokens = nq.split(' ').filter((tok) => tok.length >= 2);

    const scored = activeMakers
      .map((m) => {
        const shop = normalizeSearchText(m.workshopName);
        const name = normalizeSearchText(m.fullName);
        const city = normalizeSearchText(m.city);
        const country = normalizeSearchText(m.country);
        const addr = normalizeSearchText(m.address);
        const bio = normalizeSearchText(m.bio);
        const mEmail = String(m.email || '').trim().toLowerCase();
        const emailLocal = normalizeSearchText(mEmail.split('@')[0] || '');
        const pubPhone = m.showPhonePublicly
          ? String(m.phone || '').replace(/[\s\-()+]+/g, '').toLowerCase()
          : '';
        const pubPhoneDigits = m.showPhonePublicly ? digitsOnly(m.phone) : '';
        const combined = [shop, name, city, country, addr, bio, emailLocal].filter(Boolean).join(' ');

        let score = 0;
        if (
          shop === nq ||
          name === nq ||
          (mEmail && mEmail === rawLower) ||
          (qNoSpace.length >= 4 && pubPhone === qNoSpace) ||
          (qDigits.length >= 9 && pubPhoneDigits && pubPhoneDigits.slice(-9) === qDigits.slice(-9))
        ) {
          score = 100;
        } else if (
          shop.includes(nq) ||
          name.includes(nq) ||
          city.includes(nq) ||
          (mEmail && rawLower.length >= 3 && mEmail.includes(rawLower)) ||
          (emailLocal && nq.length >= 3 && emailLocal.includes(nq)) ||
          (qNoSpace.length >= 4 && pubPhone.includes(qNoSpace)) ||
          (qDigits.length >= 4 && pubPhoneDigits.includes(qDigits))
        ) {
          score = 80;
        } else if (tokens.length > 0 && tokens.every((tok) => combined.includes(tok))) {
          score = 60;
        } else {
          // Match when user includes extra details alongside maker's name, workshop, or Gmail prefix
          const identityWords = [...shop.split(' '), ...name.split(' '), emailLocal].filter(
            (w) => w.length >= 3
          );
          const matchedWords = tokens.filter((tok) =>
            identityWords.some((iw) => iw === tok || (tok.length >= 4 && iw.includes(tok)))
          );
          if (matchedWords.length > 0) {
            score = 40 + matchedWords.length * 10;
          }
        }
        return { maker: m, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => publicMakerView(entry.maker));

    res.json({
      makers: scored,
      sampleNames,
      directory,
    });
  });

  app.get('/api/makers/:id', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const maker = store.makers.find((m) => m.id === req.params.id && !m.suspended);
    if (!maker) {
      res.status(404).json({ error: 'Maker not found' });
      return;
    }
    res.json({ maker: publicMakerView(maker) });
  });

  app.get('/api/makers/:id/catalog', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const maker = store.makers.find((m) => m.id === req.params.id && !m.suspended);
    if (!maker) {
      res.status(404).json({ error: 'Maker not found' });
      return;
    }
    const products = store.products.filter(
      (p) => p.makerId === maker.id && p.published && p.moderated !== 'flagged'
    );
    const materials = store.materials.filter((m) => m.makerId === maker.id);
    const patterns = store.patterns.filter((p) => p.makerId === maker.id);
    const reviews = store.reviews.filter((r) => r.makerId === maker.id);
    res.json({
      maker: publicMakerView(maker),
      products,
      materials,
      patterns,
      reviews,
    });
  });

  // Maker Profile & Pricing Settings Update
  app.patch('/api/makers/me', requireMakerAuth, (req: AuthedRequest, res) => {
    const maker = store.makers.find((m) => m.id === req.auth!.sub);
    if (!maker) {
      res.status(404).json({ error: 'Maker not found' });
      return;
    }
    const {
      fullName,
      workshopName,
      phone,
      showPhonePublicly,
      email,
      country,
      city,
      address,
      bio,
      avatarDataUrl,
      allowCustomMaterials,
      pricingRules,
    } = req.body || {};

    if (typeof fullName === 'string' && fullName.trim()) maker.fullName = fullName.trim().slice(0, 120);
    if (typeof workshopName === 'string' && workshopName.trim())
      maker.workshopName = workshopName.trim().slice(0, 120);
    if (typeof phone === 'string' && phone.trim()) maker.phone = phone.trim().slice(0, 40);
    if (typeof showPhonePublicly === 'boolean') maker.showPhonePublicly = showPhonePublicly;
    if (typeof email === 'string' && email.trim()) {
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Valid Gmail address is required.' });
        return;
      }
      const cleanEmail = email.trim().toLowerCase().slice(0, 120);
      const emailTaken = store.makers.some(
        (m) => m.id !== maker.id && m.email && m.email.trim().toLowerCase() === cleanEmail
      );
      if (emailTaken) {
        res.status(409).json({ error: 'A workshop with this Gmail already exists.' });
        return;
      }
      maker.email = cleanEmail;
    }
    if (typeof country === 'string' && country.trim()) maker.country = country.trim().slice(0, 80);
    if (typeof city === 'string' && city.trim()) maker.city = city.trim().slice(0, 80);
    if (typeof address === 'string' && address.trim()) maker.address = address.trim().slice(0, 200);
    if (typeof bio === 'string') maker.bio = bio.trim().slice(0, 600);
    if (typeof allowCustomMaterials === 'boolean') maker.allowCustomMaterials = allowCustomMaterials;
    if (avatarDataUrl) {
      const saved = sanitizeImageInput(avatarDataUrl);
      if (saved) maker.avatarUrl = saved;
    }
    if (pricingRules && typeof pricingRules === 'object') {
      maker.pricingRules = {
        ...maker.pricingRules,
        ...pricingRules,
      };
    }

    saveStore();
    res.json({ maker });
  });

  // Maker Ready-Made Products CRUD
  app.get('/api/maker/products', requireMakerAuth, (req: AuthedRequest, res) => {
    const products = store.products.filter((p) => p.makerId === req.auth!.sub);
    res.json({ products });
  });

  app.post('/api/products', requireMakerAuth, (req: AuthedRequest, res) => {
    const maker = store.makers.find((m) => m.id === req.auth!.sub);
    if (!maker) {
      res.status(404).json({ error: 'Maker not found' });
      return;
    }
    const {
      name,
      category,
      images,
      description,
      descriptionLang,
      price,
      currency,
      widthCm,
      heightCm,
      depthCm,
      material,
      color,
      stock,
      productionDays,
      deliveryOptions,
      published,
    } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }

    const rawImages = Array.isArray(images) ? images : [];
    const savedImages = rawImages
      .map((img) => sanitizeImageInput(img))
      .filter((x): x is string => Boolean(x));

    if (savedImages.length === 0) {
      res.status(400).json({ error: 'At least one uploaded product photograph is required.' });
      return;
    }

    const product = {
      id: `prod_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      makerId: maker.id,
      makerName: maker.workshopName,
      name: name.trim().slice(0, 140),
      category: typeof category === 'string' ? category : 'other',
      images: savedImages,
      description: typeof description === 'string' ? description.trim().slice(0, 2000) : '',
      descriptionLang: descriptionLang === 'uz' || descriptionLang === 'ru' ? descriptionLang : 'en',
      price: Math.max(0, Number(price) || 0),
      currency: ['USD', 'UZS', 'RUB', 'EUR'].includes(currency) ? currency : 'USD',
      widthCm: Math.max(10, Number(widthCm) || 100),
      heightCm: Math.max(10, Number(heightCm) || 100),
      depthCm: Math.max(10, Number(depthCm) || 50),
      material: typeof material === 'string' ? material.trim().slice(0, 120) : '',
      color: typeof color === 'string' ? color.trim().slice(0, 80) : '',
      stock: Math.max(0, Math.floor(Number(stock) || 0)),
      productionDays: Math.max(1, Math.floor(Number(productionDays) || 7)),
      deliveryOptions: Array.isArray(deliveryOptions)
        ? deliveryOptions.map((d) => String(d).trim()).filter(Boolean)
        : ['Workshop Delivery'],
      published: published !== false,
      moderated: 'approved',
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    store.products.unshift(product);
    recordActivity('product_created', maker.workshopName, `${product.name} (${product.price} ${product.currency})`);
    saveStore();
    res.status(201).json({ product });
  });

  app.patch('/api/products/:id', requireMakerAuth, (req: AuthedRequest, res) => {
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product || product.makerId !== req.auth!.sub) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) product.name = body.name.trim().slice(0, 140);
    if (typeof body.category === 'string') product.category = body.category;
    if (typeof body.description === 'string') product.description = body.description.trim().slice(0, 2000);
    if (body.descriptionLang) product.descriptionLang = body.descriptionLang;
    if (body.price !== undefined) product.price = Math.max(0, Number(body.price) || 0);
    if (body.currency) product.currency = body.currency;
    if (body.widthCm !== undefined) product.widthCm = Math.max(10, Number(body.widthCm) || 100);
    if (body.heightCm !== undefined) product.heightCm = Math.max(10, Number(body.heightCm) || 100);
    if (body.depthCm !== undefined) product.depthCm = Math.max(10, Number(body.depthCm) || 50);
    if (typeof body.material === 'string') product.material = body.material.trim().slice(0, 120);
    if (typeof body.color === 'string') product.color = body.color.trim().slice(0, 80);
    if (body.stock !== undefined) product.stock = Math.max(0, Math.floor(Number(body.stock) || 0));
    if (body.productionDays !== undefined)
      product.productionDays = Math.max(1, Math.floor(Number(body.productionDays) || 7));
    if (typeof body.published === 'boolean') product.published = body.published;
    if (Array.isArray(body.images) && body.images.length > 0) {
      const saved = body.images
        .map((img: unknown) => sanitizeImageInput(img))
        .filter((x: string | null): x is string => Boolean(x));
      if (saved.length > 0) product.images = saved;
    }

    saveStore();
    res.json({ product });
  });

  app.delete('/api/products/:id', requireMakerAuth, (req: AuthedRequest, res) => {
    const idx = store.products.findIndex((p) => p.id === req.params.id && p.makerId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    store.products.splice(idx, 1);
    saveStore();
    res.json({ deleted: true });
  });

  // Maker Custom Materials & Patterns
  app.post('/api/materials', requireMakerAuth, (req: AuthedRequest, res) => {
    const { name, code, thicknessMm, defaultColor, pricePerSqmUsd, grainType } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Material name required' });
      return;
    }
    const mat = {
      id: `mat_custom_${Date.now()}`,
      makerId: req.auth!.sub,
      code: code || 'custom',
      name: { uz: name.trim(), en: name.trim(), ru: name.trim() },
      thicknessMm: Math.max(10, Math.min(40, Number(thicknessMm) || 18)),
      roughness: 0.58,
      metalness: 0.04,
      grainType: grainType || 'wood',
      defaultColor: typeof defaultColor === 'string' ? defaultColor : '#A67C52',
      pricePerSqmUsd: Math.max(1, Number(pricePerSqmUsd) || 45),
    };
    store.materials.push(mat);
    saveStore();
    res.status(201).json({ material: mat });
  });

  app.delete('/api/materials/:id', requireMakerAuth, (req: AuthedRequest, res) => {
    const idx = store.materials.findIndex((m) => m.id === req.params.id && m.makerId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Material not found' });
      return;
    }
    store.materials.splice(idx, 1);
    saveStore();
    res.json({ deleted: true });
  });

  app.post('/api/patterns', requireMakerAuth, (req: AuthedRequest, res) => {
    const { name, category, proceduralType, accentColor, priceAddonUsd } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Pattern name required' });
      return;
    }
    const pat = {
      id: `pat_custom_${Date.now()}`,
      makerId: req.auth!.sub,
      category: category || 'geometric',
      name: { uz: name.trim(), en: name.trim(), ru: name.trim() },
      proceduralType: proceduralType || 'uzbek_star',
      accentColor: typeof accentColor === 'string' ? accentColor : '#B58A5A',
      reliefDepth: 0.03,
      priceAddonUsd: Math.max(0, Number(priceAddonUsd) || 20),
    };
    store.patterns.push(pat);
    saveStore();
    res.status(201).json({ pattern: pat });
  });

  app.delete('/api/patterns/:id', requireMakerAuth, (req: AuthedRequest, res) => {
    const idx = store.patterns.findIndex((p) => p.id === req.params.id && p.makerId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Pattern not found' });
      return;
    }
    store.patterns.splice(idx, 1);
    saveStore();
    res.json({ deleted: true });
  });

  // Saved Custom 3D Designs
  app.get('/api/designs', (req, res) => {
    const customerKey = String(req.query.customerKey || '').trim();
    if (!customerKey) {
      res.json({ designs: [] });
      return;
    }
    const designs = store.customDesigns.filter((d) => d.customerKey === customerKey);
    res.json({ designs });
  });

  app.post('/api/designs', (req, res) => {
    const { customerKey, customerName, makerId, makerName, title, config, previewDataUrl, priceEstimate } =
      req.body || {};
    if (!customerKey || !makerId || !config) {
      res.status(400).json({ error: 'Missing required design payload' });
      return;
    }
    const savedPreview = sanitizeImageInput(previewDataUrl) || '';
    const now = new Date().toISOString();
    const design = {
      id: `des_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      customerKey: String(customerKey).slice(0, 100),
      customerName: typeof customerName === 'string' ? customerName.slice(0, 120) : '',
      makerId: String(makerId),
      makerName: String(makerName || ''),
      title: String(title || 'Custom Furniture').slice(0, 140),
      config,
      previewDataUrl: savedPreview,
      priceEstimate,
      createdAt: now,
      updatedAt: now,
    };
    store.customDesigns.unshift(design);
    recordActivity('design_saved', design.customerName || 'Customer', `${design.title} → ${design.makerName}`);
    saveStore();
    res.status(201).json({ design });
  });

  app.delete('/api/designs/:id', (req, res) => {
    const customerKey = String(req.query.customerKey || '');
    const idx = store.customDesigns.findIndex(
      (d) => d.id === req.params.id && d.customerKey === customerKey
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Design not found' });
      return;
    }
    store.customDesigns.splice(idx, 1);
    saveStore();
    res.json({ deleted: true });
  });

  // Orders & Order Placement
  app.post('/api/orders', (req, res) => {
    const {
      makerId,
      customerKey,
      customerFullName,
      customerPhone,
      customerCountry,
      customerCity,
      customerAddress,
      instructions,
      items,
    } = req.body || {};

    if (
      !makerId ||
      !customerFullName ||
      !customerPhone ||
      !customerCountry ||
      !customerCity ||
      !customerAddress ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      res.status(400).json({ error: 'Complete customer information and order items are required.' });
      return;
    }

    const maker = store.makers.find((m) => m.id === makerId && !m.suspended);
    if (!maker) {
      res.status(404).json({ error: 'Selected furniture maker not found.' });
      return;
    }

    const orderId = `ord_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const orderNumber = `WC-${dateStamp}-${Math.floor(1000 + Math.random() * 9000)}`;

    const normalizedItems = items.map((item: any, idx: number) => ({
      id: `oi_${Date.now()}_${idx}`,
      orderId,
      type: item.type === 'custom' ? 'custom' : 'ready_made',
      productId: item.productId,
      title: String(item.title || 'Furniture Item').slice(0, 160),
      imageUrl: sanitizeImageInput(item.imageUrl) || '',
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      unitPrice: Math.max(0, Number(item.unitPrice) || 0),
      priceConfigured: item.priceConfigured !== false,
      currency: item.currency || maker.pricingRules?.currency || 'USD',
      config: item.config || undefined,
      specsSummary: item.specsSummary || {
        dimensions: '',
        material: '',
        color: '',
        pattern: '',
        accessories: '',
      },
    }));

    const estimatedTotal = normalizedItems.reduce(
      (sum, it) => sum + (it.priceConfigured ? it.unitPrice * it.quantity : 0),
      0
    );

    const now = new Date().toISOString();
    const order = {
      id: orderId,
      orderNumber,
      makerId: maker.id,
      makerName: maker.workshopName,
      makerPhone: maker.showPhonePublicly ? maker.phone : '',
      customerKey: String(customerKey || '').slice(0, 100),
      customerFullName: String(customerFullName).trim().slice(0, 120),
      customerPhone: String(customerPhone).trim().slice(0, 40),
      customerCountry: String(customerCountry).trim().slice(0, 80),
      customerCity: String(customerCity).trim().slice(0, 80),
      customerAddress: String(customerAddress).trim().slice(0, 260),
      instructions: typeof instructions === 'string' ? instructions.trim().slice(0, 800) : '',
      status: 'new',
      items: normalizedItems,
      estimatedTotal,
      confirmedPrice: null,
      currency: normalizedItems[0]?.currency || maker.pricingRules?.currency || 'USD',
      quotationNote: '',
      createdAt: now,
      updatedAt: now,
    };

    const normOrderPhone = order.customerPhone.replace(/\s+/g, '').toLowerCase();
    const existingCust = store.customers.find(
      (c) => String(c.phone || '').replace(/\s+/g, '').toLowerCase() === normOrderPhone
    );
    if (existingCust) {
      existingCust.fullName = order.customerFullName;
      existingCust.country = order.customerCountry;
      existingCust.city = order.customerCity;
      existingCust.address = order.customerAddress;
      if (!existingCust.lastMakerId) existingCust.lastMakerId = maker.id;
      existingCust.updatedAt = now;
    } else {
      store.customers.unshift({
        id: `cprof_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        customerKey: order.customerKey || `cust_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        fullName: order.customerFullName,
        phone: order.customerPhone,
        country: order.customerCountry,
        city: order.customerCity,
        address: order.customerAddress,
        lastMakerId: maker.id,
        createdAt: now,
        updatedAt: now,
      });
    }

    store.orders.unshift(order);
    store.notifications.unshift({
      id: `notif_${Date.now()}`,
      makerId: maker.id,
      orderId: order.id,
      orderNumber: order.orderNumber,
      title: `New Order ${order.orderNumber}`,
      message: `${order.customerFullName} (${order.customerCity}) submitted ${normalizedItems.length} item(s).`,
      read: false,
      createdAt: now,
    });
    recordActivity(
      'order_placed',
      order.customerFullName,
      `${order.orderNumber} → ${maker.workshopName} (${normalizedItems.length} item)`
    );
    saveStore();

    res.status(201).json({ order });
  });

  // Customer Order Tracking
  app.get('/api/orders/track', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const customerKey = String(req.query.customerKey || '').trim();

    if (q) {
      const matched = store.orders.filter(
        (o) =>
          o.orderNumber.toLowerCase() === q ||
          o.customerPhone.replace(/\s+/g, '').toLowerCase().includes(q.replace(/\s+/g, ''))
      );
      res.json({ orders: matched });
      return;
    }
    if (customerKey) {
      const mine = store.orders.filter((o) => o.customerKey === customerKey);
      res.json({ orders: mine });
      return;
    }
    res.json({ orders: [] });
  });

  // Maker Orders & Notifications
  app.get('/api/maker/orders', requireMakerAuth, (req: AuthedRequest, res) => {
    const orders = store.orders.filter((o) => o.makerId === req.auth!.sub);
    res.json({ orders });
  });

  app.patch('/api/maker/orders/:id', requireMakerAuth, (req: AuthedRequest, res) => {
    const order = store.orders.find((o) => o.id === req.params.id && o.makerId === req.auth!.sub);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const { status, confirmedPrice, quotationNote } = req.body || {};
    const allowedStatuses = [
      'new',
      'under_review',
      'price_confirmed',
      'accepted',
      'in_production',
      'ready',
      'delivered',
      'cancelled',
    ];
    if (typeof status === 'string' && allowedStatuses.includes(status)) {
      order.status = status;
    }
    if (confirmedPrice !== undefined && confirmedPrice !== null && confirmedPrice !== '') {
      order.confirmedPrice = Math.max(0, Number(confirmedPrice) || 0);
    }
    if (typeof quotationNote === 'string') {
      order.quotationNote = quotationNote.trim().slice(0, 600);
    }
    order.updatedAt = new Date().toISOString();
    recordActivity('order_updated', order.makerName, `${order.orderNumber} → ${order.status}`);
    saveStore();
    res.json({ order });
  });

  app.get('/api/maker/notifications', requireMakerAuth, (req: AuthedRequest, res) => {
    const notifications = store.notifications.filter((n) => n.makerId === req.auth!.sub);
    res.json({ notifications });
  });

  app.post('/api/maker/notifications/read', requireMakerAuth, (req: AuthedRequest, res) => {
    store.notifications.forEach((n) => {
      if (n.makerId === req.auth!.sub) n.read = true;
    });
    saveStore();
    res.json({ ok: true });
  });

  // Reviews
  app.post('/api/reviews', (req, res) => {
    const { makerId, customerName, rating, comment } = req.body || {};
    const maker = store.makers.find((m) => m.id === makerId);
    if (!maker || !customerName || !comment) {
      res.status(400).json({ error: 'Maker, name, and comment are required.' });
      return;
    }
    const rev = {
      id: `rev_${Date.now()}`,
      makerId,
      customerName: String(customerName).trim().slice(0, 80),
      rating: Math.max(1, Math.min(5, Math.round(Number(rating) || 5))),
      comment: String(comment).trim().slice(0, 600),
      createdAt: new Date().toISOString(),
    };
    store.reviews.unshift(rev);
    const makerRevs = store.reviews.filter((r) => r.makerId === makerId);
    maker.reviewCount = makerRevs.length;
    maker.rating =
      Math.round((makerRevs.reduce((s, r) => s + r.rating, 0) / makerRevs.length) * 10) / 10;
    recordActivity('review_posted', rev.customerName, `${maker.workshopName} (${rev.rating}/5)`);
    saveStore();
    res.status(201).json({ review: rev, rating: maker.rating, reviewCount: maker.reviewCount });
  });

  // Admin Endpoints
  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const customersMap = new Map<string, any>();
    store.customers.forEach((c) => {
      const norm = String(c.phone || '').replace(/\s+/g, '').toLowerCase();
      customersMap.set(norm || c.id, {
        name: c.fullName,
        phone: c.phone,
        city: c.city,
        country: c.country,
        address: c.address,
        ordersCount: 0,
        lastOrderAt: c.updatedAt || c.createdAt,
      });
    });
    store.orders.forEach((o) => {
      const norm = String(o.customerPhone || '').replace(/\s+/g, '').toLowerCase();
      if (!customersMap.has(norm)) {
        customersMap.set(norm, {
          name: o.customerFullName,
          phone: o.customerPhone,
          city: o.customerCity,
          country: o.customerCountry,
          address: o.customerAddress,
          ordersCount: 1,
          lastOrderAt: o.createdAt,
        });
      } else {
        const c = customersMap.get(norm);
        c.ordersCount += 1;
        c.lastOrderAt = o.createdAt;
      }
    });

    const now = Date.now();
    const activeSessionsCount = Object.values(store.sessions || {}).filter(
      (s) => s && typeof s.exp === 'number' && s.exp > now && s.role !== 'maker_gate'
    ).length;

    res.json({
      makers: store.makers,
      products: store.products,
      orders: store.orders,
      customDesigns: store.customDesigns,
      customers: Array.from(customersMap.values()),
      categories: store.categories,
      activityLogs: (store.activityLogs || []).slice(0, 100),
      activeSessionsCount,
      reviewsCount: store.reviews.length,
      makerGateConfigured: isMakerGateConfigured(),
      makerGateUsesEnv: Boolean(process.env.MAKER_ACCESS_CODE?.trim()),
      settings: {
        ...store.settings,
        firebaseConfigured: false,
        firebaseRequiredKeys: [
          'VITE_FIREBASE_API_KEY',
          'VITE_FIREBASE_AUTH_DOMAIN',
          'VITE_FIREBASE_PROJECT_ID',
          'VITE_FIREBASE_STORAGE_BUCKET',
          'VITE_FIREBASE_APP_ID',
        ],
      },
    });
  });

  app.patch('/api/admin/makers/:id', requireAdminAuth, (req, res) => {
    const maker = store.makers.find((m) => m.id === req.params.id);
    if (!maker) {
      res.status(404).json({ error: 'Maker not found' });
      return;
    }
    if (typeof req.body?.approved === 'boolean') maker.approved = req.body.approved;
    if (typeof req.body?.suspended === 'boolean') maker.suspended = req.body.suspended;
    saveStore();
    res.json({ maker });
  });

  app.patch('/api/admin/products/:id', requireAdminAuth, (req, res) => {
    const prod = store.products.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    if (req.body?.moderated === 'approved' || req.body?.moderated === 'flagged') {
      prod.moderated = req.body.moderated;
    }
    saveStore();
    res.json({ product: prod });
  });

  app.patch('/api/admin/categories', requireAdminAuth, (req, res) => {
    if (Array.isArray(req.body?.categories)) {
      const cleaned = req.body.categories
        .filter((c: any) => c && typeof c.id === 'string' && typeof c.enabled === 'boolean')
        .map((c: any) => ({ id: c.id.trim().slice(0, 60), enabled: c.enabled }));
      if (cleaned.length > 0) {
        store.categories = cleaned;
        saveStore();
      }
    }
    res.json({ categories: store.categories });
  });

  app.patch('/api/admin/settings', requireAdminAuth, (req, res) => {
    const body = req.body || {};
    if (typeof body.requireMakerApproval === 'boolean') {
      store.settings.requireMakerApproval = body.requireMakerApproval;
    }
    if (typeof body.allowCustomMaterialRequests === 'boolean') {
      store.settings.allowCustomMaterialRequests = body.allowCustomMaterialRequests;
    }
    if (['USD', 'UZS', 'RUB', 'EUR'].includes(body.defaultCurrency)) {
      store.settings.defaultCurrency = body.defaultCurrency;
    }
    if (typeof body.platformName === 'string' && body.platformName.trim()) {
      store.settings.platformName = body.platformName.trim().slice(0, 60);
    }
    if (typeof body.newMakerAccessCode === 'string' && body.newMakerAccessCode.trim()) {
      if (body.newMakerAccessCode.trim().length < 4) {
        res.status(400).json({ error: 'Access code must be at least 4 characters.' });
        return;
      }
      store.makerGateCredential = hashPassword(body.newMakerAccessCode.trim());
    }
    saveStore();
    res.json({ settings: store.settings, makerGateConfigured: isMakerGateConfigured() });
  });

  // Vite Dev Middleware or Static Prod Serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WOODCRAFT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
