import React from 'react';
import { Hammer, Compass, ArrowRight, Lock } from 'lucide-react';
import { useTranslation } from '../i18n';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AppRoute } from '../components/Navbar';

interface WelcomePageProps {
  onSelectMakerRole: () => void;
  onSelectCustomerRole: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function WelcomePage({
  onSelectMakerRole,
  onSelectCustomerRole,
  onNavigate,
}: WelcomePageProps) {
  const { t } = useTranslation();

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col justify-between bg-[#F8F7F3]">
      <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-8 py-8 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Column: Welcome & Two-Role Selection (Usta & Mijoz only) */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wider uppercase text-[#A67C52] mb-3">
              {t('brand.tagline')}
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#20201E] leading-[1.08] text-balance">
              {t('welcome.headline')}
            </h1>
            <p className="mt-4 text-base text-[#5C5850] leading-relaxed max-w-xl">
              {t('welcome.subtitle')}
            </p>

            <div className="mt-8">
              <p className="text-sm font-semibold text-[#20201E] mb-4">{t('welcome.question')}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Option 1: Furniture Maker (Usta) */}
                <button
                  type="button"
                  onClick={onSelectMakerRole}
                  className="group text-left bg-white border border-[#E2DDD3] hover:border-[#A67C52] rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between min-h-[196px]"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#EEEEEA] group-hover:bg-[#D8C3A5]/45 flex items-center justify-center text-[#20201E] transition-colors mb-4">
                      <Hammer className="w-5 h-5 text-[#A67C52]" />
                    </div>
                    <h2 className="font-sans text-base font-bold text-[#20201E] tracking-tight">
                      {t('welcome.makerOption')}
                    </h2>
                    <p className="mt-2 text-xs text-[#6B675E] leading-relaxed">
                      {t('welcome.makerDesc')}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A67C52]">
                    <span>{t('nav.makerPortal')}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Option 2: Customer (Mijoz) */}
                <button
                  type="button"
                  onClick={onSelectCustomerRole}
                  className="group text-left bg-[#20201E] text-white border border-[#20201E] hover:bg-[#2F2F2C] rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between min-h-[196px]"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center mb-4">
                      <Compass className="w-5 h-5 text-[#D8C3A5]" />
                    </div>
                    <h2 className="font-sans text-base font-bold text-white tracking-tight">
                      {t('welcome.customerOption')}
                    </h2>
                    <p className="mt-2 text-xs text-[#D8C3A5]/90 leading-relaxed">
                      {t('welcome.customerDesc')}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D8C3A5]">
                    <span>{t('nav.findMaker')}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Editorial Architectural Studio Showcase */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full rounded-2xl overflow-hidden border border-[#E2DDD3] bg-[#EEEEEA] min-h-[340px] lg:min-h-[540px]">
              <ImageWithFallback
                src="/src/assets/images/hero_workshop_craft_1795686316158.jpg"
                alt="WOODCRAFT Bespoke Architectural Wardrobe"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 sm:p-8 text-white">
                <p className="text-xs font-medium text-[#D8C3A5]">{t('brand.subTagline')}</p>
                <p className="text-sm text-white/90 mt-1 max-w-md">{t('welcome.demoNotice')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Footer */}
      <footer className="border-t border-[#E5E0D5] py-4 px-4 sm:px-8">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B675E]">
          <span>WOODCRAFT · {t('brand.tagline')}</span>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">{t('brand.subTagline')}</span>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E2DDD3] hover:border-[#A67C52] text-[#5C5850] hover:text-[#20201E] rounded-lg transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>{t('nav.admin')}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
