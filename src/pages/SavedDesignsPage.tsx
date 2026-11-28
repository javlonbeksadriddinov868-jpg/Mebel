import React, { useEffect, useState } from 'react';
import { Trash2, Box, ShoppingBag } from 'lucide-react';
import { useTranslation } from '../i18n';
import { api, getOrCreateCustomerKey } from '../services/api';
import { CartItem, CustomDesign } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatMoney } from '../utils/pricing';

interface SavedDesignsPageProps {
  onReopenDesign: (design: CustomDesign) => void;
  onAddToCart: (item: CartItem) => void;
}

export function SavedDesignsPage({ onReopenDesign, onAddToCart }: SavedDesignsPageProps) {
  const { t } = useTranslation();
  const [designs, setDesigns] = useState<CustomDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const customerKey = getOrCreateCustomerKey();

  useEffect(() => {
    api
      .listDesigns(customerKey)
      .then((res) => setDesigns(res.designs))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [customerKey]);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteDesign(id, customerKey);
      setDesigns((prev) => prev.filter((d) => d.id !== id));
    } catch {
      // ignore
    }
  };

  const handleAdd = (d: CustomDesign) => {
    onAddToCart({
      id: `cart_des_${Date.now()}`,
      type: 'custom',
      makerId: d.makerId,
      makerName: d.makerName,
      customDesignId: d.id,
      title: d.title,
      imageUrl: d.previewDataUrl,
      quantity: 1,
      unitPrice: d.priceEstimate?.configured ? d.priceEstimate.total : 0,
      priceConfigured: Boolean(d.priceEstimate?.configured),
      currency: d.priceEstimate?.currency ?? 'USD',
      config: d.config,
      specsSummary: {
        dimensions: `${d.config.widthCm} × ${d.config.heightCm} × ${d.config.depthCm} cm`,
        material: d.config.materials.body,
        color: `${d.config.colors.body} / ${d.config.colors.doors}`,
        pattern: d.config.pattern.patternId,
        accessories: `${d.config.hardware.handleStyle}, ${d.config.hardware.legStyle}`,
      },
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10">
      <h1 className="font-editorial text-4xl font-semibold text-[#20201E] mb-6">
        {t('savedDesigns.title')}
      </h1>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 bg-[#EEEEEA] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : designs.length === 0 ? (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-12 text-center text-sm text-[#6B675E]">
          {t('savedDesigns.empty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {designs.map((d) => (
            <div
              key={d.id}
              className="bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#F2EFE9]">
                  <ImageWithFallback
                    src={d.previewDataUrl}
                    alt={d.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#6B675E] mb-1">
                    {d.makerName} ·{' '}
                    <span className="font-mono tabular-nums">
                      {d.config.widthCm}×{d.config.heightCm}×{d.config.depthCm} cm
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-[#20201E]">{d.title}</h2>
                  <div className="mt-2 text-sm font-mono font-semibold tabular-nums text-[#A67C52]">
                    {d.priceEstimate?.configured
                      ? formatMoney(d.priceEstimate.total, d.priceEstimate.currency)
                      : t('builder.pricing.requestQuote')}
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onReopenDesign(d)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 text-[#20201E] rounded-xl cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>{t('savedDesigns.editIn3D')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdd(d)}
                  className="inline-flex items-center gap-1.5 py-2 px-3 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t('savedDesigns.addToCart')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(d.id)}
                  className="p-2 text-[#6B675E] hover:text-red-600 rounded-xl cursor-pointer"
                  aria-label={t('savedDesigns.delete')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
