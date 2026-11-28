import { computeFurnitureLayout } from '../three/furnitureGeometry';
import {
  CurrencyCode,
  FurnitureConfig,
  MakerPricingRules,
  MaterialOption,
  PatternOption,
  PriceEstimate,
} from '../types/woodcraft';

const USD_TO_CURRENCY: Record<CurrencyCode, number> = {
  USD: 1,
  UZS: 12750,
  RUB: 96,
  EUR: 0.92,
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const rounded = currency === 'UZS' ? Math.round(amount / 1000) * 1000 : Math.round(amount);
  const formatted = new Intl.NumberFormat('en-US').format(rounded);
  switch (currency) {
    case 'UZS':
      return `${formatted} UZS`;
    case 'RUB':
      return `${formatted} ₽`;
    case 'EUR':
      return `€${formatted}`;
    case 'USD':
    default:
      return `$${formatted}`;
  }
}

export function calculatePriceEstimate(
  config: FurnitureConfig,
  pricingRules: MakerPricingRules | undefined,
  materials: MaterialOption[],
  patterns: PatternOption[]
): PriceEstimate {
  if (!pricingRules || !pricingRules.configured) {
    const layout = computeFurnitureLayout(config);
    return {
      configured: false,
      isEstimate: true,
      currency: pricingRules?.currency ?? 'USD',
      materialCost: 0,
      patternCost: 0,
      accessoriesCost: 0,
      laborCost: 0,
      deliveryCost: 0,
      total: 0,
      panelAreaSqm: layout.totalPanelAreaSqm,
    };
  }

  const layout = computeFurnitureLayout(config);
  const currency = pricingRules.currency;
  const fx = USD_TO_CURRENCY[currency] ?? 1;

  // Material rate blended by body + doors
  const bodyMat = materials.find((m) => m.id === config.materials.body) ?? materials[0];
  const doorMat = materials.find((m) => m.id === config.materials.doors) ?? bodyMat;
  const bodyRate =
    pricingRules.materialRatesPerSqm[bodyMat?.id ?? ''] ??
    (bodyMat?.pricePerSqmUsd ?? 40) * fx;
  const doorRate =
    pricingRules.materialRatesPerSqm[doorMat?.id ?? ''] ??
    (doorMat?.pricePerSqmUsd ?? 45) * fx;

  const thicknessFactor = config.panelThicknessMm / 18;
  const blendedRate = bodyRate * 0.65 + doorRate * 0.35;
  const materialCost = layout.totalPanelAreaSqm * blendedRate * thicknessFactor;

  // Decorative patterns
  const pat = patterns.find((p) => p.id === config.pattern.patternId);
  let patternTargetsCount = 0;
  if (config.pattern.applyToDoors && layout.doors.length > 0) patternTargetsCount += 1;
  if (config.pattern.applyToDrawers && layout.drawers.length > 0) patternTargetsCount += 0.6;
  if (config.pattern.applyToSides) patternTargetsCount += 0.7;
  if (config.pattern.applyToAccent) patternTargetsCount += 0.4;

  const patternBase = pat ? pat.priceAddonUsd * fx : pricingRules.patternAddonPerSqm * fx;
  const patternCost =
    pat && pat.proceduralType !== 'none' ? patternBase * Math.max(0.5, patternTargetsCount) * 2.2 : 0;

  // Hardware & Accessories
  const hingesCount = layout.doors.length * 2;
  const drawersCount = layout.drawers.length;
  const handlesCount =
    config.hardware.handleStyle === 'none'
      ? 0
      : layout.doors.length + layout.drawers.length;
  const ledCount = config.hardware.ledLighting ? config.compartments : 0;
  const softCloseFactor = config.hardware.hingeType === 'soft_close' ? 1.25 : 1;

  const accessoriesCost =
    hingesCount * pricingRules.hingePrice * softCloseFactor +
    drawersCount * pricingRules.drawerSlidePrice * softCloseFactor +
    handlesCount * pricingRules.handlePrice +
    ledCount * pricingRules.ledLightPrice;

  const laborCost = layout.totalPanelAreaSqm * pricingRules.baseLaborPerSqm;
  const deliveryCost = pricingRules.deliveryBaseFee;

  const total = materialCost + patternCost + accessoriesCost + laborCost + deliveryCost;

  return {
    configured: true,
    isEstimate: true,
    currency,
    materialCost: Math.round(materialCost),
    patternCost: Math.round(patternCost),
    accessoriesCost: Math.round(accessoriesCost),
    laborCost: Math.round(laborCost),
    deliveryCost: Math.round(deliveryCost),
    total: Math.round(total),
    panelAreaSqm: layout.totalPanelAreaSqm,
  };
}
