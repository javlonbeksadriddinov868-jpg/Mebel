import React, { useState } from 'react';
import { Trash2, ArrowRight, CheckCircle2, AlertCircle, Box } from 'lucide-react';
import { useTranslation } from '../i18n';
import { CartItem, CustomerProfile, Maker, Order } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatMoney } from '../utils/pricing';
import { api, getOrCreateCustomerKey } from '../services/api';

interface CartPageProps {
  items: CartItem[];
  selectedMaker: Maker | null;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onProceedCheckout: () => void;
  onBrowseCatalog: () => void;
  onOpenBuilder: () => void;
}

export function CartPage({
  items,
  selectedMaker,
  onUpdateQty,
  onRemoveItem,
  onProceedCheckout,
  onBrowseCatalog,
  onOpenBuilder,
}: CartPageProps) {
  const { t } = useTranslation();

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16 text-center">
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10">
          <h1 className="font-editorial text-3xl font-semibold text-[#20201E]">
            {t('cart.emptyTitle')}
          </h1>
          <p className="mt-2 text-sm text-[#6B675E] max-w-md mx-auto">{t('cart.emptyDesc')}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="px-5 py-2.5 text-xs font-semibold bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
            >
              {t('cart.browseBtn')}
            </button>
            {selectedMaker && (
              <button
                type="button"
                onClick={onOpenBuilder}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                <span>{t('cart.openBuilderBtn')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currency = items[0]?.currency ?? 'USD';
  const total = items.reduce(
    (s, it) => s + (it.priceConfigured ? it.unitPrice * it.quantity : 0),
    0
  );
  const hasQuoteItems = items.some((it) => !it.priceConfigured);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10">
      <div className="mb-6">
        <h1 className="font-editorial text-4xl font-semibold text-[#20201E]">{t('cart.title')}</h1>
        <p className="text-sm text-[#5C5850] mt-1">
          {t('cart.makerNote')}{' '}
          <strong className="text-[#20201E]">{items[0].makerName}</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-5"
            >
              <div className="w-full sm:w-36 h-32 rounded-xl overflow-hidden bg-[#F2EFE9] shrink-0">
                <ImageWithFallback
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#A67C52]">
                      {item.type === 'custom' ? t('cart.customBadge') : t('cart.readyBadge')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-xs text-[#6B675E] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('cart.remove')}</span>
                    </button>
                  </div>
                  <h2 className="text-base font-semibold text-[#20201E] mt-1">{item.title}</h2>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#5C5850]">
                    <div>
                      <span className="text-[#6B675E]">{t('storefront.dimensions')}: </span>
                      <span className="font-mono">{item.specsSummary.dimensions}</span>
                    </div>
                    <div>
                      <span className="text-[#6B675E]">{t('storefront.material')}: </span>
                      <span>{item.specsSummary.material}</span>
                    </div>
                    {item.specsSummary.pattern && (
                      <div>
                        <span className="text-[#6B675E]">{t('builder.tabs.patterns')}: </span>
                        <span>{item.specsSummary.pattern}</span>
                      </div>
                    )}
                    {item.specsSummary.accessories && (
                      <div>
                        <span className="text-[#6B675E]">{t('builder.tabs.hardware')}: </span>
                        <span>{item.specsSummary.accessories}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EEEEEA] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, -1)}
                      className="w-8 h-8 rounded-lg bg-[#EEEEEA] text-sm font-semibold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-7 text-center text-sm font-mono font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, 1)}
                      className="w-8 h-8 rounded-lg bg-[#EEEEEA] text-sm font-semibold cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-base font-semibold font-mono tabular-nums text-[#20201E]">
                    {item.priceConfigured
                      ? formatMoney(item.unitPrice * item.quantity, item.currency)
                      : t('builder.pricing.requestQuote')}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4 bg-white border border-[#E2DDD3] rounded-2xl p-6 sticky top-24">
          <h2 className="text-sm font-semibold text-[#20201E] mb-4">{t('checkout.summarySection')}</h2>
          <div className="flex items-baseline justify-between py-3 border-y border-[#EEEEEA]">
            <span className="text-xs text-[#6B675E]">{t('cart.subtotal')}</span>
            <span className="text-2xl font-bold font-mono tabular-nums text-[#20201E]">
              {total > 0 ? formatMoney(total, currency) : t('builder.pricing.requestQuote')}
            </span>
          </div>
          {hasQuoteItems && (
            <p className="mt-2 text-xs text-[#A67C52]">{t('cart.quoteIncluded')}</p>
          )}
          <button
            type="button"
            onClick={onProceedCheckout}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
          >
            <span>{t('cart.checkoutBtn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface CheckoutPageProps {
  items: CartItem[];
  customerProfile?: CustomerProfile | null;
  onOrderConfirmed: (order: Order) => void;
  onBackToCart: () => void;
}

export function CheckoutPage({
  items,
  customerProfile,
  onOrderConfirmed,
  onBackToCart,
}: CheckoutPageProps) {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState(customerProfile?.fullName ?? '');
  const [phone, setPhone] = useState(customerProfile?.phone ?? '');
  const [country, setCountry] = useState(customerProfile?.country ?? 'Uzbekistan');
  const [city, setCity] = useState(customerProfile?.city ?? '');
  const [address, setAddress] = useState(customerProfile?.address ?? '');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-8 space-y-4">
          <p className="text-sm text-[#5C5850]">{t('cart.emptyDesc')}</p>
          <button
            type="button"
            onClick={onBackToCart}
            className="px-5 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
          >
            {t('common.back')}
          </button>
        </div>
      </div>
    );
  }

  const makerId = items[0].makerId;
  const currency = items[0].currency;
  const estimatedTotal = items.reduce(
    (s, it) => s + (it.priceConfigured ? it.unitPrice * it.quantity : 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !country.trim() || !city.trim() || !address.trim()) {
      setError(t('checkout.errorRequired'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.placeOrder({
        makerId,
        customerKey: getOrCreateCustomerKey(),
        customerFullName: fullName.trim(),
        customerPhone: phone.trim(),
        customerCountry: country.trim(),
        customerCity: city.trim(),
        customerAddress: address.trim(),
        instructions: instructions.trim(),
        items,
      });
      onOrderConfirmed(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('checkout.errorSubmit'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10">
      <h1 className="font-editorial text-4xl font-semibold text-[#20201E] mb-6">
        {t('checkout.title')}
      </h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#20201E]">{t('checkout.customerSection')}</h2>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('checkout.fullName')} *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('checkout.phone')} *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('checkout.country')} *
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('checkout.city')} *
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#20201E] mb-1">
              {t('checkout.address')} *
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#20201E] mb-1">
              {t('checkout.instructions')}
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#20201E]">{t('checkout.summarySection')}</h2>

          <div className="space-y-3 divide-y divide-[#EEEEEA]">
            {items.map((item) => (
              <div key={item.id} className="pt-3 first:pt-0 flex gap-3">
                <ImageWithFallback
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-16 h-16 rounded-lg object-contain bg-[#F2EFE9] shrink-0"
                />
                <div className="flex-1 min-w-0 text-xs">
                  <div className="font-semibold text-[#20201E] truncate">
                    {item.title} × {item.quantity}
                  </div>
                  <div className="text-[#6B675E] font-mono mt-0.5">{item.specsSummary.dimensions}</div>
                  <div className="text-[#6B675E] truncate">{item.specsSummary.material}</div>
                  <div className="font-mono font-semibold text-[#20201E] mt-1">
                    {item.priceConfigured
                      ? formatMoney(item.unitPrice * item.quantity, item.currency)
                      : t('builder.pricing.requestQuote')}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E2DDD3] flex items-baseline justify-between">
            <span className="text-xs font-semibold text-[#20201E]">{t('cart.subtotal')}</span>
            <span className="text-xl font-bold font-mono tabular-nums text-[#20201E]">
              {estimatedTotal > 0
                ? formatMoney(estimatedTotal, currency)
                : t('builder.pricing.requestQuote')}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 text-sm font-bold tracking-wide bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t('checkout.submitting') : t('checkout.placeOrderBtn')}
          </button>
        </div>
      </form>
    </div>
  );
}

export function OrderConfirmationPage({
  order,
  onTrackOrder,
  onReturnStorefront,
}: {
  order: Order;
  onTrackOrder: () => void;
  onReturnStorefront: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-14">
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#D8C3A5]/40 text-[#A67C52] flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="font-editorial text-4xl font-semibold text-[#20201E]">
          {t('confirmation.title')}
        </h1>
        <p className="mt-2 text-sm text-[#5C5850]">{t('confirmation.subtitle')}</p>

        <div className="mt-6 bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl p-4 inline-block">
          <div className="text-xs text-[#6B675E]">{t('confirmation.orderNumber')}</div>
          <div className="text-xl font-mono font-bold text-[#20201E] mt-0.5">
            {order.orderNumber}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onTrackOrder}
            className="px-5 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
          >
            {t('confirmation.trackBtn')}
          </button>
          <button
            type="button"
            onClick={onReturnStorefront}
            className="px-5 py-2.5 text-xs font-semibold bg-[#EEEEEA] text-[#20201E] rounded-xl cursor-pointer"
          >
            {t('confirmation.continueBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
