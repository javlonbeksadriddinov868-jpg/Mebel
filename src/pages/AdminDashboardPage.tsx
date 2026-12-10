import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Check, Ban, AlertCircle, Lock, RefreshCw, Activity, KeyRound } from 'lucide-react';
import { useTranslation } from '../i18n';
import { api, getAdminToken, setAdminToken } from '../services/api';
import { CustomDesign, Maker, MakerProduct, Order, PlatformSettings } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatMoney } from '../utils/pricing';

type AdminTab =
  | 'overview'
  | 'activity'
  | 'makers'
  | 'customers'
  | 'designs'
  | 'categories'
  | 'moderation'
  | 'orders'
  | 'settings';

interface ActivityEntry {
  id: string;
  type: string;
  actor: string;
  detail: string;
  createdAt: string;
}

export function AdminDashboardPage({ onExitAdmin }: { onExitAdmin?: () => void }) {
  const { t } = useTranslation();
  const [claimed, setClaimed] = useState<boolean | null>(null);
  const [authed, setAuthed] = useState(Boolean(getAdminToken()));
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState<AdminTab>('overview');
  const [refreshing, setRefreshing] = useState(false);

  const [makers, setMakers] = useState<Maker[]>([]);
  const [products, setProducts] = useState<MakerProduct[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customDesigns, setCustomDesigns] = useState<CustomDesign[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [categories, setCategories] = useState<{ id: string; enabled: boolean }[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityEntry[]>([]);
  const [activeSessionsCount, setActiveSessionsCount] = useState(0);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [makerGateUsesEnv, setMakerGateUsesEnv] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);

  const [newGateCode, setNewGateCode] = useState('');
  const [codeSavedNotice, setCodeSavedNotice] = useState(false);
  const [codeError, setCodeError] = useState('');

  useEffect(() => {
    api
      .adminStatus()
      .then((res) => setClaimed(res.claimed))
      .catch(() => setClaimed(true));
    api
      .getSession()
      .then((sess) => {
        if (sess.adminAuthed) setAuthed(true);
      })
      .catch(() => {});
  }, []);

  const loadOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await api.adminOverview();
      setMakers(data.makers);
      setProducts(data.products);
      setOrders(data.orders);
      setCustomDesigns(data.customDesigns || []);
      setCustomers(data.customers);
      setCategories(data.categories);
      setActivityLogs(data.activityLogs || []);
      setActiveSessionsCount(data.activeSessionsCount ?? 0);
      setReviewsCount(data.reviewsCount ?? 0);
      setMakerGateUsesEnv(Boolean(data.makerGateUsesEnv));
      setSettings(data.settings);
    } catch {
      setAuthed(false);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    loadOverview();
    const timer = window.setInterval(loadOverview, 10000);
    return () => window.clearInterval(timer);
  }, [authed, loadOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = claimed ? await api.adminLogin(passcode) : await api.adminClaim(passcode);
      setAdminToken(res.token);
      setAuthed(true);
      setClaimed(true);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const handleAdminLogout = async () => {
    try {
      await api.logout('admin');
    } catch {
      // ignore
    }
    setAdminToken(null);
    setAuthed(false);
    if (onExitAdmin) onExitAdmin();
  };

  const handleSaveGateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError('');
    setCodeSavedNotice(false);
    try {
      await api.adminUpdateSettings({ newMakerAccessCode: newGateCode.trim() });
      setNewGateCode('');
      setCodeSavedNotice(true);
      setTimeout(() => setCodeSavedNotice(false), 2500);
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const formatActivityTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  if (!authed) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-7">
          <div className="w-11 h-11 rounded-xl bg-[#EEEEEA] flex items-center justify-center mb-4">
            <Shield className="w-5 h-5 text-[#A67C52]" />
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#20201E]">
            {claimed === false ? t('admin.claimTitle') : t('admin.authTitle')}
          </h1>
          <p className="mt-2 text-xs text-[#6B675E]">
            {claimed === false ? t('admin.claimDesc') : t('admin.singleAdminNote')}
          </p>

          {authError && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('admin.passcodeLabel')}
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                minLength={4}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
            >
              {claimed === false ? t('admin.claimBtn') : t('admin.loginBtn')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const totalUsers = makers.length + customers.length;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-4xl font-semibold text-[#20201E]">{t('admin.title')}</h1>
          <p className="text-xs text-[#6B675E] mt-1">{t('admin.singleAdminNote')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={loadOverview}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#E2DDD3] hover:border-[#A67C52] text-[#20201E] rounded-xl cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#A67C52] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{t('admin.refresh')}</span>
          </button>
          {(
            [
              'overview',
              'activity',
              'makers',
              'customers',
              'designs',
              'categories',
              'moderation',
              'orders',
              'settings',
            ] as AdminTab[]
          ).map((tb) => (
            <button
              key={tb}
              type="button"
              onClick={() => setTab(tb)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer ${
                tab === tb
                  ? 'bg-[#20201E] text-white'
                  : 'bg-white border border-[#E2DDD3] text-[#5C5850]'
              }`}
            >
              {t(`admin.tabs.${tb}`)}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAdminLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-red-50 text-red-700 rounded-xl cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t('admin.logout')}</span>
          </button>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.stats.totalUsers')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#20201E]">{totalUsers}</div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.stats.activeSessions')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#A67C52]">
                {activeSessionsCount}
              </div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.tabs.makers')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{makers.length}</div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.tabs.customers')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{customers.length}</div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('dashboard.stats.totalProducts')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{products.length}</div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.tabs.designs')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{customDesigns.length}</div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.tabs.orders')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{orders.length}</div>
            </div>
            <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
              <div className="text-xs text-[#6B675E]">{t('admin.stats.reviews')}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{reviewsCount}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#A67C52]" />
                <h2 className="font-sans text-base font-semibold text-[#20201E]">
                  {t('admin.stats.recentActivity')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTab('activity')}
                className="text-xs font-semibold text-[#A67C52] hover:underline cursor-pointer"
              >
                {t('admin.tabs.activity')}
              </button>
            </div>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-[#6B675E]">{t('admin.activityEmpty')}</p>
            ) : (
              <div className="divide-y divide-[#EEEEEA]">
                {activityLogs.slice(0, 10).map((entry) => (
                  <div key={entry.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="inline-block px-2 py-0.5 bg-[#F8F7F3] border border-[#E2DDD3] rounded-md font-semibold text-[#20201E] mr-2">
                        {t(`admin.activityTypes.${entry.type}`)}
                      </span>
                      <span className="font-semibold text-[#20201E]">{entry.actor}</span>
                      {entry.detail && <span className="text-[#5C5850]"> · {entry.detail}</span>}
                    </div>
                    <span className="font-mono text-[11px] text-[#6B675E]">
                      {formatActivityTime(entry.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#A67C52]" />
              <h2 className="font-sans text-base font-semibold text-[#20201E]">
                {t('admin.tabs.activity')}
              </h2>
            </div>
            <span className="font-mono text-xs text-[#6B675E]">{activityLogs.length}</span>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-[#6B675E]">{t('admin.activityEmpty')}</p>
          ) : (
            <div className="divide-y divide-[#EEEEEA]">
              {activityLogs.map((entry) => (
                <div key={entry.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="inline-block px-2 py-0.5 bg-[#F8F7F3] border border-[#E2DDD3] rounded-md font-semibold text-[#20201E] mr-2">
                      {t(`admin.activityTypes.${entry.type}`)}
                    </span>
                    <span className="font-semibold text-[#20201E]">{entry.actor}</span>
                    {entry.detail && <span className="text-[#5C5850]"> · {entry.detail}</span>}
                  </div>
                  <span className="font-mono text-[11px] text-[#6B675E]">
                    {formatActivityTime(entry.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'makers' && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-3">
          {makers.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-4 p-4 border border-[#EEEEEA] rounded-xl"
            >
              <div className="flex items-center gap-3">
                <ImageWithFallback
                  src={m.avatarUrl}
                  alt={m.workshopName}
                  className="w-12 h-12 rounded-xl object-cover"
                />
                <div className="text-xs">
                  <div className="text-sm font-semibold text-[#20201E]">
                    {m.workshopName} {m.isDemo ? `(${t('customerEntry.demoBadge')})` : ''}
                  </div>
                  <div className="text-[#5C5850]">
                    {m.fullName} · {m.city}, {m.country} · {m.phone}
                    {m.email ? ` · ${m.email}` : ''}
                  </div>
                  <div className="text-[#6B675E]">{m.address}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!m.approved && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.adminUpdateMaker(m.id, { approved: true });
                      setMakers((prev) => prev.map((x) => (x.id === m.id ? res.maker : x)));
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#20201E] text-white rounded-lg cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t('admin.approve')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.adminUpdateMaker(m.id, { suspended: !m.suspended });
                    setMakers((prev) => prev.map((x) => (x.id === m.id ? res.maker : x)));
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                    m.suspended ? 'bg-[#EEEEEA] text-[#20201E]' : 'bg-red-50 text-red-700'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  {m.suspended ? t('admin.unsuspend') : t('admin.suspend')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'customers' && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EEEEEA] text-[#6B675E]">
              <tr>
                <th className="py-2 pr-4">{t('checkout.fullName')}</th>
                <th className="py-2 pr-4">{t('checkout.phone')}</th>
                <th className="py-2 pr-4">{t('checkout.city')}</th>
                <th className="py-2 pr-4">{t('checkout.address')}</th>
                <th className="py-2">{t('admin.tabs.orders')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEA]">
              {customers.map((c) => (
                <tr key={c.phone + c.name}>
                  <td className="py-3 pr-4 font-semibold">{c.name}</td>
                  <td className="py-3 pr-4 font-mono">{c.phone}</td>
                  <td className="py-3 pr-4">
                    {c.city}, {c.country}
                  </td>
                  <td className="py-3 pr-4 text-[#5C5850]">{c.address || '—'}</td>
                  <td className="py-3 font-mono">{c.ordersCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'designs' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {customDesigns.map((d) => (
            <div key={d.id} className="bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden">
              <div className="aspect-[4/3] bg-[#F2EFE9]">
                <ImageWithFallback
                  src={d.previewDataUrl}
                  alt={d.title}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="p-4 text-xs space-y-1">
                <div className="font-semibold text-[#20201E] truncate">{d.title}</div>
                <div className="text-[#6B675E]">{d.makerName}</div>
                <div className="font-mono text-[#5C5850]">
                  {d.config.widthCm} × {d.config.heightCm} × {d.config.depthCm} cm
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'categories' && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {categories.map((cat) => (
            <label
              key={cat.id}
              className="flex items-center justify-between p-3 border border-[#E2DDD3] rounded-xl text-xs font-medium cursor-pointer"
            >
              <span>{t(`categories.${cat.id}`)}</span>
              <input
                type="checkbox"
                checked={cat.enabled}
                onChange={async (e) => {
                  const next = categories.map((c) =>
                    c.id === cat.id ? { ...c, enabled: e.target.checked } : c
                  );
                  setCategories(next);
                  await api.adminUpdateCategories(next);
                }}
                className="w-4 h-4 accent-[#A67C52]"
              />
            </label>
          ))}
        </div>
      )}

      {tab === 'moderation' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <div key={p.id} className="bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden">
              <div className="aspect-[4/3] bg-[#EEEEEA]">
                <ImageWithFallback src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-4 text-xs">
                <div className="font-semibold text-[#20201E] truncate">{p.name}</div>
                <div className="text-[#6B675E] mb-3">{p.makerName}</div>
                <button
                  type="button"
                  onClick={async () => {
                    const nextState = p.moderated === 'flagged' ? 'approved' : 'flagged';
                    const res = await api.adminModerateProduct(p.id, nextState);
                    setProducts((prev) => prev.map((x) => (x.id === p.id ? res.product : x)));
                  }}
                  className={`w-full py-2 font-semibold rounded-lg cursor-pointer ${
                    p.moderated === 'flagged'
                      ? 'bg-[#20201E] text-white'
                      : 'bg-red-50 text-red-700'
                  }`}
                >
                  {p.moderated === 'flagged' ? t('admin.approvePhoto') : t('admin.flagPhoto')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-3">
          {orders.map((o) => (
            <div
              key={o.id}
              className="p-4 border border-[#EEEEEA] rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <span className="font-mono font-bold text-[#20201E]">{o.orderNumber}</span> ·{' '}
                <span>{o.makerName}</span> → <span>{o.customerFullName}</span> ({o.customerPhone})
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-semibold">
                  {formatMoney(o.confirmedPrice ?? o.estimatedTotal, o.currency)}
                </span>
                <span className="px-2.5 py-1 bg-[#EEEEEA] rounded-lg">
                  {t(`tracking.statuses.${o.status}`)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'settings' && settings && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-6 max-w-2xl">
          <label className="flex items-center justify-between text-xs font-medium cursor-pointer">
            <span>Require manual admin approval for new makers</span>
            <input
              type="checkbox"
              checked={settings.requireMakerApproval}
              onChange={async (e) => {
                const res = await api.adminUpdateSettings({
                  requireMakerApproval: e.target.checked,
                });
                setSettings((s) => (s ? { ...s, ...res.settings } : s));
              }}
              className="w-4 h-4 accent-[#A67C52]"
            />
          </label>

          {!makerGateUsesEnv && (
            <form onSubmit={handleSaveGateCode} className="pt-4 border-t border-[#EEEEEA] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#20201E]">
                <KeyRound className="w-4 h-4 text-[#A67C52]" />
                <span>{t('admin.makerGateCodeLabel')}</span>
              </div>
              <p className="text-xs text-[#6B675E]">{t('admin.makerGateCodeHint')}</p>
              {codeError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {codeError}
                </div>
              )}
              {codeSavedNotice && (
                <div className="text-xs text-[#20201E] bg-[#D8C3A5]/40 rounded-lg p-2.5">
                  {t('admin.codeUpdated')}
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={newGateCode}
                  onChange={(e) => setNewGateCode(e.target.value)}
                  minLength={4}
                  required
                  placeholder={t('makerGate.codeLabel')}
                  className="flex-1 px-3.5 py-2 text-xs bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {t('admin.saveCodeBtn')}
                </button>
              </div>
            </form>
          )}

          <div className="p-4 bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl text-xs text-[#5C5850] space-y-2">
            <div className="font-semibold text-[#20201E]">
              {t('dashboard.settings.firebaseNoticeTitle')}
            </div>
            <p>{t('dashboard.settings.firebaseNotConnected')}</p>
            <div className="font-mono text-[11px] text-[#20201E] pt-1">
              Required environment variables: {settings.firebaseRequiredKeys.join(', ')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
