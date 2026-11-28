export type Language = 'uz' | 'en' | 'ru';

export type UserRole = 'customer' | 'maker' | 'admin';

export type FurnitureCategoryId =
  | 'wardrobe'
  | 'kitchen'
  | 'bedroom'
  | 'tv_stand'
  | 'bookshelf'
  | 'storage_cabinet'
  | 'table'
  | 'custom_cabinet'
  | 'bed_frame'
  | 'sofa_frame'
  | 'armchair'
  | 'dining_chair'
  | 'coffee_table'
  | 'desk'
  | 'nightstand'
  | 'dresser'
  | 'vanity_table'
  | 'shoe_cabinet'
  | 'hallway_rack'
  | 'display_vitrine'
  | 'sideboard'
  | 'kitchen_island'
  | 'bar_counter'
  | 'dining_bench'
  | 'kids_bed'
  | 'study_station'
  | 'wine_rack'
  | 'prayer_stand';

export type ReadyMadeCategoryId =
  | 'wardrobes'
  | 'kitchen_furniture'
  | 'bedroom_furniture'
  | 'beds'
  | 'tables'
  | 'chairs'
  | 'sofas'
  | 'tv_stands'
  | 'office_furniture'
  | 'shelves'
  | 'custom_furniture'
  | 'nightstands'
  | 'dressers'
  | 'desks'
  | 'coffee_tables'
  | 'vanities'
  | 'shoe_cabinets'
  | 'hallway_racks'
  | 'vitrines'
  | 'sideboards'
  | 'kitchen_islands'
  | 'bar_counters'
  | 'benches'
  | 'kids_furniture'
  | 'armchairs'
  | 'wine_racks'
  | 'other';

export type CurrencyCode = 'USD' | 'UZS' | 'RUB' | 'EUR';

export interface MakerPricingRules {
  configured: boolean;
  currency: CurrencyCode;
  baseLaborPerSqm: number;
  materialRatesPerSqm: Record<string, number>;
  patternAddonPerSqm: number;
  hingePrice: number;
  drawerSlidePrice: number;
  handlePrice: number;
  ledLightPrice: number;
  deliveryBaseFee: number;
}

export interface Maker {
  id: string;
  fullName: string;
  workshopName: string;
  phone: string;
  showPhonePublicly: boolean;
  email?: string;
  country: string;
  city: string;
  address: string;
  avatarUrl: string;
  bio?: string;
  approved: boolean;
  suspended: boolean;
  isDemo?: boolean;
  allowCustomMaterials?: boolean;
  pricingRules: MakerPricingRules;
  rating: number;
  reviewCount: number;
  createdAt: string;
}

