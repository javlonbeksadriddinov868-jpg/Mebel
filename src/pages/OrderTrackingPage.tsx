import React, { useState, useEffect } from 'react';
import { Search, Phone, CheckCircle2 } from 'lucide-react';
import { useTranslation } from '../i18n';
import { api, getOrCreateCustomerKey } from '../services/api';
import { Order, OrderStatus } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatMoney } from '../utils/pricing';

const STATUS_FLOW: OrderStatus[] = [
  'new',
  'under_review',
  'price_confirmed',
  'accepted',
  'in_production',
  'ready',
  'delivered',
];

export function OrderTrackingPage({ initialOrderNumber }: { initialOrderNumber?: string }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(initialOrderNumber || '');
  const [orders, setOrders] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInitial = async () => {
      setLoading(true);
      try {
        if (initialOrderNumber) {
          const res = await api.trackOrders({ q: initialOrderNumber });
          setOrders(res.orders);
          setSearched(true);
        } else {
          const res = await api.trackOrders({ customerKey: getOrCreateCustomerKey() });
          setOrders(res.orders);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    loadInitial();
  }, [initialOrderNumber]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await api.trackOrders({ q: query.trim() });
      setOrders(res.orders);
      setSearched(true);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10">
      <h1 className="font-editorial text-4xl font-semibold text-[#20201E]">
        {t('tracking.title')}
      </h1>
      <p className="mt-2 text-sm text-[#5C5850]">{t('tracking.subtitle')}</p>

      <form
        onSubmit={handleSearch}
        className="mt-6 bg-white border border-[#E2DDD3] rounded-2xl p-4 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#A67C52] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('tracking.placeholder')}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
          />
        </div>
        <button
          type="submit"
          className="px-6 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
        >
          {t('tracking.searchBtn')}
        </button>
      </form>

      {loading ? (
        <div className="mt-8 h-40 bg-[#EEEEEA] rounded-2xl animate-pulse" />
      ) : orders.length === 0 ? (
        searched && (
          <div className="mt-8 bg-white border border-[#E2DDD3] rounded-2xl p-8 text-center text-sm text-[#6B675E]">
            {t('tracking.notFound')}
          </div>
        )
      ) : (
        <div className="mt-8 space-y-6">
          {orders.map((order) => {
            const activeIdx = STATUS_FLOW.indexOf(order.status);
            return (
              <div key={order.id} className="bg-white border border-[#E2DDD3] rounded-2xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EEEEEA]">
                  <div>
                    <div className="text-xs text-[#6B675E]">
                      {new Date(order.createdAt).toLocaleDateString()} · {order.makerName}
                    </div>
                    <h2 className="text-xl font-mono font-bold text-[#20201E] mt-0.5">
                      {order.orderNumber}
                    </h2>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block px-3 py-1 text-xs font-semibold rounded-lg ${
                        order.status === 'cancelled'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-[#EEEEEA] text-[#20201E]'
                      }`}
                    >
                      {t(`tracking.statuses.${order.status}`)}
                    </span>
                    <div className="mt-1.5 text-xs text-[#6B675E]">
                      {order.confirmedPrice !== null ? (
                        <span className="font-mono font-semibold text-[#20201E]">
                          {t('tracking.confirmedPrice')}:{' '}
                          {formatMoney(order.confirmedPrice, order.currency)}
                        </span>
                      ) : (
                        <span>{t('tracking.awaitingQuote')}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Timeline */}
                {order.status !== 'cancelled' && (
                  <div className="my-5 grid grid-cols-2 sm:grid-cols-7 gap-2">
                    {STATUS_FLOW.map((st, idx) => {
                      const done = idx <= activeIdx;
                      return (
                        <div
                          key={st}
                          className={`p-2 rounded-lg border text-center ${
                            done
                              ? 'bg-[#F8F7F3] border-[#A67C52] text-[#20201E]'
                              : 'bg-white border-[#EEEEEA] text-[#9A958B]'
                          }`}
                        >
                          <div className="flex justify-center mb-1">
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${
                                done ? 'text-[#A67C52]' : 'text-[#D8C3A5]/60'
                              }`}
                            />
                          </div>
                          <div className="text-[10px] font-medium leading-tight">
                            {t(`tracking.statuses.${st}`)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {order.quotationNote && (
                  <div className="mb-4 p-3 bg-[#F8F7F3] rounded-xl text-xs text-[#20201E]">
                    <strong>{t('tracking.quotationNote')}: </strong>
                    {order.quotationNote}
                  </div>
                )}

                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 p-3 rounded-xl bg-[#F8F7F3] border border-[#EEEEEA]"
                    >
                      <ImageWithFallback
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-16 h-16 rounded-lg object-contain bg-white shrink-0"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-semibold text-[#20201E]">
                          {item.title} × {item.quantity}
                        </div>
                        <div className="text-[#6B675E] font-mono mt-0.5">
                          {item.specsSummary.dimensions}
                        </div>
                        <div className="text-[#6B675E]">{item.specsSummary.material}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {order.makerPhone && (
                  <div className="mt-4 pt-3 border-t border-[#EEEEEA] flex items-center gap-2 text-xs text-[#5C5850]">
                    <Phone className="w-3.5 h-3.5 text-[#A67C52]" />
                    <span>{t('tracking.contactMaker')}:</span>
                    <span className="font-mono font-semibold text-[#20201E]">
                      {order.makerPhone}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
