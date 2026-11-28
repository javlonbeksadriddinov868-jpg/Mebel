import React, { useState } from 'react';
import { ShoppingBag, Globe, Menu, X, User, LogOut } from 'lucide-react';
import { LANGUAGE_OPTIONS, useTranslation } from '../i18n';
import { CustomerProfile, Maker } from '../types/woodcraft';

export type AppRoute =
  | 'welcome'
  | 'customer_auth'
  | 'customer_search'
  | 'storefront'
  | 'builder'
  | 'saved_designs'
  | 'cart'
  | 'checkout'
  | 'confirmation'
  | 'tracking'
  | 'maker_auth'
  | 'maker_dashboard'
  | 'admin';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  cartCount: number;
  selectedMaker: Maker | null;
  loggedInMaker: Maker | null;
  loggedInCustomer: CustomerProfile | null;
  onLogoutRole: () => void;
}

export function Navbar({
  route,
  onNavigate,
  cartCount,
  selectedMaker,
  loggedInMaker,
  loggedInCustomer,
  onLogoutRole,
}: NavbarProps) {
  const { lang, setLang, t } = useTranslation();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentLang = LANGUAGE_OPTIONS.find((l) => l.code === lang) ?? LANGUAGE_OPTIONS[1];
  const isCustomerView =
    !loggedInMaker && !['welcome', 'maker_auth', 'maker_dashboard', 'admin'].includes(route);
  const hasSession = Boolean(loggedInMaker || loggedInCustomer || isCustomerView);

  const navItems: { label: string; target: AppRoute; active: boolean }[] = loggedInMaker
    ? [
        {
          label: t('nav.makerPortal'),
          target: 'maker_dashboard',
          active: route === 'maker_dashboard',
        },
      ]
    : isCustomerView || loggedInCustomer
      ? [
          {
            label: t('nav.findMaker'),
            target: 'customer_search',
            active: route === 'customer_search' || route === 'storefront',
          },
          {
            label: t('nav.builder'),
            target: selectedMaker ? 'builder' : 'customer_search',
            active: route === 'builder',
          },
          {
            label: t('nav.savedDesigns'),
            target: 'saved_designs',
            active: route === 'saved_designs',
          },
          {
            label: t('nav.trackOrder'),
            target: 'tracking',
            active: route === 'tracking',
          },
        ]
      : [];

  return (
    <header className="sticky top-0 z-40 bg-[#F8F7F3]/95 border-b border-[#E5E0D5]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() =>
            onNavigate(
              loggedInMaker
                ? 'maker_dashboard'
                : isCustomerView || loggedInCustomer
                  ? 'customer_search'
                  : 'welcome'
            )
          }
          className="font-editorial text-2xl font-semibold tracking-tight text-[#20201E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          WOODCRAFT
        </button>

        {/* Zone 2: Single-line Role-Appropriate Nav Links */}
        {navItems.length > 0 && (
          <nav className="hidden lg:flex items-center gap-7">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.target)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                  item.active
                    ? 'text-[#20201E] border-b-2 border-[#A67C52]'
                    : 'text-[#5C5850] hover:text-[#20201E]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        {/* Zone 3: Language + Profile / Cart / Sign Out */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#20201E] bg-white border border-[#E2DDD3] rounded-lg hover:border-[#A67C52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={t('nav.language')}
            >
              <Globe className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>{currentLang.flag}</span>
              <span className="hidden sm:inline">{currentLang.label}</span>
            </button>
            {langMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-40 bg-white border border-[#E2DDD3] rounded-xl shadow-lg py-1 z-50">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      setLang(opt.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                      opt.code === lang
                        ? 'bg-[#F8F7F3] font-semibold text-[#20201E]'
                        : 'text-[#5C5850] hover:bg-[#F8F7F3]'
                    }`}
                  >
                    <span>{opt.flag}</span>
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {loggedInCustomer && (
            <button
              type="button"
              onClick={() => onNavigate('customer_auth')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#E2DDD3] hover:border-[#A67C52] text-[#20201E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#A67C52]" />
              <span className="max-w-[120px] truncate">{loggedInCustomer.fullName}</span>
            </button>
          )}

          {(isCustomerView || loggedInCustomer) && (
            <button
              type="button"
              onClick={() => onNavigate('cart')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#20201E] text-white rounded-lg hover:bg-[#363632] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t('nav.cart')}</span>
              {cartCount > 0 && (
                <span className="tabular-nums font-mono text-[11px] bg-[#B58A5A] text-white px-1.5 py-0.5 rounded">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {hasSession && (
            <button
              type="button"
              onClick={onLogoutRole}
              title={t('nav.signOut')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5C5850] hover:text-[#20201E] bg-white border border-[#E2DDD3] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('nav.signOut')}</span>
            </button>
          )}

          {navItems.length > 0 && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 text-[#20201E] rounded-lg hover:bg-[#EEEEEA]"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && navItems.length > 0 && (
        <div className="lg:hidden bg-white border-t border-[#E5E0D5] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                onNavigate(item.target);
                setMobileMenuOpen(false);
              }}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                item.active ? 'bg-[#F8F7F3] text-[#20201E]' : 'text-[#5C5850]'
              }`}
            >
              {item.label}
            </button>
          ))}
          {loggedInCustomer && (
            <button
              type="button"
              onClick={() => {
                onNavigate('customer_auth');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C5850]"
            >
              {loggedInCustomer.fullName}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
