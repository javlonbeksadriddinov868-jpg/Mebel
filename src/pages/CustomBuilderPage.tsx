import React, { useState, useMemo, useRef, Suspense, lazy } from 'react';
import {
  Ruler,
  LayoutGrid,
  Layers,
  Palette,
  Sparkles,
  Wrench,
  DoorOpen,
  DoorClosed,
  RotateCcw,
  Bookmark,
  ShoppingBag,
  Download,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Check,
  ArrowLeft,
  Blocks,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  COLOR_PALETTE,
  FURNITURE_TYPE_SPECS,
  FurnitureRoomGroup,
  GLOBAL_MATERIALS,
  GLOBAL_PATTERNS,
  HANDLE_COLORS,
} from '../data/catalogPresets';
import {
  CartItem,
  FurnitureCategoryId,
  FurnitureConfig,
  Maker,
  MaterialOption,
  PatternCategory,
  PatternOption,
  WorkbenchPart,
} from '../types/woodcraft';
import { computeFurnitureLayout, sanitizeFurnitureConfig } from '../three/furnitureGeometry';
import type { CameraPreset, FurnitureSceneHandle } from '../three/FurnitureScene';
import { calculatePriceEstimate, formatMoney } from '../utils/pricing';
import { TechnicalView2D } from '../components/configurator/TechnicalView2D';
import { ScratchWorkbench } from '../components/configurator/ScratchWorkbench';
import { AssembledResult } from '../utils/scratchAssembler';
import { PatternThumbnail } from '../components/PatternThumbnail';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { api, getOrCreateCustomerKey } from '../services/api';

const LazyFurnitureScene = lazy(() =>
  import('../three/FurnitureScene').then((m) => ({ default: m.FurnitureScene }))
);

interface CustomBuilderPageProps {
  maker: Maker;
  makerMaterials: MaterialOption[];
  makerPatterns: PatternOption[];
  initialConfig?: FurnitureConfig | null;
  initialTitle?: string;
  onBackToStorefront: () => void;
  onAddToCart: (item: CartItem) => void;
}

type BuilderTab = 'dimensions' | 'structure' | 'materials' | 'colors' | 'patterns' | 'hardware';

