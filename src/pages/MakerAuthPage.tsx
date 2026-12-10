import React, { useEffect, useState } from 'react';
import { Upload, AlertCircle, ArrowLeft, ExternalLink, Info, KeyRound } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  api,
  getMakerGateToken,
  setMakerGateToken,
  setMakerToken,
} from '../services/api';
import { Maker } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';

interface MakerAuthPageProps {
  onSuccess: (maker: Maker) => void;
  onBack?: () => void;
  defaultMode?: 'login' | 'register';
  cookieBlockedHint?: boolean;
  initialWorkshopOrName?: string;
}

async function compressAvatarFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file'));
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });

  // Resize & compress large phone camera photos cleanly to <= 800px JPEG
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 800;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      resolve(file.size <= 4 * 1024 * 1024 ? dataUrl : '');
    };
    img.src = dataUrl;
  });
}

export function MakerAuthPage({
  onSuccess,
  onBack,
  defaultMode = 'register',
  cookieBlockedHint = false,
  initialWorkshopOrName = '',
}: MakerAuthPageProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [loading, setLoading] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  const [duplicateConflict, setDuplicateConflict] = useState(false);

  // Maker Registration Access Gate state
  const [gateChecked, setGateChecked] = useState(false);
  const [gateConfigured, setGateConfigured] = useState(true);
  const [gateUnlocked, setGateUnlocked] = useState(Boolean(getMakerGateToken()));
  const [gateCode, setGateCode] = useState('');
  const [gateSubmitting, setGateSubmitting] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState(initialWorkshopOrName);
  const [loginPassword, setLoginPassword] = useState('');

  // Registration state
  const [fullName, setFullName] = useState(initialWorkshopOrName);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [workshopName, setWorkshopName] = useState(initialWorkshopOrName);
  const [country, setCountry] = useState('Uzbekistan');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getMakerGateStatus()
      .then((res) => {
        if (!active) return;
        setGateConfigured(res.configured);
        setGateUnlocked(res.unlocked || Boolean(getMakerGateToken()));
      })
      .catch(() => {
        if (!active) return;
        setGateConfigured(true);
      })
      .finally(() => {
        if (active) setGateChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setGateSubmitting(true);
    try {
      const res = gateConfigured
        ? await api.verifyMakerGate(gateCode.trim())
        : await api.claimMakerGate(gateCode.trim());
      setMakerGateToken(res.gateToken);
      setGateConfigured(true);
      setGateUnlocked(true);
      setGateCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('makerGate.wrongCode'));
    } finally {
      setGateSubmitting(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressAvatarFile(file);
      if (compressed) {
        setAvatarDataUrl(compressed);
      } else {
        setError('Image must be smaller than 4 MB');
      }
    } catch {
      setError(t('common.error'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setDuplicateConflict(false);
    setLoading(true);
    try {
      const res = await api.loginMaker(identifier.trim(), loginPassword);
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

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t('makerAuth.invalidEmail'));
      return;
    }

    setLoading(true);
    try {
      const res = await api.registerMaker({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: trimmedEmail,
        workshopName: workshopName.trim(),
        country: country.trim() || 'Uzbekistan',
        city: city.trim(),
        address: address.trim(),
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
      } else if (msg.toLowerCase().includes('access code')) {
        setMakerGateToken(null);
        setGateUnlocked(false);
        setError(msg);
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
                  setIdentifier(email.trim() || phone.trim());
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
                placeholder="Javlonbek, Mebel, +998 90 123 45 67"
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
        ) : !gateChecked ? (
          <div className="py-12 text-center text-xs text-[#6B675E]">{t('common.loading')}</div>
        ) : !gateUnlocked ? (
          <form onSubmit={handleGateSubmit} className="space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#EEEEEA] flex items-center justify-center mb-2">
              <KeyRound className="w-5 h-5 text-[#A67C52]" />
            </div>
            <h1 className="font-editorial text-3xl font-semibold text-[#20201E]">
              {gateConfigured ? t('makerGate.title') : t('makerGate.claimTitle')}
            </h1>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              {gateConfigured ? t('makerGate.desc') : t('makerGate.claimDesc')}
            </p>
            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('makerGate.codeLabel')} *
              </label>
              <input
                type="password"
                value={gateCode}
                onChange={(e) => setGateCode(e.target.value)}
                minLength={4}
                required
                autoFocus
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>
            <button
              type="submit"
              disabled={gateSubmitting}
              className="w-full py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {gateSubmitting
                ? t('makerAuth.submitting')
                : gateConfigured
                  ? t('makerGate.unlockBtn')
                  : t('makerGate.claimBtn')}
            </button>
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="text-xs font-medium text-[#A67C52] hover:underline cursor-pointer"
              >
                {t('makerGate.alreadyHaveAccount')}
              </button>
            </div>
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
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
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
                  {t('makerAuth.emailRequired')} *
                </label>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('makerAuth.country')}
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('makerAuth.city')}
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#20201E] mb-1">
                {t('makerAuth.address')}
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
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
                  <span>{photoBusy ? t('makerAuth.photoProcessing') : t('makerAuth.uploadPhoto')}</span>
                  <input
                    type="file"
                    accept="image/*"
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
                placeholder={t('makerAuth.passwordHint')}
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
