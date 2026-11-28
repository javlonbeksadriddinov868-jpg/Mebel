import React, { useRef, useState } from 'react';
import {
  Blocks,
  Copy,
  Layers,
  Plus,
  RotateCw,
  Ruler,
  Trash2,
  Eraser,
} from 'lucide-react';
import { useTranslation } from '../../i18n';
import { MaterialOption, ScratchPartKind, WorkbenchPart } from '../../types/woodcraft';
import {
  AssembledResult,
  assembleWorkbenchParts,
  createScratchStarterKit,
  createWorkbenchPart,
  SCRATCH_PART_CATALOG,
  WORKBENCH_H,
  WORKBENCH_W,
} from '../../utils/scratchAssembler';
import { COLOR_PALETTE } from '../../data/catalogPresets';

interface ScratchWorkbenchProps {
  parts: WorkbenchPart[];
  materials: MaterialOption[];
  onChangeParts: (parts: WorkbenchPart[]) => void;
  onAssemble: (result: AssembledResult) => void;
}

export function ScratchWorkbench({
  parts,
  materials,
  onChangeParts,
  onAssemble,
}: ScratchWorkbenchProps) {
  const { t, lang } = useTranslation();
  const [groupFilter, setGroupFilter] = useState<'all' | 'wood' | 'upholstery' | 'functional'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => parts[0]?.id ?? null);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const defaultMaterialId = materials[0]?.id ?? 'mat_mdf';

  const visibleCatalog =
    groupFilter === 'all'
      ? SCRATCH_PART_CATALOG
      : SCRATCH_PART_CATALOG.filter((item) => item.group === groupFilter);

  const selectedPart = parts.find((p) => p.id === selectedId) ?? null;

  const getVisualSizePx = (part: WorkbenchPart) => {
    const scale = 1.45;
    const rawW =
      part.kind === 'side_panel'
        ? Math.max(18, part.widthCm * 2.2)
        : Math.max(44, Math.min(240, part.widthCm * scale));
    const rawH =
      part.kind === 'wood_board' || part.kind === 'tabletop' || part.kind === 'shelf_board'
        ? Math.max(22, Math.min(64, Math.max(part.heightCm * 2.5, part.depthCm * 0.45)))
        : Math.max(28, Math.min(200, part.heightCm * (part.heightCm > 100 ? 0.9 : 1.35)));
    const isRotated = (part.rotationDeg ?? 0) % 180 === 90;
    return {
      w: isRotated ? rawH : rawW,
      h: isRotated ? rawW : rawH,
    };
  };

  const handleDropNewPart = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverCanvas(false);
    const kind = e.dataTransfer.getData('application/woodcraft-part') as ScratchPartKind;
    if (!kind || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WORKBENCH_W;
    const y = ((e.clientY - rect.top) / rect.height) * WORKBENCH_H;
    const created = createWorkbenchPart(kind, defaultMaterialId, lang, x, y);
    onChangeParts([...parts, created]);
    setSelectedId(created.id);
  };

  const handleAddPartByTap = (kind: ScratchPartKind) => {
    const offset = (parts.length % 7) * 28 - 84;
    const created = createWorkbenchPart(
      kind,
      defaultMaterialId,
      lang,
      WORKBENCH_W / 2 + offset,
      WORKBENCH_H / 2 + ((parts.length % 5) * 24 - 48)
    );
    onChangeParts([...parts, created]);
    setSelectedId(created.id);
  };

  const handleLoadKit = (kit: 'blank' | 'sofa' | 'wardrobe' | 'table') => {
    const next = createScratchStarterKit(kit, defaultMaterialId, lang);
    onChangeParts(next);
    setSelectedId(next[0]?.id ?? null);
  };

  const updateSelectedPart = (patch: Partial<WorkbenchPart>) => {
    if (!selectedPart) return;
    onChangeParts(parts.map((p) => (p.id === selectedPart.id ? { ...p, ...patch } : p)));
  };

  const handleDuplicateSelected = () => {
    if (!selectedPart) return;
    const copy: WorkbenchPart = {
      ...selectedPart,
      id: `wpart_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      canvasX: Math.min(WORKBENCH_W - 40, selectedPart.canvasX + 36),
      canvasY: Math.min(WORKBENCH_H - 40, selectedPart.canvasY + 32),
    };
    onChangeParts([...parts, copy]);
    setSelectedId(copy.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedPart) return;
    const next = parts.filter((p) => p.id !== selectedPart.id);
    onChangeParts(next);
    setSelectedId(next[0]?.id ?? null);
  };

  const handlePartPointerDown = (e: React.PointerEvent<HTMLDivElement>, part: WorkbenchPart) => {
    e.stopPropagation();
    setSelectedId(part.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: part.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: part.canvasX,
      origY: part.canvasY,
    };
  };

  const handlePartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragStateRef.current.startClientX) / rect.width) * WORKBENCH_W;
    const dy = ((e.clientY - dragStateRef.current.startClientY) / rect.height) * WORKBENCH_H;
    const targetId = dragStateRef.current.id;
    const nextX = Math.max(24, Math.min(WORKBENCH_W - 24, Math.round(dragStateRef.current.origX + dx)));
    const nextY = Math.max(24, Math.min(WORKBENCH_H - 24, Math.round(dragStateRef.current.origY + dy)));
    onChangeParts(
      parts.map((p) => (p.id === targetId ? { ...p, canvasX: nextX, canvasY: nextY } : p))
    );
  };

  const handlePartPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
      dragStateRef.current = null;
    }
  };

  const handleAssembleClick = () => {
    if (parts.length === 0) return;
    const assembled = assembleWorkbenchParts(parts);
    onAssemble(assembled);
  };

  return (
    <div className="flex flex-col bg-[#F8F7F3] min-h-[calc(100vh-8rem)]">
      {/* TOP ACTION BAR WITH PROMINENT "BIRLASHTIRISH" (ASSEMBLE) BUTTON */}
      <div className="bg-white border-b border-[#E5E0D5] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#6B675E] mr-1">
            {t('builder.scratch.starterKitsLabel')}
          </span>
          {(['blank', 'sofa', 'wardrobe', 'table'] as const).map((kit) => (
            <button
              key={kit}
              type="button"
              onClick={() => handleLoadKit(kit)}
              className="px-3 py-1.5 text-xs font-medium bg-[#F8F7F3] hover:bg-[#D8C3A5]/35 border border-[#E2DDD3] text-[#20201E] rounded-lg transition-colors cursor-pointer"
            >
              {t(`builder.scratch.kits.${kit}`)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-xs font-mono tabular-nums text-[#5C5850] bg-[#F8F7F3] border border-[#E2DDD3] px-3 py-1.5 rounded-lg">
            {t('builder.scratch.partsCount')}: <strong className="text-[#20201E]">{parts.length}</strong>
          </div>
          <button
            type="button"
            onClick={() => {
              onChangeParts([]);
              setSelectedId(null);
            }}
            disabled={parts.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#EEEEEA] hover:bg-[#D8C3A5]/45 disabled:opacity-40 text-[#20201E] rounded-xl cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>{t('builder.scratch.clearBoard')}</span>
          </button>
          <button
            type="button"
            onClick={handleAssembleClick}
            disabled={parts.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#A67C52] hover:bg-[#8E6740] disabled:opacity-40 text-white rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <Blocks className="w-4 h-4" />
            <span>{t('builder.scratch.assembleBtn')}</span>
          </button>
        </div>
      </div>

      {/* MAIN 3-PANE SCRATCH WORKSPACE */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT: RAW PARTS PALETTE */}
        <aside className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-[#E5E0D5] p-4 flex flex-col lg:max-h-[calc(100vh-11rem)] overflow-hidden">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#20201E] mb-1">
            <Layers className="w-4 h-4 text-[#A67C52]" />
            <span>{t('builder.scratch.partGroups.all')}</span>
          </div>
          <p className="text-[11px] text-[#6B675E] mb-3">{t('builder.scratch.paletteHint')}</p>

          <div className="grid grid-cols-2 gap-1.5 mb-3">
            {(['all', 'wood', 'upholstery', 'functional'] as const).map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`px-2 py-1.5 text-[11px] font-medium rounded-lg border text-left truncate cursor-pointer ${
                  groupFilter === grp
                    ? 'bg-[#20201E] text-white border-[#20201E]'
                    : 'bg-[#F8F7F3] text-[#5C5850] border-[#E2DDD3]'
                }`}
              >
                {t(`builder.scratch.partGroups.${grp}`)}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[280px] lg:max-h-none">
            {visibleCatalog.map((item) => (
              <div
                key={item.kind}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/woodcraft-part', item.kind);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => handleAddPartByTap(item.kind)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleAddPartByTap(item.kind);
                  }
                }}
                className="group flex items-center justify-between gap-2.5 p-2.5 bg-[#F8F7F3] hover:bg-white border border-[#E2DDD3] hover:border-[#A67C52] rounded-xl cursor-grab active:cursor-grabbing transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-lg border border-black/15 shrink-0"
                    style={{ backgroundColor: item.defaultColor }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#20201E] truncate">
                      {item.name[lang]}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-[#6B675E]">
                      {item.defaultW} × {item.defaultH} × {item.defaultD} cm
                    </div>
                  </div>
                </div>
                <Plus className="w-4 h-4 text-[#A67C52] shrink-0 opacity-80 group-hover:opacity-100" />
              </div>
            ))}
          </div>
        </aside>

        {/* CENTER: PURE WHITE WORKBENCH ("OPPOQ JOY") */}
        <div className="lg:col-span-6 p-4 sm:p-6 flex flex-col items-center justify-center bg-[#EEEEEA]">
          <div
            ref={canvasRef}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCanvas(true);
            }}
            onDragLeave={() => setDragOverCanvas(false)}
            onDrop={handleDropNewPart}
            onClick={() => setSelectedId(null)}
            style={{ aspectRatio: `${WORKBENCH_W} / ${WORKBENCH_H}` }}
            className={`relative w-full max-w-[820px] bg-white rounded-2xl border-2 transition-colors overflow-hidden select-none touch-none shadow-sm ${
              dragOverCanvas ? 'border-[#A67C52]' : 'border-[#D8D3C8]'
            }`}
          >
            {/* Subtle White Workbench Measurement Grid */}
            <div
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #EFECE4 1px, transparent 1px), linear-gradient(to bottom, #EFECE4 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            {parts.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
                <div className="w-12 h-12 rounded-xl bg-[#F8F7F3] border border-[#E2DDD3] flex items-center justify-center mb-3">
                  <Blocks className="w-6 h-6 text-[#A67C52]" />
                </div>
                <p className="text-sm font-medium text-[#20201E] max-w-md leading-relaxed">
                  {t('builder.scratch.whiteCanvasHint')}
                </p>
              </div>
            )}

            {parts.map((part) => {
              const { w, h } = getVisualSizePx(part);
              const isSelected = part.id === selectedId;
              const leftPct = (part.canvasX / WORKBENCH_W) * 100;
              const topPct = (part.canvasY / WORKBENCH_H) * 100;
              const spec = SCRATCH_PART_CATALOG.find((c) => c.kind === part.kind);
              const isGlass = part.kind === 'glass_door';

              return (
                <div
                  key={part.id}
                  onPointerDown={(e) => handlePartPointerDown(e, part)}
                  onPointerMove={handlePartPointerMove}
                  onPointerUp={handlePartPointerUp}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${w}px`,
                    height: `${h}px`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: isGlass ? 'rgba(205, 224, 232, 0.7)' : part.color,
                  }}
                  className={`absolute rounded-md border flex flex-col items-center justify-center px-1.5 text-center cursor-move transition-shadow ${
                    isSelected
                      ? 'border-[#20201E] ring-2 ring-[#A67C52] shadow-md z-20'
                      : 'border-black/25 hover:border-black/55 z-10'
                  }`}
                >
                  <span className="text-[10px] font-semibold text-[#20201E] bg-white/85 px-1.5 py-0.5 rounded truncate max-w-full leading-tight">
                    {spec ? spec.name[lang] : part.label}
                  </span>
                  <span className="text-[9px] font-mono tabular-nums text-[#20201E] bg-white/80 px-1 rounded mt-0.5">
                    {part.widthCm}×{part.heightCm}×{part.depthCm}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: SELECTED PART DIMENSION & MATERIAL INSPECTOR */}
        <aside className="lg:col-span-3 bg-white border-t lg:border-t-0 lg:border-l border-[#E5E0D5] p-4 sm:p-5 overflow-y-auto lg:max-h-[calc(100vh-11rem)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#20201E] mb-3 pb-2.5 border-b border-[#EEEEEA]">
            <Ruler className="w-4 h-4 text-[#A67C52]" />
            <span>{t('builder.scratch.selectedPartTitle')}</span>
          </div>

          {!selectedPart ? (
            <p className="text-xs text-[#6B675E] leading-relaxed bg-[#F8F7F3] p-4 rounded-xl border border-[#EEEEEA]">
              {t('builder.scratch.noSelectionHint')}
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-sm font-semibold text-[#20201E]">
                  {SCRATCH_PART_CATALOG.find((c) => c.kind === selectedPart.kind)?.name[lang] ??
                    selectedPart.label}
                </div>
                <div className="text-[11px] font-mono text-[#6B675E] mt-0.5">
                  {selectedPart.widthCm} × {selectedPart.heightCm} × {selectedPart.depthCm} cm
                </div>
              </div>

              {/* Exact cm Dimensions */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#20201E] mb-1">
                    {t('builder.scratch.partWidth')}
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={400}
                    value={selectedPart.widthCm}
                    onChange={(e) =>
                      updateSelectedPart({ widthCm: Math.max(2, Math.min(400, Number(e.target.value) || 2)) })
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-[#F8F7F3] border border-[#E2DDD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#20201E] mb-1">
                    {t('builder.scratch.partHeight')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={280}
                    value={selectedPart.heightCm}
                    onChange={(e) =>
                      updateSelectedPart({ heightCm: Math.max(1, Math.min(280, Number(e.target.value) || 1)) })
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-[#F8F7F3] border border-[#E2DDD3] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#20201E] mb-1">
                    {t('builder.scratch.partDepth')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={selectedPart.depthCm}
                    onChange={(e) =>
                      updateSelectedPart({ depthCm: Math.max(1, Math.min(240, Number(e.target.value) || 1)) })
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-[#F8F7F3] border border-[#E2DDD3] rounded-lg"
                  />
                </div>
              </div>

              {/* Material Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-[#20201E] mb-1">
                  {t('builder.scratch.partMaterial')}
                </label>
                <select
                  value={selectedPart.materialId}
                  onChange={(e) => {
                    const mat = materials.find((m) => m.id === e.target.value);
                    updateSelectedPart({
                      materialId: e.target.value,
                      color: mat ? mat.defaultColor : selectedPart.color,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#F8F7F3] border border-[#E2DDD3] rounded-lg"
                >
                  {materials.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.name[lang]} ({mat.thicknessMm} mm)
                    </option>
                  ))}
                </select>
              </div>

              {/* Color Swatches + Custom Color */}
              <div>
                <label className="block text-[11px] font-semibold text-[#20201E] mb-1.5">
                  {t('builder.scratch.partColor')}
                </label>
                <div className="grid grid-cols-6 gap-1.5 mb-2">
                  {COLOR_PALETTE.slice(0, 12).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updateSelectedPart({ color: c.hex })}
                      title={c.label[lang]}
                      style={{ backgroundColor: c.hex }}
                      className={`w-full aspect-square rounded-lg border cursor-pointer ${
                        selectedPart.color.toLowerCase() === c.hex.toLowerCase()
                          ? 'ring-2 ring-[#A67C52] border-[#20201E]'
                          : 'border-black/15'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={selectedPart.color}
                    onChange={(e) => updateSelectedPart({ color: e.target.value })}
                    className="w-9 h-8 rounded border border-[#E2DDD3] cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#5C5850]">{selectedPart.color}</span>
                </div>
              </div>

              {/* Part Manipulation Actions */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EEEEEA]">
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedPart({ rotationDeg: ((selectedPart.rotationDeg ?? 0) + 90) % 360 })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-[#F8F7F3] hover:bg-[#EEEEEA] border border-[#E2DDD3] rounded-lg cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#A67C52]" />
                  <span>{t('builder.scratch.rotate90')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-[#F8F7F3] hover:bg-[#EEEEEA] border border-[#E2DDD3] rounded-lg cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#A67C52]" />
                  <span>{t('builder.scratch.duplicatePart')}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('builder.scratch.deletePart')}</span>
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