export function CustomBuilderPage({
  maker,
  makerMaterials,
  makerPatterns,
  initialConfig,
  initialTitle,
  onBackToStorefront,
  onAddToCart,
}: CustomBuilderPageProps) {
  const { t, lang } = useTranslation();

  const [step, setStep] = useState<'select_type' | 'editor'>(
    initialConfig ? 'editor' : 'select_type'
  );
  const [builderMode, setBuilderMode] = useState<'parametric' | 'scratch'>(
    initialConfig?.scratchAssembly?.enabled ? 'scratch' : 'parametric'
  );
  const [scratchSubView, setScratchSubView] = useState<'board' | 'assembled'>(
    initialConfig?.scratchAssembly?.assembled ? 'assembled' : 'board'
  );
  const [scratchParts, setScratchParts] = useState<WorkbenchPart[]>(
    () => initialConfig?.scratchAssembly?.parts ?? []
  );
  const [scratchNotice, setScratchNotice] = useState(false);

  const [config, setConfig] = useState<FurnitureConfig>(
    () => initialConfig ?? FURNITURE_TYPE_SPECS[0].defaultConfig
  );
  const [designTitle, setDesignTitle] = useState<string>(
    initialTitle || `${t('builder.defaultDesignTitle')} ${t(`categories.${(initialConfig ?? FURNITURE_TYPE_SPECS[0].defaultConfig).category}`)}`
  );
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [activeTab, setActiveTab] = useState<BuilderTab>('dimensions');
  const [activeMatTarget, setActiveMatTarget] = useState<keyof FurnitureConfig['materials']>('doors');
  const [activeColorTarget, setActiveColorTarget] = useState<keyof FurnitureConfig['colors']>('doors');
  const [patternCatFilter, setPatternCatFilter] = useState<'all' | PatternCategory>('all');
  const [roomGroupFilter, setRoomGroupFilter] = useState<'all' | FurnitureRoomGroup>('all');
  const [mobileControlsOpen, setMobileControlsOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [addedNotice, setAddedNotice] = useState(false);

  const sceneRef = useRef<FurnitureSceneHandle>(null);

  // Available materials & patterns respecting maker's catalog + custom allowance
  const availableMaterials = useMemo(() => {
    const allowGlobal = maker.allowCustomMaterials !== false || makerMaterials.length === 0;
    return allowGlobal ? [...makerMaterials, ...GLOBAL_MATERIALS] : makerMaterials;
  }, [maker.allowCustomMaterials, makerMaterials]);

  const availablePatterns = useMemo(() => {
    const allowGlobal = maker.allowCustomMaterials !== false || makerPatterns.length === 0;
    return allowGlobal ? [...makerPatterns, ...GLOBAL_PATTERNS] : makerPatterns;
  }, [maker.allowCustomMaterials, makerPatterns]);

  const filteredPatterns = useMemo(() => {
    if (patternCatFilter === 'all') return availablePatterns;
    return availablePatterns.filter((p) => p.category === patternCatFilter || p.proceduralType === 'none');
  }, [availablePatterns, patternCatFilter]);

  const filteredFurnitureTypes = useMemo(() => {
    if (roomGroupFilter === 'all') return FURNITURE_TYPE_SPECS;
    return FURNITURE_TYPE_SPECS.filter((s) => s.group === roomGroupFilter);
  }, [roomGroupFilter]);

  const currentTypeSpec = useMemo(
    () => FURNITURE_TYPE_SPECS.find((s) => s.id === config.category) ?? FURNITURE_TYPE_SPECS[0],
    [config.category]
  );

  const layout = useMemo(() => computeFurnitureLayout(config), [config]);
  const priceEstimate = useMemo(
    () => calculatePriceEstimate(config, maker.pricingRules, availableMaterials, availablePatterns),
    [config, maker.pricingRules, availableMaterials, availablePatterns]
  );

  const updateConfig = (updater: (prev: FurnitureConfig) => FurnitureConfig) => {
    setConfig((prev) => sanitizeFurnitureConfig(updater(prev)));
  };

  const handleSelectCategory = (catId: FurnitureCategoryId) => {
    const spec = FURNITURE_TYPE_SPECS.find((s) => s.id === catId) ?? FURNITURE_TYPE_SPECS[0];
    setBuilderMode('parametric');
    setConfig({ ...spec.defaultConfig, scratchAssembly: undefined });
    setDesignTitle(`${t('builder.defaultDesignTitle')} ${t(`categories.${catId}`)}`);
    setStep('editor');
  };

  const handleOpenScratchMode = () => {
    setBuilderMode('scratch');
    setScratchSubView('board');
    setConfig((prev) => ({
      ...prev,
      scratchAssembly: {
        enabled: true,
        assembled: scratchParts.length > 0 && Boolean(prev.scratchAssembly?.assembled),
        parts: scratchParts,
      },
    }));
    setDesignTitle(t('builder.scratch.scratchMode'));
    setStep('editor');
  };

  const handleAssembleScratch = (result: AssembledResult) => {
    setScratchParts(result.parts);
    setConfig((prev) => ({
      ...prev,
      category: result.inferredCategory,
      widthCm: result.widthCm,
      heightCm: result.heightCm,
      depthCm: result.depthCm,
      compartments: result.compartments,
      drawersCount: result.drawersCount,
      shelvesCount: result.shelvesCount,
      doors: result.doors,
      doorStyle: result.doors > 0 ? 'hinged' : 'open',
      scratchAssembly: {
        enabled: true,
        assembled: true,
        parts: result.parts,
      },
    }));
    setDesignTitle(`${t('builder.defaultDesignTitle')} ${t(`categories.${result.inferredCategory}`)}`);
    setScratchSubView('assembled');
    setViewMode('3d');
    setScratchNotice(true);
    setTimeout(() => setScratchNotice(false), 3200);
  };

  const getSummaryStrings = () => {
    const bodyMat = availableMaterials.find((m) => m.id === config.materials.body);
    const doorMat = availableMaterials.find((m) => m.id === config.materials.doors);
    const pat = availablePatterns.find((p) => p.id === config.pattern.patternId);
    const compDetails =
      layout.compartmentMeasurements && layout.compartmentMeasurements.length > 0
        ? ` | ${layout.compartmentMeasurements
            .map((c) => `#${c.index}: ${c.widthCm}×${c.heightCm}×${c.depthCm}cm`)
            .join(', ')}`
        : '';
    const drawerDetails =
      layout.drawerMeasurements && layout.drawerMeasurements.length > 0
        ? ` | ${t('builder.drawers')}: ${layout.drawerMeasurements
            .map((d) => `#${d.index}: ${d.widthCm}×${d.heightCm}×${d.depthCm}cm`)
            .join(', ')}`
        : '';
    return {
      dimensions: `${config.widthCm} × ${config.heightCm} × ${config.depthCm} cm (${config.panelThicknessMm}mm)${compDetails}${drawerDetails}`,
      material: `${bodyMat?.name[lang] ?? 'MDF'} / ${doorMat?.name[lang] ?? 'MDF'}`,
      color: `${config.colors.body} / ${config.colors.doors}`,
      pattern: pat ? pat.name[lang] : 'None',
      accessories: `${t(`builder.handleStyles.${config.hardware.handleStyle}`)}, ${t(`builder.legStyles.${config.hardware.legStyle}`)}${config.hardware.ledLighting ? ', LED' : ''}`,
    };
  };

  const handleExportPng = () => {
    const dataUrl = sceneRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `${designTitle.replace(/\s+/g, '-').toLowerCase()}-3d.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleSaveDesign = async () => {
    setSaving(true);
    try {
      const snapshot = sceneRef.current?.captureSnapshot() || '';
      await api.saveDesign({
        customerKey: getOrCreateCustomerKey(),
        makerId: maker.id,
        makerName: maker.workshopName,
        title: designTitle || t(`categories.${config.category}`),
        config,
        previewDataUrl: snapshot,
        priceEstimate,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      // fallback silent
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomToCart = () => {
    const snapshot = sceneRef.current?.captureSnapshot() || currentTypeSpec.image;
    const item: CartItem = {
      id: `cart_custom_${Date.now()}`,
      type: 'custom',
      makerId: maker.id,
      makerName: maker.workshopName,
      title: designTitle || t(`categories.${config.category}`),
      imageUrl: snapshot,
      quantity: 1,
      unitPrice: priceEstimate.configured ? priceEstimate.total : 0,
      priceConfigured: priceEstimate.configured,
      currency: priceEstimate.currency,
      config,
      specsSummary: getSummaryStrings(),
    };
    onAddToCart(item);
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 1800);
  };

  if (step === 'select_type') {
    const roomGroups: ('all' | FurnitureRoomGroup)[] = [
      'all',
      'bedroom',
      'living',
      'kitchen_dining',
      'office_entry',
    ];
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10">
        <button
          type="button"
          onClick={onBackToStorefront}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5850] hover:text-[#20201E] mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{maker.workshopName}</span>
        </button>

        <div className="max-w-2xl mb-6">
          <p className="text-xs font-medium text-[#A67C52] mb-1">
            {t('builder.buildingFor')}: {maker.workshopName}
          </p>
          <h1 className="font-editorial text-4xl font-semibold text-[#20201E]">
            {t('builder.selectTypeTitle')}
          </h1>
          <p className="mt-2 text-sm text-[#5C5850]">{t('builder.selectTypeDesc')}</p>
        </div>

        {/* Featured Scratch Workbench Card (Noldan yasash — Oppoq maydon) */}
        <div className="mb-8 bg-white border-2 border-[#A67C52] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#F8F7F3] border border-[#E2DDD3] flex items-center justify-center shrink-0">
              <Blocks className="w-6 h-6 text-[#A67C52]" />
            </div>
            <div>
              <h2 className="font-sans text-lg font-bold text-[#20201E]">
                {t('builder.scratch.scratchCardTitle')}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5C5850] max-w-2xl leading-relaxed">
                {t('builder.scratch.scratchCardDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpenScratchMode}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Blocks className="w-4 h-4 text-[#D8C3A5]" />
            <span>{t('builder.scratch.startScratchBtn')}</span>
          </button>
        </div>

        {/* Room Group Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 mb-7">
          {roomGroups.map((grp) => {
            const count =
              grp === 'all'
                ? FURNITURE_TYPE_SPECS.length
                : FURNITURE_TYPE_SPECS.filter((s) => s.group === grp).length;
            const active = roomGroupFilter === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setRoomGroupFilter(grp)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#20201E] text-white border-[#20201E]'
                    : 'bg-white text-[#5C5850] border-[#E2DDD3] hover:border-[#A67C52] hover:text-[#20201E]'
                }`}
              >
                <span>{t(`builder.roomGroups.${grp}`)}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                    active ? 'bg-white/15 text-white' : 'bg-[#EEEEEA] text-[#5C5850]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredFurnitureTypes.map((spec) => (
            <button
              key={spec.id}
              type="button"
              onClick={() => handleSelectCategory(spec.id)}
              className="group text-left bg-white border border-[#E2DDD3] hover:border-[#A67C52] rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
            >
              <div className="aspect-[4/3] bg-[#EEEEEA] overflow-hidden">
                <ImageWithFallback
                  src={spec.image}
                  alt={t(`categories.${spec.id}`)}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <div className="text-[11px] font-medium text-[#A67C52] mb-0.5">
                  {t(`builder.roomGroups.${spec.group}`)}
                </div>
                <h2 className="font-sans text-base font-semibold text-[#20201E]">
                  {t(`categories.${spec.id}`)}
                </h2>
                <p className="mt-1 text-xs font-mono tabular-nums text-[#6B675E]">
                  {spec.bounds.minW}–{spec.bounds.maxW} × {spec.bounds.minH}–{spec.bounds.maxH} cm
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const tabs: { id: BuilderTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dimensions', label: t('builder.tabs.dimensions'), icon: <Ruler className="w-3.5 h-3.5" /> },
    { id: 'structure', label: t('builder.tabs.structure'), icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'materials', label: t('builder.tabs.materials'), icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'colors', label: t('builder.tabs.colors'), icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'patterns', label: t('builder.tabs.patterns'), icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'hardware', label: t('builder.tabs.hardware'), icon: <Wrench className="w-3.5 h-3.5" /> },
  ];

  const patternCategories: ('all' | PatternCategory)[] = [
    'all',
    'uzbek',
    'geometric',
    'minimalist',
    'luxury',
    'floral',
    'wood_texture',
    'marble',
    'abstract',
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col bg-[#F8F7F3] pb-20 lg:pb-0">
      {/* Studio Sub-Header */}
      <div className="bg-white border-b border-[#E5E0D5] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setStep('select_type')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 text-[#20201E] rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('builder.changeType')}</span>
          </button>

          {/* Mode Toggle: Parametric vs Scratch White Board */}
          <div className="flex items-center p-1 bg-[#EEEEEA] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setBuilderMode('parametric');
                setConfig((prev) => ({
                  ...prev,
                  scratchAssembly: prev.scratchAssembly
                    ? { ...prev.scratchAssembly, enabled: false }
                    : undefined,
                }));
              }}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                builderMode === 'parametric' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
              }`}
            >
              {t('builder.scratch.parametricMode')}
            </button>
            <button
              type="button"
              onClick={() => {
                setBuilderMode('scratch');
                setScratchSubView('board');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                builderMode === 'scratch' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
              }`}
            >
              <Blocks className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>{t('builder.scratch.scratchMode')}</span>
            </button>
          </div>

          <div className="hidden sm:block text-xs text-[#6B675E]">
            {t('builder.buildingFor')}: <strong className="text-[#20201E]">{maker.workshopName}</strong>
          </div>
        </div>

        {/* 3D vs 2D Toggle + Back to White Board */}
        <div className="flex items-center gap-2">
          {builderMode === 'scratch' && scratchSubView === 'assembled' && (
            <button
              type="button"
              onClick={() => setScratchSubView('board')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#F8F7F3] hover:bg-[#D8C3A5]/40 border border-[#A67C52] text-[#20201E] rounded-lg cursor-pointer"
            >
              <Blocks className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>{t('builder.scratch.backToBoard')}</span>
            </button>
          )}
          {(builderMode === 'parametric' || scratchSubView === 'assembled') && (
            <div className="flex items-center p-1 bg-[#EEEEEA] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === '3d' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
                }`}
              >
                {t('builder.view3D')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === '2d' ? 'bg-white text-[#20201E] shadow-sm' : 'text-[#5C5850]'
                }`}
              >
                {t('builder.view2D')}
              </button>
            </div>
          )}
        </div>
      </div>

      {scratchNotice && (
        <div className="bg-[#D8C3A5]/45 border-b border-[#A67C52]/30 px-4 py-2 text-center text-xs font-semibold text-[#20201E]">
          {t('builder.scratch.assembledReady')}
        </div>
      )}

      {builderMode === 'scratch' && scratchSubView === 'board' ? (
        <ScratchWorkbench
          parts={scratchParts}
          materials={availableMaterials}
          onChangeParts={(nextParts) => {
            setScratchParts(nextParts);
            setConfig((prev) => ({
              ...prev,
              scratchAssembly: {
                enabled: true,
                assembled: false,
                parts: nextParts,
              },
            }));
          }}
          onAssemble={handleAssembleScratch}
        />
      ) : (
      <>
      {/* Main 3-Column Editor Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* CENTER VIEWPORT (First on mobile, Center on desktop) */}
        <div className="order-1 lg:order-2 lg:col-span-6 relative h-[380px] sm:h-[460px] lg:h-[calc(100vh-7.5rem)] border-b lg:border-b-0 lg:border-x border-[#E5E0D5] bg-[#F2EFE9]">
          {viewMode === '3d' ? (
            <>
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center text-sm text-[#6B675E]">
                    {t('common.loading')}
                  </div>
                }
              >
                <LazyFurnitureScene
                  ref={sceneRef}
                  config={config}
                  materials={availableMaterials}
                  patterns={availablePatterns}
                />
              </Suspense>

              {/* Live Dimension Pill-Free Overlay */}
              <div className="absolute top-3 left-3 bg-white/95 border border-[#E2DDD3] rounded-xl px-3 py-1.5 text-xs font-mono tabular-nums text-[#20201E] shadow-sm pointer-events-none">
                {config.widthCm} × {config.heightCm} × {config.depthCm} cm
              </div>

              {/* Door Open/Close & Export */}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                {layout.doors.length > 0 || layout.drawers.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({ ...prev, doorsOpen: !prev.doorsOpen }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/95 hover:bg-white border border-[#E2DDD3] text-[#20201E] rounded-xl shadow-sm cursor-pointer"
                  >
                    {config.doorsOpen ? (
                      <>
                        <DoorClosed className="w-3.5 h-3.5 text-[#A67C52]" />
                        <span>{t('builder.closeDoors')}</span>
                      </>
                    ) : (
                      <>
                        <DoorOpen className="w-3.5 h-3.5 text-[#A67C52]" />
                        <span>{t('builder.openDoors')}</span>
                      </>
                    )}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleExportPng}
                  title={t('builder.exportPng')}
                  className="p-2 bg-white/95 hover:bg-white border border-[#E2DDD3] text-[#20201E] rounded-xl shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Camera Presets Bar */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white/95 border border-[#E2DDD3] rounded-xl p-1 shadow-sm max-w-[95%] overflow-x-auto">
                {(
                  [
                    ['perspective', t('builder.camera.perspective')],
                    ['front', t('builder.camera.front')],
                    ['side', t('builder.camera.side')],
                    ['top', t('builder.camera.top')],
                    ['interior', t('builder.camera.interior')],
                  ] as [CameraPreset, string][]
                ).map(([presetId, label]) => (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => {
                      if (presetId === 'interior') {
                        updateConfig((p) => ({ ...p, doorsOpen: true }));
                      }
                      sceneRef.current?.setCameraPreset(presetId);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium text-[#20201E] hover:bg-[#EEEEEA] rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => sceneRef.current?.setCameraPreset('reset')}
                  title={t('builder.camera.reset')}
                  className="p-1.5 text-[#A67C52] hover:bg-[#EEEEEA] rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <TechnicalView2D config={config} designTitle={designTitle} />
          )}
        </div>

        {/* LEFT SIDEBAR: Customization Controls */}
        <aside className="order-2 lg:order-1 lg:col-span-3 bg-white flex flex-col lg:h-[calc(100vh-7.5rem)] overflow-hidden">
          <div className="lg:hidden px-4 py-3 border-b border-[#EEEEEA] flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#20201E]">
              <SlidersHorizontal className="w-4 h-4 text-[#A67C52]" />
              {t('builder.controlsToggle')}
            </span>
            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              className="text-xs font-medium text-[#A67C52] inline-flex items-center gap-1"
            >
              {mobileControlsOpen ? (
                <>
                  <span>{t('builder.hideControls')}</span>
                  <ChevronUp className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>{t('builder.controlsToggle')}</span>
                  <ChevronDown className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {mobileControlsOpen && (
            <>
              {/* 6-Tab Rail */}
              <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-1 p-2 bg-[#F8F7F3] border-b border-[#E5E0D5]">
                {tabs.map((tb) => (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setActiveTab(tb.id)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === tb.id
                        ? 'bg-[#20201E] text-white'
                        : 'bg-white text-[#5C5850] hover:text-[#20201E] border border-[#E2DDD3]'
                    }`}
                  >
                    {tb.icon}
                    <span className="truncate">{tb.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
                {activeTab === 'dimensions' && (
                  <div className="space-y-4">
                    <DimensionControl
                      label={t('builder.widthCm')}
                      value={config.widthCm}
                      min={currentTypeSpec.bounds.minW}
                      max={currentTypeSpec.bounds.maxW}
                      step={5}
                      onChange={(v) => updateConfig((p) => ({ ...p, widthCm: v }))}
                    />
                    <DimensionControl
                      label={t('builder.heightCm')}
                      value={config.heightCm}
                      min={currentTypeSpec.bounds.minH}
                      max={currentTypeSpec.bounds.maxH}
                      step={5}
                      onChange={(v) => updateConfig((p) => ({ ...p, heightCm: v }))}
                    />
                    <DimensionControl
                      label={t('builder.depthCm')}
                      value={config.depthCm}
                      min={currentTypeSpec.bounds.minD}
                      max={currentTypeSpec.bounds.maxD}
                      step={2}
                      onChange={(v) => updateConfig((p) => ({ ...p, depthCm: v }))}
                    />
                    <DimensionControl
                      label={t('builder.thicknessMm')}
                      value={config.panelThicknessMm}
                      min={16}
                      max={28}
                      step={2}
                      onChange={(v) => updateConfig((p) => ({ ...p, panelThicknessMm: v }))}
                    />
                    <p className="text-[11px] text-[#6B675E] bg-[#F8F7F3] p-3 rounded-xl border border-[#EEEEEA]">
                      {t('builder.structuralRuleNote')}
                    </p>

                    {/* Individual Compartment & Drawer Exact Dimensions */}
                    {((layout.compartmentMeasurements && layout.compartmentMeasurements.length > 0) ||
                      (layout.drawerMeasurements && layout.drawerMeasurements.length > 0)) && (
                      <div className="pt-3 border-t border-[#EEEEEA] space-y-4">
                        <div className="text-xs font-semibold text-[#20201E]">
                          {t('builder.sectionDims.title')}
                        </div>

                        {layout.compartmentMeasurements && layout.compartmentMeasurements.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold text-[#5C5850]">
                                {t('builder.sectionDims.compartmentsTitle')}
                              </span>
                              {config.customSectionWidthsCm && config.customSectionWidthsCm.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateConfig((p) => ({ ...p, customSectionWidthsCm: undefined }))
                                  }
                                  className="text-[11px] font-medium text-[#A67C52] hover:underline cursor-pointer"
                                >
                                  {t('builder.sectionDims.resetEven')}
                                </button>
                              )}
                            </div>
                            {layout.compartmentMeasurements.map((cm, idx) => (
                              <div
                                key={`dim-comp-${cm.index}`}
                                className="p-2.5 bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[#20201E]">
                                    #{cm.index} {t('builder.sectionDims.compartmentLabel')}
                                  </span>
                                  <span className="font-mono tabular-nums text-[11px] text-[#5C5850]">
                                    {cm.widthCm} × {cm.heightCm} × {cm.depthCm} cm
                                  </span>
                                </div>
                                {cm.shelfGapCm > 0 && (
                                  <div className="text-[11px] text-[#6B675E] flex justify-between">
                                    <span>{t('builder.sectionDims.shelfGap')}</span>
                                    <span className="font-mono tabular-nums">{cm.shelfGapCm} cm</span>
                                  </div>
                                )}
                                {layout.compartmentMeasurements!.length > 1 && !config.scratchAssembly?.assembled && (
                                  <div className="flex items-center justify-between gap-2 pt-1">
                                    <span className="text-[11px] text-[#6B675E]">
                                      {t('builder.sectionDims.bayWidth')}
                                    </span>
                                    <input
                                      type="number"
                                      min={20}
                                      max={Math.max(40, config.widthCm - 20)}
                                      value={cm.widthCm}
                                      onChange={(e) => {
                                        const val = Math.max(20, Math.round(Number(e.target.value) || 20));
                                        updateConfig((p) => {
                                          const base =
                                            p.customSectionWidthsCm &&
                                            p.customSectionWidthsCm.length === layout.compartmentMeasurements!.length
                                              ? [...p.customSectionWidthsCm]
                                              : layout.compartmentMeasurements!.map((item) => item.widthCm);
                                          base[idx] = val;
                                          return { ...p, customSectionWidthsCm: base };
                                        });
                                      }}
                                      className="w-20 px-2 py-1 text-xs font-mono font-semibold text-center bg-white border border-[#E2DDD3] rounded-lg"
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {layout.drawerMeasurements && layout.drawerMeasurements.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold text-[#5C5850]">
                                {t('builder.sectionDims.drawersTitle')}
                              </span>
                              {config.customDrawerHeightsCm && config.customDrawerHeightsCm.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateConfig((p) => ({ ...p, customDrawerHeightsCm: undefined }))
                                  }
                                  className="text-[11px] font-medium text-[#A67C52] hover:underline cursor-pointer"
                                >
                                  {t('builder.sectionDims.resetEven')}
                                </button>
                              )}
                            </div>
                            {layout.drawerMeasurements.map((dm, idx) => (
                              <div
                                key={`dim-draw-${dm.index}`}
                                className="p-2.5 bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[#20201E]">
                                    #{dm.index} {t('builder.sectionDims.drawerLabel')}
                                  </span>
                                  <span className="font-mono tabular-nums text-[11px] text-[#5C5850]">
                                    {dm.widthCm} × {dm.heightCm} × {dm.depthCm} cm
                                  </span>
                                </div>
                                {!config.scratchAssembly?.assembled && (
                                  <div className="flex items-center justify-between gap-2 pt-1">
                                    <span className="text-[11px] text-[#6B675E]">
                                      {t('builder.sectionDims.drawerHeight')}
                                    </span>
                                    <input
                                      type="number"
                                      min={8}
                                      max={40}
                                      value={dm.heightCm}
                                      onChange={(e) => {
                                        const val = Math.max(8, Math.min(40, Math.round(Number(e.target.value) || 18)));
                                        updateConfig((p) => {
                                          const base =
                                            p.customDrawerHeightsCm &&
                                            p.customDrawerHeightsCm.length === layout.drawerMeasurements!.length
                                              ? [...p.customDrawerHeightsCm]
                                              : layout.drawerMeasurements!.map((item) => item.heightCm);
                                          base[idx] = val;
                                          return { ...p, customDrawerHeightsCm: base };
                                        });
                                      }}
                                      className="w-20 px-2 py-1 text-xs font-mono font-semibold text-center bg-white border border-[#E2DDD3] rounded-lg"
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'structure' && (() => {
                  const noDoorCats = new Set<FurnitureCategoryId>([
                    'table',
                    'coffee_table',
                    'bed_frame',
                    'kids_bed',
                    'sofa_frame',
                    'armchair',
                    'dining_chair',
                    'dining_bench',
                    'vanity_table',
                  ]);
                  const noShelfCats = new Set<FurnitureCategoryId>([
                    'table',
                    'bed_frame',
                    'kids_bed',
                    'sofa_frame',
                    'armchair',
                    'dining_chair',
                  ]);
                  const noDrawerCats = new Set<FurnitureCategoryId>([
                    'dining_chair',
                    'armchair',
                  ]);
                  const supportsDoors = !noDoorCats.has(config.category);
                  const supportsShelves = !noShelfCats.has(config.category);
                  const maxShelvesUi =
                    config.category === 'coffee_table' || config.category === 'dining_bench' ? 1 : 16;
                  const maxDrawersUi =
                    config.category === 'table' || config.category === 'coffee_table'
                      ? 3
                      : config.category === 'sofa_frame' || config.category === 'dining_bench'
                        ? 2
                        : config.category === 'bed_frame' ||
                            config.category === 'kids_bed' ||
                            config.category === 'vanity_table'
                          ? 4
                          : config.category === 'desk' || config.category === 'study_station'
                            ? 6
                            : 8;
                  const supportsTop =
                    supportsDoors &&
                    config.category !== 'desk' &&
                    config.category !== 'study_station' &&
                    config.category !== 'kitchen_island' &&
                    config.category !== 'bar_counter' &&
                    config.heightCm >= 165;
                  const supportsRod =
                    supportsDoors &&
                    config.category !== 'desk' &&
                    config.category !== 'study_station' &&
                    config.category !== 'kitchen_island' &&
                    config.category !== 'bar_counter' &&
                    config.heightCm >= 150;

                  return (
                  <div className="space-y-4">
                    <StepperControl
                      label={t('builder.compartments')}
                      value={config.compartments}
                      min={1}
                      max={supportsDoors ? 6 : 4}
                      onChange={(v) => updateConfig((p) => ({ ...p, compartments: v }))}
                    />
                    {supportsDoors && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                            {t('builder.doorStyle')}
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['hinged', 'sliding', 'open'] as const).map((style) => (
                              <button
                                key={style}
                                type="button"
                                onClick={() =>
                                  updateConfig((p) => ({
                                    ...p,
                                    doorStyle: style,
                                    doors: style === 'open' ? 0 : Math.max(2, p.doors),
                                  }))
                                }
                                className={`py-2 px-2 text-[11px] font-medium rounded-lg border cursor-pointer ${
                                  config.doorStyle === style
                                    ? 'bg-[#20201E] text-white border-[#20201E]'
                                    : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                                }`}
                              >
                                {t(`builder.doorStyles.${style}`)}
                              </button>
                            ))}
                          </div>
                        </div>

                        {config.doorStyle !== 'open' && (
                          <StepperControl
                            label={t('builder.doors')}
                            value={config.doors}
                            min={config.doorStyle === 'sliding' ? 2 : 1}
                            max={6}
                            onChange={(v) => updateConfig((p) => ({ ...p, doors: v }))}
                          />
                        )}
                      </>
                    )}

                    {supportsShelves && (
                      <StepperControl
                        label={t('builder.shelves')}
                        value={config.shelvesCount}
                        min={0}
                        max={maxShelvesUi}
                        onChange={(v) => updateConfig((p) => ({ ...p, shelvesCount: v }))}
                      />
                    )}

                    {!noDrawerCats.has(config.category) && (
                      <StepperControl
                        label={t('builder.drawers')}
                        value={config.drawersCount}
                        min={0}
                        max={maxDrawersUi}
                        onChange={(v) => updateConfig((p) => ({ ...p, drawersCount: v }))}
                      />
                    )}

                    {config.drawersCount > 0 && supportsDoors && (
                      <div>
                        <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                          {t('builder.drawerPlacement')}
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['bottom', 'left', 'right', 'center'] as const).map((pl) => (
                            <button
                              key={pl}
                              type="button"
                              onClick={() => updateConfig((p) => ({ ...p, drawerPlacement: pl }))}
                              className={`py-2 px-2 text-[11px] font-medium rounded-lg border cursor-pointer ${
                                config.drawerPlacement === pl
                                  ? 'bg-[#20201E] text-white border-[#20201E]'
                                  : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                              }`}
                            >
                              {t(`builder.placements.${pl}`)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {supportsTop && (
                      <div className="pt-2 border-t border-[#EEEEEA] space-y-3">
                        <label className="flex items-center justify-between text-xs font-medium text-[#20201E] cursor-pointer">
                          <span>{t('builder.topCompartment')}</span>
                          <input
                            type="checkbox"
                            checked={config.hasTopCompartment}
                            onChange={(e) =>
                              updateConfig((p) => ({
                                ...p,
                                hasTopCompartment: e.target.checked,
                                topCompartmentHeightCm: e.target.checked ? 40 : 0,
                              }))
                            }
                            className="w-4 h-4 accent-[#A67C52]"
                          />
                        </label>
                        {config.hasTopCompartment && (
                          <DimensionControl
                            label={t('builder.topHeight')}
                            value={config.topCompartmentHeightCm}
                            min={28}
                            max={60}
                            step={2}
                            onChange={(v) =>
                              updateConfig((p) => ({ ...p, topCompartmentHeightCm: v }))
                            }
                          />
                        )}
                      </div>
                    )}

                    {supportsRod && (
                      <label className="flex items-center justify-between text-xs font-medium text-[#20201E] pt-2 border-t border-[#EEEEEA] cursor-pointer">
                        <span>{t('builder.hangingRod')}</span>
                        <input
                          type="checkbox"
                          checked={config.hangingRod}
                          onChange={(e) =>
                            updateConfig((p) => ({ ...p, hangingRod: e.target.checked }))
                          }
                          className="w-4 h-4 accent-[#A67C52]"
                        />
                      </label>
                    )}
                  </div>
                  );
                })()}

                {activeTab === 'materials' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        ['body', 'doors', 'drawers', 'shelves', 'accent'] as (keyof FurnitureConfig['materials'])[]
                      ).map((target) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => setActiveMatTarget(target)}
                          className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                            activeMatTarget === target
                              ? 'bg-[#20201E] text-white border-[#20201E]'
                              : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                          }`}
                        >
                          {t(`builder.materialTargets.${target}`)}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {availableMaterials.map((mat) => {
                        const selected = config.materials[activeMatTarget] === mat.id;
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                materials: { ...p.materials, [activeMatTarget]: mat.id },
                              }))
                            }
                            className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#A67C52] bg-[#F8F7F3]'
                                : 'border-[#E2DDD3] bg-white hover:border-[#D8C3A5]'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="w-8 h-8 rounded-lg border border-black/10 shrink-0"
                                style={{ backgroundColor: mat.defaultColor }}
                              />
                              <div>
                                <div className="text-xs font-semibold text-[#20201E]">
                                  {mat.name[lang]}
                                </div>
                                <div className="text-[11px] text-[#6B675E] uppercase">
                                  {mat.code} · {mat.thicknessMm} mm
                                </div>
                              </div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-[#A67C52]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeTab === 'colors' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        ['body', 'doors', 'drawers', 'shelves', 'accent'] as (keyof FurnitureConfig['colors'])[]
                      ).map((target) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => setActiveColorTarget(target)}
                          className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                            activeColorTarget === target
                              ? 'bg-[#20201E] text-white border-[#20201E]'
                              : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                          }`}
                        >
                          {t(`builder.materialTargets.${target}`)}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {COLOR_PALETTE.map((c) => {
                        const active = config.colors[activeColorTarget].toLowerCase() === c.hex.toLowerCase();
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                colors: { ...p.colors, [activeColorTarget]: c.hex },
                              }))
                            }
                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer ${
                              active ? 'border-[#A67C52] bg-[#F8F7F3]' : 'border-[#E2DDD3] bg-white'
                            }`}
                          >
                            <span
                              className="w-7 h-7 rounded-lg border border-black/15 shrink-0"
                              style={{ backgroundColor: c.hex }}
                            />
                            <span className="text-xs font-medium text-[#20201E] truncate">
                              {c.label[lang]}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-[#EEEEEA]">
                      <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                        {t('builder.customColor')}
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={config.colors[activeColorTarget]}
                          onChange={(e) =>
                            updateConfig((p) => ({
                              ...p,
                              colors: { ...p.colors, [activeColorTarget]: e.target.value },
                            }))
                          }
                          className="w-10 h-10 rounded-lg border border-[#E2DDD3] cursor-pointer"
                        />
                        <span className="text-xs font-mono text-[#5C5850]">
                          {config.colors[activeColorTarget]}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'patterns' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-1.5">
                      {patternCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setPatternCatFilter(cat)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border cursor-pointer ${
                            patternCatFilter === cat
                              ? 'bg-[#20201E] text-white border-[#20201E]'
                              : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                          }`}
                        >
                          {t(`builder.patternCategories.${cat}`)}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {filteredPatterns.map((pat) => {
                        const selected = config.pattern.patternId === pat.id;
                        return (
                          <button
                            key={pat.id}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                pattern: { ...p.pattern, patternId: pat.id },
                              }))
                            }
                            className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                              selected ? 'border-[#A67C52] bg-[#F8F7F3]' : 'border-[#E2DDD3] bg-white'
                            }`}
                          >
                            <div className="w-full h-16 mb-2">
                              <PatternThumbnail pattern={pat} baseColor={config.colors.doors} />
                            </div>
                            <div className="text-[11px] font-semibold text-[#20201E] line-clamp-2">
                              {pat.name[lang]}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-3 border-t border-[#EEEEEA] space-y-2">
                      <div className="text-xs font-semibold text-[#20201E]">
                        {t('builder.applyPatternTo')}
                      </div>
                      {(
                        [
                          ['applyToDoors', t('builder.applyTargets.doors')],
                          ['applyToDrawers', t('builder.applyTargets.drawers')],
                          ['applyToSides', t('builder.applyTargets.sides')],
                          ['applyToAccent', t('builder.applyTargets.accent')],
                        ] as const
                      ).map(([field, label]) => (
                        <label
                          key={field}
                          className="flex items-center justify-between text-xs text-[#5C5850] cursor-pointer"
                        >
                          <span>{label}</span>
                          <input
                            type="checkbox"
                            checked={config.pattern[field]}
                            onChange={(e) =>
                              updateConfig((p) => ({
                                ...p,
                                pattern: { ...p.pattern, [field]: e.target.checked },
                              }))
                            }
                            className="w-4 h-4 accent-[#A67C52]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'hardware' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                        {t('builder.handleStyle')}
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['bar', 'knob', 'recessed', 'profile', 'none'] as const).map((hs) => (
                          <button
                            key={hs}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hardware: { ...p.hardware, handleStyle: hs },
                              }))
                            }
                            className={`py-2 px-2.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                              config.hardware.handleStyle === hs
                                ? 'bg-[#20201E] text-white border-[#20201E]'
                                : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                            }`}
                          >
                            {t(`builder.handleStyles.${hs}`)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                        {t('builder.handleColor')}
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {HANDLE_COLORS.map((hc) => (
                          <button
                            key={hc.hex}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hardware: { ...p.hardware, handleColor: hc.hex },
                              }))
                            }
                            className={`flex items-center gap-2 p-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                              config.hardware.handleColor === hc.hex
                                ? 'border-[#A67C52] bg-[#F8F7F3]'
                                : 'border-[#E2DDD3] bg-white'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: hc.hex }}
                            />
                            <span className="truncate">{hc.label[lang]}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                        {t('builder.legStyle')}
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['plinth', 'tapered_wood', 'metal_pin', 'flush'] as const).map((ls) => (
                          <button
                            key={ls}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hardware: { ...p.hardware, legStyle: ls },
                              }))
                            }
                            className={`py-2 px-2 text-[11px] font-medium rounded-lg border cursor-pointer ${
                              config.hardware.legStyle === ls
                                ? 'bg-[#20201E] text-white border-[#20201E]'
                                : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                            }`}
                          >
                            {t(`builder.legStyles.${ls}`)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#20201E] mb-1.5">
                        {t('builder.hingeType')}
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['soft_close', 'standard'] as const).map((ht) => (
                          <button
                            key={ht}
                            type="button"
                            onClick={() =>
                              updateConfig((p) => ({
                                ...p,
                                hardware: { ...p.hardware, hingeType: ht },
                              }))
                            }
                            className={`py-2 px-2 text-[11px] font-medium rounded-lg border cursor-pointer ${
                              config.hardware.hingeType === ht
                                ? 'bg-[#20201E] text-white border-[#20201E]'
                                : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                            }`}
                          >
                            {t(`builder.hingeTypes.${ht}`)}
                          </button>
                        ))}
                      </div>
                    </div>

                    {![
                      'table',
                      'coffee_table',
                      'dining_chair',
                      'armchair',
                      'dining_bench',
                    ].includes(config.category) && (
                      <label className="flex items-center justify-between text-xs font-medium text-[#20201E] pt-2 border-t border-[#EEEEEA] cursor-pointer">
                        <span>{t('builder.ledLighting')}</span>
                        <input
                          type="checkbox"
                          checked={config.hardware.ledLighting}
                          onChange={(e) =>
                            updateConfig((p) => ({
                              ...p,
                              hardware: { ...p.hardware, ledLighting: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 accent-[#A67C52]"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>

        {/* RIGHT SIDEBAR: Summary, Pricing Estimate & Actions */}
        <aside className="order-3 lg:col-span-3 bg-white border-t lg:border-t-0 border-[#E5E0D5] p-4 sm:p-5 flex flex-col justify-between lg:h-[calc(100vh-7.5rem)] overflow-y-auto">
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#6B675E] mb-1">
                {t('builder.designTitle')}
              </label>
              <input
                type="text"
                value={designTitle}
                onChange={(e) => setDesignTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm font-medium bg-[#F8F7F3] border border-[#E2DDD3] rounded-xl focus:outline-none focus:border-[#A67C52]"
              />
            </div>

            <div className="border-t border-[#EEEEEA] pt-3">
              <h2 className="text-xs font-semibold text-[#20201E] mb-2">
                {t('builder.summaryTitle')}
              </h2>
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#6B675E]">{t('storefront.dimensions')}</dt>
                  <dd className="font-mono tabular-nums text-[#20201E]">
                    {config.widthCm}×{config.heightCm}×{config.depthCm} cm
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#6B675E]">{t('builder.compartments')}</dt>
                  <dd className="font-mono tabular-nums text-[#20201E]">{config.compartments}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#6B675E]">{t('builder.doors')}</dt>
                  <dd className="font-mono tabular-nums text-[#20201E]">
                    {layout.doors.length} ({t(`builder.doorStyles.${config.doorStyle}`)})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#6B675E]">{t('builder.drawers')} / {t('builder.shelves')}</dt>
                  <dd className="font-mono tabular-nums text-[#20201E]">
                    {layout.drawers.length} / {config.shelvesCount}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#6B675E]">{t('builder.pricing.panelArea')}</dt>
                  <dd className="font-mono tabular-nums text-[#20201E]">
                    {priceEstimate.panelAreaSqm} m²
                  </dd>
                </div>
              </dl>

              {/* Individual Compartment & Drawer Breakdown in Summary */}
              {((layout.compartmentMeasurements && layout.compartmentMeasurements.length > 0) ||
                (layout.drawerMeasurements && layout.drawerMeasurements.length > 0)) && (
                <div className="mt-3 pt-2.5 border-t border-[#EEEEEA] space-y-1.5 text-[11px]">
                  {layout.compartmentMeasurements?.map((cm) => (
                    <div key={`sum-c-${cm.index}`} className="flex justify-between gap-2 text-[#5C5850]">
                      <span>
                        #{cm.index} {t('builder.sectionDims.compartmentLabel')}
                      </span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {cm.widthCm}×{cm.heightCm}×{cm.depthCm} cm
                      </span>
                    </div>
                  ))}
                  {layout.drawerMeasurements?.map((dm) => (
                    <div key={`sum-d-${dm.index}`} className="flex justify-between gap-2 text-[#5C5850]">
                      <span>
                        #{dm.index} {t('builder.sectionDims.drawerLabel')}
                      </span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {dm.widthCm}×{dm.heightCm}×{dm.depthCm} cm
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pricing Breakdown */}
            <div className="bg-[#F8F7F3] border border-[#E2DDD3] rounded-2xl p-4">
              <h3 className="text-xs font-semibold text-[#20201E] mb-2">
                {t('builder.pricing.title')}
              </h3>
              {priceEstimate.configured ? (
                <>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#6B675E]">{t('builder.pricing.materialCost')}</span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {formatMoney(priceEstimate.materialCost, priceEstimate.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B675E]">{t('builder.pricing.patternCost')}</span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {formatMoney(priceEstimate.patternCost, priceEstimate.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B675E]">{t('builder.pricing.accessoriesCost')}</span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {formatMoney(priceEstimate.accessoriesCost, priceEstimate.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B675E]">{t('builder.pricing.laborCost')}</span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {formatMoney(priceEstimate.laborCost, priceEstimate.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B675E]">{t('builder.pricing.deliveryCost')}</span>
                      <span className="font-mono tabular-nums text-[#20201E]">
                        {formatMoney(priceEstimate.deliveryCost, priceEstimate.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#E2DDD3] flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#20201E]">
                      {t('builder.pricing.total')}
                    </span>
                    <span className="text-xl font-bold font-mono tabular-nums text-[#20201E]">
                      {formatMoney(priceEstimate.total, priceEstimate.currency)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#6B675E]">
                    {t('builder.pricing.estimateLabel')}
                  </p>
                </>
              ) : (
                <div>
                  <div className="text-base font-semibold text-[#A67C52]">
                    {t('builder.pricing.requestQuote')}
                  </div>
                  <p className="mt-1 text-xs text-[#6B675E] leading-relaxed">
                    {t('builder.pricing.requestQuoteDesc')}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            {savedNotice && (
              <div className="text-xs font-medium text-[#20201E] bg-[#D8C3A5]/40 px-3 py-2 rounded-xl text-center">
                {t('builder.designSaved')}
              </div>
            )}
            <button
              type="button"
              onClick={handleSaveDesign}
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-[#EEEEEA] hover:bg-[#D8C3A5]/50 text-[#20201E] rounded-xl transition-colors cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>{t('builder.saveDesign')}</span>
            </button>
            <button
              type="button"
              onClick={handleAddCustomToCart}
              className="hidden lg:inline-flex w-full items-center justify-center gap-2 py-3 px-4 text-sm font-semibold bg-[#20201E] hover:bg-[#363632] text-white rounded-xl transition-colors cursor-pointer"
            >
              {addedNotice ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{t('storefront.addedToCart')}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t('builder.addToCart')}</span>
                </>
              )}
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Add-to-Cart Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2DDD3] px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] text-[#6B675E]">{t('builder.pricing.total')}</div>
          <div className="text-sm font-bold font-mono tabular-nums text-[#20201E]">
            {priceEstimate.configured
              ? formatMoney(priceEstimate.total, priceEstimate.currency)
              : t('builder.pricing.requestQuote')}
          </div>
        </div>
        <button
          type="button"
          onClick={handleAddCustomToCart}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#20201E] text-white rounded-xl"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>{addedNotice ? t('storefront.addedToCart') : t('builder.addToCart')}</span>
        </button>
      </div>
      </>
      )}
    </div>
  );
}

function DimensionControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-semibold text-[#20201E]">{label}</label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange(Math.max(min, value - step))}
            className="w-7 h-7 rounded-lg bg-[#EEEEEA] hover:bg-[#D8C3A5]/50 text-xs font-bold cursor-pointer"
          >
            -
          </button>
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (!Number.isNaN(num)) onChange(num);
            }}
            className="w-16 text-center py-1 text-xs font-mono font-semibold tabular-nums bg-[#F8F7F3] border border-[#E2DDD3] rounded-lg"
          />
          <button
            type="button"
            onClick={() => onChange(Math.min(max, value + step))}
            className="w-7 h-7 rounded-lg bg-[#EEEEEA] hover:bg-[#D8C3A5]/50 text-xs font-bold cursor-pointer"
          >
            +
          </button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#A67C52] cursor-pointer"
      />
      <div className="flex justify-between text-[10px] font-mono text-[#6B675E] mt-0.5">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

function StepperControl({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs font-semibold text-[#20201E]">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="w-8 h-8 rounded-lg bg-[#EEEEEA] hover:bg-[#D8C3A5]/50 disabled:opacity-40 text-sm font-semibold cursor-pointer"
        >
          -
        </button>
        <span className="w-7 text-center text-sm font-mono font-semibold tabular-nums text-[#20201E]">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="w-8 h-8 rounded-lg bg-[#EEEEEA] hover:bg-[#D8C3A5]/50 disabled:opacity-40 text-sm font-semibold cursor-pointer"
        >
          +
        </button>
      </div>
    </div>
  );
}
