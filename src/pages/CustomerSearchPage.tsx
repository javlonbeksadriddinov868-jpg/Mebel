import React, { useState, useEffect } from 'react';
import { Search, MapPin, Star, ArrowRight, AlertCircle, Hammer } from 'lucide-react';
import { useTranslation } from '../i18n';
import { api } from '../services/api';
import { Maker } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';

interface CustomerSearchPageProps {
  onSelectMaker: (maker: Maker) => void;
  onOpenMakerAuth?: (prefill?: string) => void;
}

export function CustomerSearchPage({ onSelectMaker, onOpenMakerAuth }: CustomerSearchPageProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Maker[]>([]);
  const [sampleNames, setSampleNames] = useState<string[]>([]);
  const [directory, setDirectory] = useState<
    { id: string; workshopName: string; fullName: string; city: string; country: string }[]
  >([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const refreshSamples = () => {
      api
        .searchMakers('')
        .then((res) => {
          setSampleNames(res.sampleNames);
          if (Array.isArray(res.directory)) {
            setDirectory(res.directory);
          }
        })
        .catch(() => {});
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refreshSamples();
    };
    refreshSamples();
    const interval = window.setInterval(refreshSamples, 5000);
    window.addEventListener('focus', refreshSamples);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshSamples);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const runSearch = async (searchText: string) => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      setResults([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.searchMakers(trimmed);
      setResults(res.makers);
      setSampleNames(res.sampleNames);
      if (Array.isArray(res.directory)) {
        setDirectory(res.directory);
      }
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearched(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      api
        .searchMakers(trimmed)
        .then((res) => {
          if (!active) return;
          setResults(res.makers);
          setSampleNames(res.sampleNames);
          if (Array.isArray(res.directory)) {
            setDirectory(res.directory);
          }
          setSearched(true);
          setError('');
        })
        .catch(() => {});
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#20201E] text-balance">
          {t('customerEntry.title')}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#5C5850]">
          {t('customerEntry.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 bg-white border border-[#E2DDD3] rounded-2xl p-5 sm:p-6">
        <label htmlFor="maker-search-input" className="block text-xs font-semibold text-[#20201E] mb-2">
          {t('customerEntry.inputLabel')}
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A67C52] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="maker-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('customerEntry.inputPlaceholder')}
              className="w-full pl-10 pr-4 py-3 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52] text-[#20201E]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 text-sm font-semibold bg-[#20201E] text-white rounded-xl hover:bg-[#363632] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {loading ? t('customerEntry.searching') : t('customerEntry.searchBtn')}
          </button>
        </div>

        {(directory.length > 0 || sampleNames.length > 0) && (
          <div className="mt-4 pt-4 border-t border-[#EEEEEA] flex flex-wrap items-center gap-2 text-xs text-[#6B675E]">
            <span>{t('customerEntry.trySamples')}</span>
            {directory.length > 0
              ? directory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setQuery(item.workshopName);
                      runSearch(item.workshopName);
                    }}
                    className="px-2.5 py-1 bg-[#F8F7F3] hover:bg-[#D8C3A5]/40 text-[#20201E] rounded-lg border border-[#E2DDD3] transition-colors cursor-pointer"
                  >
                    {item.workshopName}
                    {item.city ? ` · ${item.city}` : ''}
                  </button>
                ))
              : sampleNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setQuery(name);
                      runSearch(name);
                    }}
                    className="px-2.5 py-1 bg-[#F8F7F3] hover:bg-[#D8C3A5]/40 text-[#20201E] rounded-lg border border-[#E2DDD3] transition-colors cursor-pointer"
                  >
                    {name}
                  </button>
                ))}
          </div>
        )}
        {onOpenMakerAuth && (
          <div className="mt-4 pt-4 border-t border-[#EEEEEA] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#6B675E]">{t('customerEntry.areYouMaker')}</span>
            <button
              type="button"
              onClick={() => onOpenMakerAuth(query.trim() || undefined)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-semibold text-[#20201E] bg-[#EEEEEA] hover:bg-[#D8C3A5]/50 rounded-lg transition-colors cursor-pointer"
            >
              <Hammer className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>{t('customerEntry.openMakerAccount')}</span>
            </button>
          </div>
        )}
      </form>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {searched && !loading && results.length === 0 && (
        <div className="mt-8 bg-white border border-[#E2DDD3] rounded-2xl p-8 text-center">
          <h2 className="font-sans text-lg font-semibold text-[#20201E]">
            {t('customerEntry.notFoundTitle')}
          </h2>
          <p className="mt-2 text-sm text-[#6B675E] max-w-md mx-auto">
            {t('customerEntry.notFoundDesc')}
          </p>
          {onOpenMakerAuth && (
            <div className="mt-5 pt-5 border-t border-[#EEEEEA] max-w-md mx-auto">
              <p className="text-xs text-[#5C5850] mb-3">{t('customerEntry.createMakerHint')}</p>
              <button
                type="button"
                onClick={() => onOpenMakerAuth(query.trim() || undefined)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
              >
                <Hammer className="w-4 h-4 text-[#D8C3A5]" />
                <span>{t('customerEntry.openMakerAccount')}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="mt-8 space-y-4">
          {results.map((maker) => (
            <div
              key={maker.id}
              className="bg-white border border-[#E2DDD3] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 hover:border-[#A67C52] transition-colors"
            >
              <div className="flex items-start gap-4">
                <ImageWithFallback
                  src={maker.avatarUrl}
                  alt={maker.workshopName}
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#E2DDD3]"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B675E] mb-1">
                    <span>{t('customerEntry.verified')}</span>
                    {maker.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#A67C52]">{t('customerEntry.demoBadge')}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[#B58A5A] fill-[#B58A5A]" />
                      {maker.rating.toFixed(1)} ({maker.reviewCount})
                    </span>
                  </div>
                  <h2 className="text-xl font-semibold text-[#20201E]">{maker.workshopName}</h2>
                  <p className="text-sm text-[#5C5850]">
                    {maker.fullName} ·{' '}
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#A67C52]" />
                      {maker.city}, {maker.country}
                    </span>
                  </p>
                  {maker.bio && (
                    <p className="mt-2 text-xs text-[#6B675E] max-w-xl line-clamp-2">{maker.bio}</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectMaker(maker)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#20201E] text-white rounded-xl hover:bg-[#363632] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t('customerEntry.visitWorkshop')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
