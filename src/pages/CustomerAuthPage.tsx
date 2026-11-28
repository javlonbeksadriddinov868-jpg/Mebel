import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, UserCheck, Info, ExternalLink } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  api,
  getOrCreateCustomerKey,
  setCustomerKey,
  setCustomerToken,
} from '../services/api';
import { CustomerProfile } from '../types/woodcraft';

interface CustomerAuthPageProps {
  existingCustomer?: CustomerProfile | null;
  onSuccess: (customer: CustomerProfile) => void;
  onBack?: () => void;
  defaultMode?: 'login' | 'register';
  cookieBlockedHint?: boolean;
}

export function CustomerAuthPage({
  existingCustomer,
  onSuccess,
  onBack,
  defaultMode = 'register',
  cookieBlockedHint = false,
}: CustomerAuthPageProps) {
  const { t } = useTranslation();
  const isEditing = Boolean(existingCustomer);

  const [mode, setMode] = useState<'register' | 'login'>(defaultMode);
  const [fullName, setFullName] = useState(existingCustomer?.fullName ?? '');
  const [phone, setPhone] = useState(existingCustomer?.phone ?? '');
  const [country, setCountry] = useState(existingCustomer?.country ?? 'Uzbekistan');
  const [city, setCity] = useState(existingCustomer?.city ?? '');
  const [address, setAddress] = useState(existingCustomer?.address ?? '');

  const [loginPhone, setLoginPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isEditing) {
        const res = await api.updateCustomerMe({
          fullName: fullName.trim(),
          phone: phone.trim(),
          country: country.trim(),
          city: city.trim(),
          address: address.trim(),
        });
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 1800);
        onSuccess(res.customer);
      } else {
        const res = await api.registerCustomer({
          fullName: fullName.trim(),
          phone: phone.trim(),
          country: country.trim(),
          city: city.trim(),
          address: address.trim(),
          customerKey: getOrCreateCustomerKey(),
        });
        setCustomerToken(res.token);
        setCustomerKey(res.customer.customerKey);
        onSuccess(res.customer);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.loginCustomerByPhone(loginPhone.trim());
      setCustomerToken(res.token);
      setCustomerKey(res.customer.customerKey);
      onSuccess(res.customer);
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes('not found')
          ? t('customerAuth.phoneNotFound')
          : err instanceof Error
            ? err.message
            : t('customerAuth.phoneNotFound')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-8 py-12">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5850] hover:text-[#20201E] mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('common.back')}</span>
        </button>
      )}

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8">
        {!isEditing && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EEEEEA] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
              }`}
            >
              {t('customerAuth.registerTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
              }`}
            >
              {t('customerAuth.loginTab')}
            </button>
          </div>
        )}

        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#EEEEEA] flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5 text-[#A67C52]" />
          </div>
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-[#20201E]">
              {t('customerAuth.title')}
            </h1>
            <p className="mt-1 text-xs text-[#5C5850] leading-relaxed">
              {mode === 'login' && !isEditing
                ? t('customerAuth.loginSubtitle')
                : t('customerAuth.subtitle')}
            </p>
          </div>
        </div>

        {cookieBlockedHint && !isEditing && (
          <div className="mb-4 p-3.5 bg-[#F8F7F3] border border-[#D8C3A5] rounded-xl text-xs text-[#20201E] space-y-2">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-[#A67C52] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{t('makerAuth.iframeCookieHint')}</span>
            </div>
            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#20201E] text-white font-semibold rounded-lg"
            >
              <span>{t('makerAuth.openNewTab')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {savedBanner && (
          <div className="mb-4 p-3.5 bg-[#D8C3A5]/30 border border-[#A67C52]/40 rounded-xl text-xs text-[#20201E] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#A67C52] shrink-0" />
            <span>{t('customerAuth.profileUpdated')}</span>
          </div>
        )}

        {mode === 'login' && !isEditing ? (
          <form onSubmit={handlePhoneLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('customerAuth.phone')} *
              </label>
              <input
                type="tel"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                required
                placeholder="+998 90 123 45 67"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
            >
              {loading ? t('common.loading') : t('customerAuth.loginBtn')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('customerAuth.fullName')} *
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
                  {t('customerAuth.phone')} *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  placeholder="+998 90 123 45 67"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('customerAuth.country')} *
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
                  {t('customerAuth.city')} *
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
                {t('customerAuth.address')} *
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
            >
              {loading ? t('common.loading') : t('customerAuth.saveBtn')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
