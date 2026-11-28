import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Phone,
  Star,
  Box,
  ArrowLeft,
  ShoppingBag,
  X,
  Check,
  Clock,
  Truck,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import { api } from '../services/api';
import { Maker, MakerProduct, MaterialOption, PatternOption, Review } from '../types/woodcraft';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { formatMoney } from '../utils/pricing';
import { READY_MADE_CATEGORIES } from '../data/catalogPresets';

interface MakerStorefrontPageProps {
  maker: Maker;
  onBackToSearch: () => void;
  onLaunchBuilder: (maker: Maker, customMaterials: MaterialOption[], customPatterns: PatternOption[]) => void;
  onAddProductToCart: (product: MakerProduct, maker: Maker) => void;
}

export function MakerStorefrontPage({
  maker,
  onBackToSearch,
  onLaunchBuilder,
  onAddProductToCart,
}: MakerStorefrontPageProps) {
  const { t } = useTranslation();
  const [fullMaker, setFullMaker] = useState<Maker>(maker);
  const [products, setProducts] = useState<MakerProduct[]>([]);
  const [makerMaterials, setMakerMaterials] = useState<MaterialOption[]>([]);
  const [makerPatterns, setMakerPatterns] = useState<PatternOption[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [detailProduct, setDetailProduct] = useState<MakerProduct | null>(null);
  const [detailPhotoIdx, setDetailPhotoIdx] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  // Review form
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getMakerCatalog(maker.id)
      .then((res) => {
        setFullMaker(res.maker);
        setProducts(res.products);
        setMakerMaterials(res.materials);
        setMakerPatterns(res.patterns);
        setReviews(res.reviews);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [maker.id]);

  const filteredProducts =
    selectedCategory === 'all'
      ? products
      : products.filter((p) => p.category === selectedCategory);

  const handleAdd = (p: MakerProduct) => {
    onAddProductToCart(p, fullMaker);
    setAddedId(p.id);
    setTimeout(() => setAddedId(null), 1600);
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) return;
    setRevSubmitting(true);
    try {
      const res = await api.postReview({
        makerId: fullMaker.id,
        customerName: revName.trim(),
        rating: revRating,
        comment: revComment.trim(),
      });
      setReviews((prev) => [res.review, ...prev]);
      setFullMaker((m) => ({ ...m, rating: res.rating, reviewCount: res.reviewCount }));
      setRevName('');
      setRevComment('');
    } catch {
      // ignore
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8">
      <button
        type="button"
        onClick={onBackToSearch}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5850] hover:text-[#20201E] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{t('storefront.backToSearch')}</span>
      </button>

      {/* Maker Profile Header + Custom 3D CTA Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2DDD3] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row items-start gap-5">
            <ImageWithFallback
              src={fullMaker.avatarUrl}
              alt={fullMaker.workshopName}
              className="w-20 h-20 rounded-2xl object-cover border border-[#E2DDD3] shrink-0"
            />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B675E] mb-1">
                <span>{fullMaker.fullName}</span>
                {fullMaker.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#A67C52]">{t('customerEntry.demoBadge')}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star className="w-3.5 h-3.5 text-[#B58A5A] fill-[#B58A5A]" />
                  {fullMaker.rating.toFixed(1)} ({fullMaker.reviewCount})
                </span>
              </div>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#20201E]">
                {fullMaker.workshopName}
              </h1>
              <p className="mt-1.5 text-sm text-[#5C5850] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#A67C52] shrink-0" />
                <span>
                  {fullMaker.address}, {fullMaker.city}, {fullMaker.country}
                </span>
              </p>
              {fullMaker.bio && (
                <p className="mt-3 text-sm text-[#5C5850] leading-relaxed">{fullMaker.bio}</p>
              )}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#EEEEEA] flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-[#20201E]">
              <Phone className="w-4 h-4 text-[#A67C52]" />
              <span className="font-medium">{t('storefront.publicPhone')}:</span>
              {fullMaker.showPhonePublicly && fullMaker.phone ? (
                <span className="font-mono tabular-nums font-semibold">{fullMaker.phone}</span>
              ) : (
                <span className="text-[#6B675E]">{t('storefront.phoneHidden')}</span>
              )}
            </div>
          </div>
        </div>

        {/* Flagship 3D Configurator Launch Card */}
        <div className="lg:col-span-5 bg-[#20201E] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#D8C3A5] mb-3">
              <Box className="w-4 h-4" />
              <span>WOODCRAFT 3D Studio</span>
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold leading-snug text-white">
              {t('storefront.customCtaTitle')}
            </h2>
            <p className="mt-2.5 text-sm text-[#D8C3A5]/90 leading-relaxed">
              {t('storefront.customCtaDesc')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onLaunchBuilder(fullMaker, makerMaterials, makerPatterns)}
            className="mt-6 w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold bg-[#B58A5A] hover:bg-[#A67C52] text-white rounded-xl transition-colors cursor-pointer"
          >
            <Box className="w-4 h-4" />
            <span>{t('storefront.launchBuilder')}</span>
          </button>
        </div>
      </div>

      {/* Ready-Made Furniture Catalog */}
      <section className="mt-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="font-editorial text-3xl font-semibold text-[#20201E]">
            {t('storefront.readyMadeTitle')}
          </h2>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#20201E] text-white'
                  : 'bg-[#EEEEEA] text-[#5C5850] hover:text-[#20201E]'
              }`}
            >
              {t('storefront.allCategories')}
            </button>
            {READY_MADE_CATEGORIES.filter((cat) =>
              products.some((p) => p.category === cat)
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#20201E] text-white'
                    : 'bg-[#EEEEEA] text-[#5C5850] hover:text-[#20201E]'
                }`}
              >
                {t(`categories.${cat}`)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-96 bg-[#EEEEEA] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E2DDD3] rounded-2xl p-10 text-center">
            <p className="text-sm text-[#6B675E] mb-4">{t('storefront.noProducts')}</p>
            <button
              type="button"
              onClick={() => onLaunchBuilder(fullMaker, makerMaterials, makerPatterns)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl cursor-pointer"
            >
              <Box className="w-4 h-4" />
              <span>{t('storefront.launchBuilder')}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className="group bg-white border border-[#E2DDD3] rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailProduct(product);
                      setDetailPhotoIdx(0);
                    }}
                    className="block w-full aspect-[4/3] bg-[#EEEEEA] overflow-hidden cursor-pointer"
                  >
                    <ImageWithFallback
                      src={product.images[0]}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-[#6B675E] mb-1.5">
                      <span>{t(`categories.${product.category}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {product.widthCm}×{product.heightCm}×{product.depthCm} cm
                      </span>
                      {product.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#A67C52] font-medium">
                            {t('customerEntry.demoBadge')}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[#20201E] line-clamp-1">
                      {product.name}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#6B675E] line-clamp-2">
                      {product.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-[#F4F1EA]">
                  <div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[#20201E]">
                      {formatMoney(product.price, product.currency)}
                    </div>
                    <div className="text-[11px] text-[#6B675E]">
                      {product.stock > 0
                        ? `${t('storefront.inStock')} (${product.stock})`
                        : t('storefront.outOfStock')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDetailProduct(product);
                        setDetailPhotoIdx(0);
                      }}
                      className="px-3 py-2 text-xs font-medium text-[#20201E] bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 rounded-lg transition-colors cursor-pointer"
                    >
                      {t('storefront.viewDetails')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdd(product)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-lg transition-colors cursor-pointer"
                    >
                      {addedId === product.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('storefront.addedToCart')}</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{t('storefront.addToCart')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Client Reviews */}
      <section className="mt-14 pt-10 border-t border-[#E5E0D5]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5">
            <h2 className="font-editorial text-2xl font-semibold text-[#20201E] mb-4">
              {t('storefront.writeReview')}
            </h2>
            <form
              onSubmit={handlePostReview}
              className="bg-white border border-[#E2DDD3] rounded-2xl p-5 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('storefront.yourName')}
                </label>
                <input
                  type="text"
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('storefront.rating')}
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRevRating(n)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= revRating ? 'text-[#B58A5A] fill-[#B58A5A]' : 'text-[#D8C3A5]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#20201E] mb-1">
                  {t('storefront.comment')}
                </label>
                <textarea
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
                />
              </div>
              <button
                type="submit"
                disabled={revSubmitting}
                className="px-5 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl hover:bg-[#363632] cursor-pointer"
              >
                {t('storefront.submitReview')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7">
            <h2 className="font-editorial text-2xl font-semibold text-[#20201E] mb-4">
              {t('storefront.reviewsTitle')} ({reviews.length})
            </h2>
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.id} className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-semibold text-[#20201E]">{rev.customerName}</span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 text-[#B58A5A] fill-[#B58A5A]" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-[#5C5850]">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Product Detail Modal */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-[#E2DDD3]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EEEEEA]">
              <h3 className="font-editorial text-2xl font-semibold text-[#20201E]">
                {detailProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                className="p-2 rounded-lg hover:bg-[#EEEEEA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
              <div>
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EEEEEA]">
                  <ImageWithFallback
                    src={detailProduct.images[detailPhotoIdx] || detailProduct.images[0]}
                    alt={detailProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                {detailProduct.images.length > 1 && (
                  <div className="flex gap-2 mt-3 overflow-x-auto">
                    {detailProduct.images.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setDetailPhotoIdx(i)}
                        className={`w-16 h-16 rounded-lg overflow-hidden border-2 cursor-pointer ${
                          detailPhotoIdx === i ? 'border-[#A67C52]' : 'border-transparent'
                        }`}
                      >
                        <ImageWithFallback src={img} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between">
                <div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-[#20201E]">
                    {formatMoney(detailProduct.price, detailProduct.currency)}
                  </div>
                  <p className="text-xs text-[#6B675E] mt-1">
                    {t('storefront.makerLanguageNote')}{' '}
                    <span className="uppercase font-medium">{detailProduct.descriptionLang}</span>
                  </p>
                  <p className="mt-4 text-sm text-[#5C5850] leading-relaxed">
                    {detailProduct.description}
                  </p>

                  <dl className="mt-5 grid grid-cols-2 gap-3 text-xs border-t border-[#EEEEEA] pt-4">
                    <div>
                      <dt className="text-[#6B675E]">{t('storefront.dimensions')}</dt>
                      <dd className="font-mono font-semibold text-[#20201E] mt-0.5">
                        {detailProduct.widthCm} × {detailProduct.heightCm} × {detailProduct.depthCm} cm
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#6B675E]">{t('storefront.material')}</dt>
                      <dd className="font-medium text-[#20201E] mt-0.5">{detailProduct.material}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6B675E]">{t('storefront.color')}</dt>
                      <dd className="font-medium text-[#20201E] mt-0.5">{detailProduct.color}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6B675E] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#A67C52]" />
                        {t('storefront.productionTime')}
                      </dt>
                      <dd className="font-medium text-[#20201E] mt-0.5">
                        {detailProduct.productionDays} {t('storefront.days')}
                      </dd>
                    </div>
                  </dl>

                  {detailProduct.deliveryOptions.length > 0 && (
                    <div className="mt-4 text-xs text-[#5C5850] flex items-start gap-1.5">
                      <Truck className="w-4 h-4 text-[#A67C52] shrink-0 mt-0.5" />
                      <span>{detailProduct.deliveryOptions.join(' · ')}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleAdd(detailProduct);
                    setDetailProduct(null);
                  }}
                  className="mt-6 w-full py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
                >
                  {t('storefront.addToCart')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
