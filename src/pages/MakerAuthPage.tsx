import React, { useState } from 'react';
import { Upload, AlertCircle, ArrowLeft, ExternalLink, Info } from 'lucide-react';
import { useTranslation } from '../i18n';
import { api, setMakerToken } from '../services/api';
import { Maker } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';

interface MakerAuthPageProps {
  onSuccess: (maker: Maker) => void;
  onBack?: () => void;
  defaultMode?: 'login' | 'register';
  cookieBlockedHint?: boolean;
}

export function MakerAuthPage({
  onSuccess,
  onBack,
  defaultMode = 'register',
  cookieBlockedHint = false,
}: MakerAuthPageProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [duplicateConflict, setDuplicateConflict] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [workshopName, setWorkshopName] = useState('');
  const [country, setCountry] = useState('Uzbekistan');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [password, setPassword] = useState('');

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be smaller than 4 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setDuplicateConflict(false);
    setLoading(true);
    try {
      const res = await api.loginMaker(identifier, loginPassword);
      setMakerToken(res.token);
      onSuccess(res.maker);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('makerAuth.invalidCredentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setDuplicateConflict(false);
    setLoading(true);
    try {
      const res = await api.registerMaker({
        fullName,
        phone,
        email,
        workshopName,
        country,
        city,
        address,
        avatarDataUrl,
        password,
      });
      setMakerToken(res.token);
      onSuccess(res.maker);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common.error');
      if (msg.toLowerCase().includes('already exists')) {
        setDuplicateConflict(true);
        setError(t('makerAuth.alreadyRegistered'));
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-12">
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
        {/* Segmented Tab */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#EEEEEA] rounded-xl mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setDuplicateConflict(false);
            }}
            className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
            }`}
          >
            {t('makerAuth.registerTab')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setDuplicateConflict(false);
            }}
            className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
            }`}
          >
            {t('makerAuth.loginTab')}
          </button>
        </div>

        {cookieBlockedHint && (
          <div className="mb-5 p-3.5 bg-[#F8F7F3] border border-[#D8C3A5] rounded-xl text-xs text-[#20201E] space-y-2">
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
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            {duplicateConflict && mode === 'register' && (
              <button
                type="button"
                onClick={() => {
                  setIdentifier(phone.trim() || email.trim());
                  setMode('login');
                  setError('');
                  setDuplicateConflict(false);
                }}
                className="inline-flex items-center px-3 py-1.5 bg-[#20201E] text-white font-semibold rounded-lg cursor-pointer"
              >
                {t('makerAuth.switchToLogin')}
              </button>
            )}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <h1 className="font-editorial text-3xl font-semibold text-[#20201E] mb-2">
              {t('makerAuth.loginTitle')}
            </h1>
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('makerAuth.loginIdentifier')}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                placeholder="+998 90 123 45 67"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('makerAuth.password')}
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
            >
              {loading ? t('makerAuth.submitting') : t('makerAuth.loginBtn')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <h1 className="font-editorial text-3xl font-semibold text-[#20201E] mb-2">
              {t('makerAuth.registerTitle')}
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('makerAuth.fullName')} *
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
                  {t('makerAuth.phone')} *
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
                  {t('makerAuth.workshopName')} *
                </label>
                <input
                  type="text"
                  value={workshopName}
                  onChange={(e) => setWorkshopName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('makerAuth.emailOptional')}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('makerAuth.country')} *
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
                  {t('makerAuth.city')} *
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
                {t('makerAuth.address')} *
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
              <label className="block text-xs font-medium text-[#20201E] mb-1.5">
                {t('makerAuth.profilePhoto')}
              </label>
              <div className="flex items-center gap-4">
                {avatarDataUrl && (
                  <ImageWithFallback
                    src={avatarDataUrl}
                    alt="Preview"
                    className="w-14 h-14 rounded-xl object-cover border border-[#E2DDD3]"
                  />
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 text-[#20201E] rounded-xl cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-[#A67C52]" />
                  <span>{t('makerAuth.uploadPhoto')}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('makerAuth.password')} *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={4}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
            >
              {loading ? t('makerAuth.submitting') : t('makerAuth.registerBtn')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
