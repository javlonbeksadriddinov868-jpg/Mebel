import React, { useMemo, useRef } from 'react';
import { Download, FileJson } from 'lucide-react';
import { FurnitureConfig } from '../../types/woodcraft';
import { computeFurnitureLayout } from '../../three/furnitureGeometry';
import { useTranslation } from '../../i18n';

interface TechnicalView2DProps {
  config: FurnitureConfig;
  designTitle: string;
}

export function TechnicalView2D({ config, designTitle }: TechnicalView2DProps) {
  const { t } = useTranslation();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const layout = useMemo(() => computeFurnitureLayout(config), [config]);
  const spec = layout.tech2D;

  // Normalize drawing scale into 680x360 canvas
  const maxDimCm = Math.max(spec.widthCm + spec.depthCm + 60, spec.heightCm + 50, 220);
  const scale = 250 / Math.max(spec.heightCm, 100);
  const clampedScale = Math.min(scale, 380 / Math.max(spec.widthCm + spec.depthCm + 40, 140));

  const frontW = spec.widthCm * clampedScale;
  const frontH = spec.heightCm * clampedScale;
  const sideW = spec.depthCm * clampedScale;

  const originX = 72;
  const originY = 305 - frontH;
  const sideOriginX = originX + frontW + 68;
  const baseHpx = spec.baseHeightCm * clampedScale;
  const bodyHpx = frontH - baseHpx;
  const topZonePx = spec.topCompartmentCm * clampedScale;
  const panelTpx = Math.max(2, (spec.panelThicknessMm / 10) * clampedScale);

  const handleExportSvgPng = () => {
    if (!svgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1440;
      canvas.height = 760;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const link = document.createElement('a');
        link.download = `${designTitle || 'woodcraft'}-2d-plan.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleExportSummary = () => {
    const summary = {
      title: designTitle,
      dimensionsCm: {
        width: spec.widthCm,
        height: spec.heightCm,
        depth: spec.depthCm,
        panelThicknessMm: spec.panelThicknessMm,
      },
      structure: {
        compartments: spec.compartments,
        bayWidthCm: spec.bayWidthCm,
        doors: spec.doors,
        doorStyle: spec.doorStyle,
        doorWidthCm: spec.doorWidthCm,
        drawers: config.drawersCount,
        shelves: config.shelvesCount,
        topCompartmentCm: spec.topCompartmentCm,
      },
      compartmentMeasurements: layout.compartmentMeasurements ?? [],
      drawerMeasurements: layout.drawerMeasurements ?? [],
      totalPanelAreaSqm: layout.totalPanelAreaSqm,
      configuration: config,
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${designTitle || 'woodcraft'}-spec.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  void maxDimCm;

  return (
    <div className="flex flex-col h-full bg-white p-4 sm:p-6 overflow-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[#EEEEEA]">
        <div>
          <h3 className="text-base font-semibold text-[#20201E]">
            {t('builder.view2D')} · {spec.widthCm} × {spec.heightCm} × {spec.depthCm} cm
          </h3>
          <p className="text-xs text-[#6B675E] mt-0.5">{t('builder.tech2D.disclaimer')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportSvgPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EEEEEA] hover:bg-[#D8C3A5]/40 text-[#20201E] rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t('builder.exportPng')}
          </button>
          <button
            type="button"
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#20201E] hover:bg-[#363632] text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <FileJson className="w-3.5 h-3.5" />
            {t('builder.exportSpec')}
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center bg-[#F8F7F3] rounded-xl border border-[#EEEEEA] p-3">
        <svg
          ref={svgRef}
          viewBox="0 0 720 380"
          className="w-full max-w-[740px] h-auto"
          role="img"
          aria-label="2D Technical Elevation"
        >
          {/* Subtle architectural drafting grid */}
          <defs>
            <pattern id="draftGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E8E4DA" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="720" height="380" fill="#FAF9F5" />
          <rect x="0" y="0" width="720" height="380" fill="url(#draftGrid)" />

          {/* FRONT ELEVATION LABEL */}
          <text x={originX} y={originY - 26} fontSize="11" fontWeight="600" fill="#20201E">
            {t('builder.tech2D.frontElevation')}
          </text>

          {/* Outer Frame Front */}
          <rect
            x={originX}
            y={originY}
            width={frontW}
            height={spec.isTable ? bodyHpx : bodyHpx}
            fill="#FFFFFF"
            stroke="#20201E"
            strokeWidth="1.5"
          />

          {/* Base / Legs */}
          {!spec.isTable && baseHpx > 0 && (
            <rect
              x={originX + 4}
              y={originY + bodyHpx}
              width={frontW - 8}
              height={baseHpx}
              fill="#EEEEEA"
              stroke="#20201E"
              strokeWidth="1"
            />
          )}
          {spec.isTable && (
            <>
              <rect
                x={originX + 8}
                y={originY + bodyHpx}
                width={10}
                height={baseHpx}
                fill="#D8C3A5"
                stroke="#20201E"
                strokeWidth="1"
              />
              <rect
                x={originX + frontW - 18}
                y={originY + bodyHpx}
                width={10}
                height={baseHpx}
                fill="#D8C3A5"
                stroke="#20201E"
                strokeWidth="1"
              />
            </>
          )}

          {/* Top Mezzanine Divider */}
          {topZonePx > 0 && (
            <line
              x1={originX}
              y1={originY + topZonePx}
              x2={originX + frontW}
              y2={originY + topZonePx}
              stroke="#A67C52"
              strokeWidth={panelTpx}
            />
          )}

          {/* Vertical Compartment Bays (supports uneven custom widths) */}
          {(() => {
            const comps = layout.compartmentMeasurements;
            if (comps && comps.length > 1) {
              const totalInner = comps.reduce((s, c) => s + c.widthCm, 0) || spec.widthCm;
              let acc = 0;
              return comps.slice(0, -1).map((c, idx) => {
                acc += c.widthCm;
                const bx = originX + (acc / totalInner) * frontW;
                return (
                  <line
                    key={`bay-${idx}`}
                    x1={bx}
                    y1={originY + panelTpx}
                    x2={bx}
                    y2={originY + bodyHpx - panelTpx}
                    stroke="#A67C52"
                    strokeDasharray="4 2"
                    strokeWidth="1.2"
                  />
                );
              });
            }
            return Array.from({ length: spec.compartments - 1 }).map((_, idx) => {
              const bx = originX + ((idx + 1) * frontW) / spec.compartments;
              return (
                <line
                  key={`bay-${idx}`}
                  x1={bx}
                  y1={originY + panelTpx}
                  x2={bx}
                  y2={originY + bodyHpx - panelTpx}
                  stroke="#A67C52"
                  strokeDasharray="4 2"
                  strokeWidth="1.2"
                />
              );
            });
          })()}

          {/* Internal Shelves Schematic */}
          {config.shelvesCount > 0 &&
            Array.from({ length: Math.min(6, Math.ceil(config.shelvesCount / spec.compartments)) }).map(
              (_, sIdx, arr) => {
                const startY = originY + topZonePx + 10;
                const avail = bodyHpx - topZonePx - 20;
                const sy = startY + ((sIdx + 1) * avail) / (arr.length + 1);
                return (
                  <line
                    key={`sh-${sIdx}`}
                    x1={originX + 4}
                    y1={sy}
                    x2={originX + frontW - 4}
                    y2={sy}
                    stroke="#A67C52"
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                );
              }
            )}

          {/* Door Divisions Overlay */}
          {spec.doors > 0 &&
            Array.from({ length: spec.doors }).map((_, dIdx) => {
              const dw = frontW / spec.doors;
              const dx = originX + dIdx * dw;
              return (
                <g key={`door-${dIdx}`}>
                  <rect
                    x={dx + 1.5}
                    y={originY + 2}
                    width={dw - 3}
                    height={bodyHpx - 4}
                    fill="none"
                    stroke="#20201E"
                    strokeWidth="1"
                  />
                  {spec.doorStyle === 'hinged' && (
                    <polyline
                      points={
                        dIdx % 2 === 0
                          ? `${dx + 2},${originY + 2} ${dx + dw - 2},${originY + bodyHpx / 2} ${dx + 2},${originY + bodyHpx - 2}`
                          : `${dx + dw - 2},${originY + 2} ${dx + 2},${originY + bodyHpx / 2} ${dx + dw - 2},${originY + bodyHpx - 2}`
                      }
                      fill="none"
                      stroke="#B58A5A"
                      strokeWidth="0.8"
                      strokeDasharray="3 3"
                    />
                  )}
                </g>
              );
            })}

          {/* Width Dimension Line (Bottom) */}
          <line
            x1={originX}
            y1={originY + frontH + 22}
            x2={originX + frontW}
            y2={originY + frontH + 22}
            stroke="#20201E"
            strokeWidth="1"
          />
          <line x1={originX} y1={originY + frontH + 16} x2={originX} y2={originY + frontH + 28} stroke="#20201E" />
          <line
            x1={originX + frontW}
            y1={originY + frontH + 16}
            x2={originX + frontW}
            y2={originY + frontH + 28}
            stroke="#20201E"
          />
          <text
            x={originX + frontW / 2}
            y={originY + frontH + 38}
            textAnchor="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#20201E"
          >
            W = {spec.widthCm} cm
          </text>

          {/* Height Dimension Line (Left) */}
          <line
            x1={originX - 20}
            y1={originY}
            x2={originX - 20}
            y2={originY + frontH}
            stroke="#20201E"
            strokeWidth="1"
          />
          <line x1={originX - 25} y1={originY} x2={originX - 15} y2={originY} stroke="#20201E" />
          <line x1={originX - 25} y1={originY + frontH} x2={originX - 15} y2={originY + frontH} stroke="#20201E" />
          <text
            x={originX - 28}
            y={originY + frontH / 2}
            textAnchor="middle"
            transform={`rotate(-90 ${originX - 28} ${originY + frontH / 2})`}
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#20201E"
          >
            H = {spec.heightCm} cm
          </text>

          {/* SIDE ELEVATION */}
          <text x={sideOriginX} y={originY - 26} fontSize="11" fontWeight="600" fill="#20201E">
            {t('builder.tech2D.sideElevation')}
          </text>
          <rect
            x={sideOriginX}
            y={originY}
            width={sideW}
            height={bodyHpx}
            fill="#FFFFFF"
            stroke="#20201E"
            strokeWidth="1.5"
          />
          {!spec.isTable && baseHpx > 0 && (
            <rect
              x={sideOriginX + 3}
              y={originY + bodyHpx}
              width={sideW - 6}
              height={baseHpx}
              fill="#EEEEEA"
              stroke="#20201E"
              strokeWidth="1"
            />
          )}
          {spec.isTable && (
            <rect
              x={sideOriginX + 6}
              y={originY + bodyHpx}
              width={10}
              height={baseHpx}
              fill="#D8C3A5"
              stroke="#20201E"
              strokeWidth="1"
            />
          )}

          {/* Depth Dimension Line */}
          <line
            x1={sideOriginX}
            y1={originY + frontH + 22}
            x2={sideOriginX + sideW}
            y2={originY + frontH + 22}
            stroke="#20201E"
            strokeWidth="1"
          />
          <line x1={sideOriginX} y1={originY + frontH + 16} x2={sideOriginX} y2={originY + frontH + 28} stroke="#20201E" />
          <line
            x1={sideOriginX + sideW}
            y1={originY + frontH + 16}
            x2={sideOriginX + sideW}
            y2={originY + frontH + 28}
            stroke="#20201E"
          />
          <text
            x={sideOriginX + sideW / 2}
            y={originY + frontH + 38}
            textAnchor="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#20201E"
          >
            D = {spec.depthCm} cm
          </text>
        </svg>
      </div>

      {/* Dimension Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
        <div className="bg-[#F8F7F3] rounded-lg p-3 border border-[#EEEEEA]">
          <div className="text-[11px] text-[#6B675E]">{t('builder.tech2D.bayWidth')}</div>
          <div className="text-sm font-mono font-semibold text-[#20201E] tabular-nums mt-0.5">
            {spec.bayWidthCm} cm × {spec.compartments}
          </div>
        </div>
        <div className="bg-[#F8F7F3] rounded-lg p-3 border border-[#EEEEEA]">
          <div className="text-[11px] text-[#6B675E]">{t('builder.tech2D.panelThickness')}</div>
          <div className="text-sm font-mono font-semibold text-[#20201E] tabular-nums mt-0.5">
            {spec.panelThicknessMm} mm
          </div>
        </div>
        <div className="bg-[#F8F7F3] rounded-lg p-3 border border-[#EEEEEA]">
          <div className="text-[11px] text-[#6B675E]">{t('builder.doors')}</div>
          <div className="text-sm font-mono font-semibold text-[#20201E] tabular-nums mt-0.5">
            {spec.doors} ({spec.doorWidthCm} cm)
          </div>
        </div>
        <div className="bg-[#F8F7F3] rounded-lg p-3 border border-[#EEEEEA]">
          <div className="text-[11px] text-[#6B675E]">{t('builder.pricing.panelArea')}</div>
          <div className="text-sm font-mono font-semibold text-[#20201E] tabular-nums mt-0.5">
            {layout.totalPanelAreaSqm} m²
          </div>
        </div>
      </div>

      {/* Per-Compartment & Per-Drawer Exact Measurements */}
      {((layout.compartmentMeasurements && layout.compartmentMeasurements.length > 0) ||
        (layout.drawerMeasurements && layout.drawerMeasurements.length > 0)) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          {layout.compartmentMeasurements && layout.compartmentMeasurements.length > 0 && (
            <div className="bg-[#F8F7F3] rounded-xl p-3.5 border border-[#EEEEEA]">
              <div className="text-xs font-semibold text-[#20201E] mb-2">
                {t('builder.sectionDims.compartmentsTitle')}
              </div>
              <div className="space-y-1.5">
                {layout.compartmentMeasurements.map((cm) => (
                  <div
                    key={`comp-m-${cm.index}`}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white px-2.5 py-1.5 rounded-lg border border-[#E5E0D5]"
                  >
                    <span className="font-medium text-[#5C5850]">
                      #{cm.index} {t('builder.sectionDims.compartmentLabel')}
                    </span>
                    <span className="font-mono font-semibold text-[#20201E] tabular-nums">
                      {cm.widthCm} × {cm.heightCm} × {cm.depthCm} cm
                      {cm.shelfGapCm > 0 ? ` · ${t('builder.sectionDims.shelfGap')}: ${cm.shelfGapCm} cm` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {layout.drawerMeasurements && layout.drawerMeasurements.length > 0 && (
            <div className="bg-[#F8F7F3] rounded-xl p-3.5 border border-[#EEEEEA]">
              <div className="text-xs font-semibold text-[#20201E] mb-2">
                {t('builder.sectionDims.drawersTitle')}
              </div>
              <div className="space-y-1.5">
                {layout.drawerMeasurements.map((dm) => (
                  <div
                    key={`draw-m-${dm.index}`}
                    className="flex items-center justify-between gap-2 text-xs bg-white px-2.5 py-1.5 rounded-lg border border-[#E5E0D5]"
                  >
                    <span className="font-medium text-[#5C5850]">
                      #{dm.index} {t('builder.sectionDims.drawerLabel')}
                    </span>
                    <span className="font-mono font-semibold text-[#20201E] tabular-nums">
                      {dm.widthCm} × {dm.heightCm} × {dm.depthCm} cm
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