export interface CustomerProfile {
  id: string;
  customerKey: string;
  fullName: string;
  phone: string;
  country: string;
  city: string;
  address: string;
  lastMakerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MakerProduct {
  id: string;
  makerId: string;
  makerName: string;
  name: string;
  category: ReadyMadeCategoryId;
  images: string[];
  description: string;
  descriptionLang: Language;
  price: number;
  currency: CurrencyCode;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  material: string;
  color: string;
  stock: number;
  productionDays: number;
  deliveryOptions: string[];
  published: boolean;
  moderated?: 'approved' | 'pending' | 'flagged';
  isDemo?: boolean;
  createdAt: string;
}

export type MaterialCode =
  | 'mdf'
  | 'ldsp'
  | 'natural_wood'
  | 'plywood'
  | 'laminated'
  | 'custom';

export interface MaterialOption {
  id: string;
  makerId: string; // 'global' or specific maker ID
  code: MaterialCode;
  name: { uz: string; en: string; ru: string };
  thicknessMm: number;
  roughness: number;
  metalness: number;
  grainType: 'wood' | 'matte' | 'satin' | 'ply' | 'stone';
  defaultColor: string;
  pricePerSqmUsd: number;
  isDemo?: boolean;
}

export type PatternCategory =
  | 'geometric'
  | 'uzbek'
  | 'floral'
  | 'minimalist'
  | 'luxury'
  | 'wood_texture'
  | 'marble'
  | 'abstract';

export interface PatternOption {
  id: string;
  makerId: string; // 'global' or specific maker ID
  category: PatternCategory;
  name: { uz: string; en: string; ru: string };
  proceduralType:
    | 'none'
    | 'fluted'
    | 'uzbek_star'
    | 'uzbek_arch'
    | 'geometric_grid'
    | 'chevron_luxury'
    | 'botanical_relief'
    | 'marble_vein'
    | 'walnut_grain'
    | 'abstract_wave';
  accentColor: string;
  reliefDepth: number;
  priceAddonUsd: number;
  isDemo?: boolean;
}

export type DoorStyle = 'hinged' | 'sliding' | 'open';
export type DrawerPlacement = 'bottom' | 'left' | 'right' | 'center';
export type HandleStyle = 'bar' | 'knob' | 'recessed' | 'profile' | 'none';
export type LegStyle = 'plinth' | 'tapered_wood' | 'metal_pin' | 'flush';
export type HingeType = 'soft_close' | 'standard';

export type ScratchPartKind =
  | 'wood_board'
  | 'side_panel'
  | 'back_panel'
  | 'tabletop'
  | 'shelf_board'
  | 'frame_beam'
  | 'sofa_seat'
  | 'sofa_back'
  | 'sofa_arm'
  | 'mattress'
  | 'drawer_box'
  | 'door_leaf'
  | 'glass_door'
  | 'hanging_rod'
  | 'furniture_leg'
  | 'handle_piece'
  | 'led_bar';

export interface WorkbenchPart {
  id: string;
  kind: ScratchPartKind;
  label: string;
  canvasX: number;
  canvasY: number;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  materialId: string;
  color: string;
  rotationDeg?: number;
  assembledPos?: [number, number, number];
  assembledSize?: [number, number, number];
}

export interface ScratchAssemblyData {
  enabled: boolean;
  assembled: boolean;
  parts: WorkbenchPart[];
}

export interface FurnitureConfig {
  category: FurnitureCategoryId;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  panelThicknessMm: number;
  compartments: number;
  doors: number;
  doorStyle: DoorStyle;
  doorsOpen: boolean;
  hasTopCompartment: boolean;
  topCompartmentHeightCm: number;
  shelvesCount: number;
  drawersCount: number;
  drawerPlacement: DrawerPlacement;
  hangingRod: boolean;
  customSectionWidthsCm?: number[];
  customDrawerHeightsCm?: number[];
  scratchAssembly?: ScratchAssemblyData;
  materials: {
    body: string;
    doors: string;
    drawers: string;
    shelves: string;
    accent: string;
  };
  colors: {
    body: string;
    doors: string;
    drawers: string;
    shelves: string;
    accent: string;
  };
  pattern: {
    patternId: string;
    applyToDoors: boolean;
    applyToDrawers: boolean;
    applyToSides: boolean;
    applyToAccent: boolean;
  };
  hardware: {
    handleStyle: HandleStyle;
    handleColor: string;
    legStyle: LegStyle;
    hingeType: HingeType;
    ledLighting: boolean;
  };
}

export interface PriceEstimate {
  configured: boolean;
  isEstimate: boolean;
  currency: CurrencyCode;
  materialCost: number;
  patternCost: number;
  accessoriesCost: number;
  laborCost: number;
  deliveryCost: number;
  total: number;
  panelAreaSqm: number;
}

export interface CustomDesign {
  id: string;
  customerKey: string;
  customerName?: string;
  makerId: string;
  makerName: string;
  title: string;
  config: FurnitureConfig;
  previewDataUrl: string;
  priceEstimate: PriceEstimate;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  type: 'ready_made' | 'custom';
  makerId: string;
  makerName: string;
  productId?: string;
  customDesignId?: string;
  title: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  priceConfigured: boolean;
  currency: CurrencyCode;
  config?: FurnitureConfig;
  specsSummary: {
    dimensions: string;
    material: string;
    color: string;
    pattern: string;
    accessories: string;
  };
}

export type OrderStatus =
  | 'new'
  | 'under_review'
  | 'price_confirmed'
  | 'accepted'
  | 'in_production'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  id: string;
  orderId: string;
  type: 'ready_made' | 'custom';
  productId?: string;
  title: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  priceConfigured: boolean;
  currency: CurrencyCode;
  config?: FurnitureConfig;
  specsSummary: {
    dimensions: string;
    material: string;
    color: string;
    pattern: string;
    accessories: string;
  };
}

export interface Order {
  id: string;
  orderNumber: string;
  makerId: string;
  makerName: string;
  makerPhone?: string;
  customerKey: string;
  customerFullName: string;
  customerPhone: string;
  customerCountry: string;
  customerCity: string;
  customerAddress: string;
  instructions: string;
  status: OrderStatus;
  items: OrderItem[];
  estimatedTotal: number;
  confirmedPrice: number | null;
  currency: CurrencyCode;
  quotationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  makerId: string;
  orderId?: string;
  orderNumber?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  makerId: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  defaultCurrency: CurrencyCode;
  requireMakerApproval: boolean;
  allowCustomMaterialRequests: boolean;
  firebaseConfigured: boolean;
  firebaseRequiredKeys: string[];
}
