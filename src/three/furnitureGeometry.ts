import { FURNITURE_TYPE_SPECS } from '../data/catalogPresets';
import { FurnitureCategoryId, FurnitureConfig } from '../types/woodcraft';

export interface PanelBox {
  id: string;
  role: 'body' | 'doors' | 'drawers' | 'shelves' | 'accent' | 'cushion' | 'glass';
  /** Center position in meters (Y=0 is floor) */
  position: [number, number, number];
  /** Dimensions [width, height, depth] in meters */
  size: [number, number, number];
  applyPattern?: boolean;
  colorOverride?: string;
}

export interface DoorSpec {
  id: string;
  index: number;
  bayIndex: number;
  /** Pivot position in world space (meters) */
  pivotPosition: [number, number, number];
  /** Offset of door panel center relative to pivot */
  panelOffset: [number, number, number];
  size: [number, number, number];
  hingeSide: 'left' | 'right';
  style: 'hinged' | 'sliding';
  slideDirection: number; // -1 or +1 for sliding doors
  slideDistance: number;
  handleOffset: [number, number, number];
  handleOrientation: 'vertical' | 'horizontal';
  applyPattern: boolean;
  isGlazed?: boolean;
}

export interface DrawerSpec {
  id: string;
  index: number;
  position: [number, number, number];
  frontSize: [number, number, number];
  boxSize: [number, number, number];
  handleOffset: [number, number, number];
  applyPattern: boolean;
}

export interface HardwareSpec {
  id: string;
  kind: 'leg' | 'rod' | 'rod_mount' | 'led_strip' | 'mirror';
  position: [number, number, number];
  size: [number, number, number];
}

export interface TechSpec2D {
  widthCm: number;
  heightCm: number;
  depthCm: number;
  baseHeightCm: number;
  bodyHeightCm: number;
  panelThicknessMm: number;
  compartments: number;
  bayWidthCm: number;
  topCompartmentCm: number;
  drawerZoneHeightCm: number;
  drawerRowCount: number;
  shelvesPerBay: number;
  doors: number;
  doorStyle: string;
  doorWidthCm: number;
  isTable: boolean;
}

export interface CompartmentMeasurement {
  index: number;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  shelvesInside: number;
  shelfGapCm: number;
}

export interface DrawerMeasurement {
  index: number;
  widthCm: number;
  heightCm: number;
  depthCm: number;
}

export interface FurnitureLayout {
  config: FurnitureConfig;
  panels: PanelBox[];
  doors: DoorSpec[];
  drawers: DrawerSpec[];
  hardware: HardwareSpec[];
  totalPanelAreaSqm: number;
  tech2D: TechSpec2D;
  compartmentMeasurements?: CompartmentMeasurement[];
  drawerMeasurements?: DrawerMeasurement[];
}

const NO_DOOR_CATEGORIES = new Set<FurnitureCategoryId>([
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

export function sanitizeFurnitureConfig(input: FurnitureConfig): FurnitureConfig {
  const spec =
    FURNITURE_TYPE_SPECS.find((s) => s.id === input.category) ?? FURNITURE_TYPE_SPECS[0];
  const { minW, maxW, minH, maxH, minD, maxD } = spec.bounds;

  const widthCm = Math.round(Math.min(maxW, Math.max(minW, input.widthCm)));
  const heightCm = Math.round(Math.min(maxH, Math.max(minH, input.heightCm)));
  const depthCm = Math.round(Math.min(maxD, Math.max(minD, input.depthCm)));
  const panelThicknessMm = Math.round(Math.min(32, Math.max(14, input.panelThicknessMm || 18)));

  const noDoors = NO_DOOR_CATEGORIES.has(input.category);

  const maxCompartments = Math.max(1, Math.min(6, Math.floor(widthCm / 32)));
  const compartments = noDoors
    ? Math.max(1, Math.min(4, input.compartments))
    : Math.max(1, Math.min(maxCompartments, input.compartments));

  let doors = input.doorStyle === 'open' || noDoors ? 0 : Math.max(0, Math.min(6, input.doors));
  if (!noDoors && input.doorStyle === 'sliding' && doors < 2) doors = 2;
  if (!noDoors && input.doorStyle !== 'open' && doors > 0) {
    const maxDoorsByWidth = Math.max(1, Math.floor(widthCm / 22));
    doors = Math.min(doors, maxDoorsByWidth);
  }

  const supportsTop =
    !noDoors &&
    input.category !== 'desk' &&
    input.category !== 'kitchen_island' &&
    input.category !== 'bar_counter' &&
    heightCm >= 165;
  const hasTopCompartment = supportsTop ? Boolean(input.hasTopCompartment) : false;
  const topCompartmentHeightCm = hasTopCompartment
    ? Math.round(Math.min(Math.floor(heightCm * 0.28), Math.max(26, input.topCompartmentHeightCm || 40)))
    : 0;

  let maxDrawers = Math.min(8, Math.floor(heightCm / 22) * 2);
  if (input.category === 'table' || input.category === 'coffee_table') maxDrawers = 3;
  if (input.category === 'bed_frame' || input.category === 'kids_bed') maxDrawers = 4;
  if (input.category === 'dining_chair' || input.category === 'armchair' || input.category === 'sofa_frame') {
    maxDrawers = input.category === 'sofa_frame' ? 2 : 0;
  }
  if (input.category === 'dining_bench') maxDrawers = 2;
  if (input.category === 'vanity_table') maxDrawers = 4;
  if (input.category === 'desk' || input.category === 'study_station') maxDrawers = 6;
  const drawersCount = Math.max(0, Math.min(maxDrawers, input.drawersCount));

  let maxShelves = Math.min(18, compartments * 6);
  if (
    input.category === 'table' ||
    input.category === 'bed_frame' ||
    input.category === 'kids_bed' ||
    input.category === 'sofa_frame' ||
    input.category === 'armchair' ||
    input.category === 'dining_chair'
  ) {
    maxShelves = 0;
  }
  if (input.category === 'coffee_table' || input.category === 'dining_bench') {
    maxShelves = 1;
  }
  const shelvesCount = Math.max(0, Math.min(maxShelves, input.shelvesCount));

  const customSectionWidthsCm = Array.isArray(input.customSectionWidthsCm)
    ? input.customSectionWidthsCm.slice(0, compartments).map((v) => Math.max(18, Math.round(Number(v) || 40)))
    : undefined;
  const customDrawerHeightsCm = Array.isArray(input.customDrawerHeightsCm)
    ? input.customDrawerHeightsCm.slice(0, drawersCount).map((v) => Math.max(8, Math.min(40, Math.round(Number(v) || 18))))
    : undefined;

  return {
    ...input,
    widthCm,
    heightCm,
    depthCm,
    panelThicknessMm,
    compartments,
    doors,
    hasTopCompartment,
    topCompartmentHeightCm,
    drawersCount,
    shelvesCount,
    customSectionWidthsCm,
    customDrawerHeightsCm,
    hangingRod:
      !noDoors &&
      input.category !== 'desk' &&
      input.category !== 'study_station' &&
      heightCm >= 150
        ? Boolean(input.hangingRod)
        : false,
  };
}

function buildScratchAssemblyLayout(rawConfig: FurnitureConfig): FurnitureLayout {
  const scratch = rawConfig.scratchAssembly!;
  const panels: PanelBox[] = [];
  const doors: DoorSpec[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];
  const drawerMeasurements: DrawerMeasurement[] = [];
  const compartmentMeasurements: CompartmentMeasurement[] = [];

  let shelfCount = 0;
  let drawerIdx = 0;
  let doorIdx = 0;

  for (const part of scratch.parts) {
    const pos = part.assembledPos ?? [0, part.heightCm / 200, 0];
    const size = part.assembledSize ?? [
      part.widthCm / 100,
      part.heightCm / 100,
      part.depthCm / 100,
    ];

    if (part.kind === 'furniture_leg') {
      hardware.push({
        id: part.id,
        kind: 'leg',
        position: pos,
        size,
      });
    } else if (part.kind === 'hanging_rod') {
      hardware.push({
        id: part.id,
        kind: 'rod',
        position: pos,
        size,
      });
    } else if (part.kind === 'led_bar') {
      hardware.push({
        id: part.id,
        kind: 'led_strip',
        position: pos,
        size,
      });
    } else if (part.kind === 'drawer_box') {
      const [dw, dh, dd] = size;
      const frontT = Math.min(0.024, Math.max(0.016, dd * 0.05));
      drawers.push({
        id: part.id,
        index: drawerIdx,
        position: [pos[0], pos[1], pos[2] + dd / 2 - frontT / 2],
        frontSize: [dw, dh, frontT],
        boxSize: [Math.max(0.1, dw - 0.025), Math.max(0.06, dh - 0.02), Math.max(0.12, dd - frontT)],
        handleOffset: [0, 0, frontT / 2 + 0.012],
        applyPattern: rawConfig.pattern.applyToDrawers,
      });
      drawerMeasurements.push({
        index: drawerIdx,
        widthCm: Math.round(dw * 100),
        heightCm: Math.round(dh * 100),
        depthCm: Math.round(dd * 100),
      });
      drawerIdx++;
    } else if (part.kind === 'door_leaf' || part.kind === 'glass_door') {
      const [dw, dh, dt] = size;
      const hingeSide: 'left' | 'right' = doorIdx % 2 === 0 ? 'left' : 'right';
      const pivotX = hingeSide === 'left' ? pos[0] - dw / 2 : pos[0] + dw / 2;
      const offsetX = hingeSide === 'left' ? dw / 2 : -dw / 2;
      const handleX = hingeSide === 'left' ? dw / 2 - 0.045 : -dw / 2 + 0.045;
      doors.push({
        id: part.id,
        index: doorIdx,
        bayIndex: 0,
        pivotPosition: [pivotX, pos[1], pos[2]],
        panelOffset: [offsetX, 0, 0],
        size: [dw, dh, dt],
        hingeSide,
        style: 'hinged',
        slideDirection: 0,
        slideDistance: 0,
        handleOffset: [handleX, 0, dt / 2 + 0.014],
        handleOrientation: dh > 0.85 ? 'vertical' : 'horizontal',
        applyPattern: rawConfig.pattern.applyToDoors,
        isGlazed: part.kind === 'glass_door',
      });
      doorIdx++;
    } else if (part.kind === 'sofa_seat' || part.kind === 'sofa_back' || part.kind === 'sofa_arm' || part.kind === 'mattress') {
      panels.push({
        id: part.id,
        role: 'cushion',
        position: pos,
        size,
        colorOverride: part.color,
      });
    } else if (part.kind === 'shelf_board') {
      shelfCount++;
      panels.push({
        id: part.id,
        role: 'shelves',
        position: pos,
        size,
        colorOverride: part.color,
      });
    } else {
      panels.push({
        id: part.id,
        role: part.kind === 'tabletop' ? 'accent' : 'body',
        position: pos,
        size,
        applyPattern: rawConfig.pattern.applyToSides,
        colorOverride: part.color,
      });
    }
  }

  const bays = Math.max(1, rawConfig.compartments || 1);
  const bayW = Math.round((rawConfig.widthCm - 4) / bays);
  const innerD = Math.max(16, rawConfig.depthCm - 4);
  const bodyH = Math.max(20, rawConfig.heightCm - 8);
  const shelvesPerBay = Math.floor(shelfCount / bays);
  for (let b = 0; b < bays; b++) {
    compartmentMeasurements.push({
      index: b,
      widthCm: bayW,
      heightCm: bodyH,
      depthCm: innerD,
      shelvesInside: shelvesPerBay,
      shelfGapCm: Math.round(bodyH / (shelvesPerBay + 1)),
    });
  }

  return {
    config: rawConfig,
    panels,
    doors,
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, doors, drawers),
    compartmentMeasurements,
    drawerMeasurements,
    tech2D: {
      widthCm: rawConfig.widthCm,
      heightCm: rawConfig.heightCm,
      depthCm: rawConfig.depthCm,
      baseHeightCm: hardware.some((h) => h.kind === 'leg')
        ? Math.round(Math.max(...hardware.filter((h) => h.kind === 'leg').map((h) => h.size[1])) * 100)
        : 0,
      bodyHeightCm: bodyH,
      panelThicknessMm: rawConfig.panelThicknessMm,
      compartments: bays,
      bayWidthCm: bayW,
      topCompartmentCm: 0,
      drawerZoneHeightCm: drawerMeasurements.reduce((s, d) => s + d.heightCm, 0),
      drawerRowCount: drawerMeasurements.length,
      shelvesPerBay,
      doors: doors.length,
      doorStyle: doors.length > 0 ? 'hinged' : 'open',
      doorWidthCm: doors.length > 0 ? Math.round(doors[0].size[0] * 100) : 0,
      isTable: rawConfig.category === 'table',
    },
  };
}

function enrichLayoutMeasurements(layout: FurnitureLayout): FurnitureLayout {
  if (!layout.drawerMeasurements) {
    layout.drawerMeasurements = layout.drawers.map((dr, idx) => ({
      index: idx,
      widthCm: Math.max(10, Math.round(dr.frontSize[0] * 100)),
      heightCm: Math.max(8, Math.round(dr.frontSize[1] * 100)),
      depthCm: Math.max(15, Math.round(dr.boxSize[2] * 100)),
    }));
  }
  if (!layout.compartmentMeasurements) {
    const spec = layout.tech2D;
    const bays = Math.max(1, spec.compartments || 1);
    const customW = layout.config.customSectionWidthsCm;
    const totalInnerW = Math.max(20, spec.widthCm - Math.round((layout.config.panelThicknessMm / 10) * (bays + 1)));
    const rawSum = customW && customW.length === bays ? customW.reduce((s, v) => s + v, 0) : 0;

    layout.compartmentMeasurements = Array.from({ length: bays }, (_, idx) => {
      const bayW =
        rawSum > 0 && customW
          ? Math.max(16, Math.round((customW[idx] / rawSum) * totalInnerW))
          : Math.max(16, spec.bayWidthCm || Math.round(totalInnerW / bays));
      const shelvesIn = Math.max(0, Math.round(spec.shelvesPerBay || 0));
      const usableH = Math.max(20, spec.bodyHeightCm - (spec.drawerZoneHeightCm || 0) - (spec.topCompartmentCm || 0));
      return {
        index: idx,
        widthCm: bayW,
        heightCm: usableH,
        depthCm: Math.max(18, spec.depthCm - 4),
        shelvesInside: shelvesIn,
        shelfGapCm: Math.round(usableH / (shelvesIn + 1)),
      };
    });
  }
  return layout;
}

export function computeFurnitureLayout(rawConfig: FurnitureConfig): FurnitureLayout {
  if (
    rawConfig.scratchAssembly?.enabled &&
    rawConfig.scratchAssembly.assembled &&
    rawConfig.scratchAssembly.parts.length > 0
  ) {
    return buildScratchAssemblyLayout(rawConfig);
  }

  const cfg = sanitizeFurnitureConfig(rawConfig);
  const W = cfg.widthCm / 100;
  const H = cfg.heightCm / 100;
  const D = cfg.depthCm / 100;
  const T = cfg.panelThicknessMm / 1000;
  const gap = 0.003;

  let layout: FurnitureLayout;
  switch (cfg.category) {
    case 'table':
    case 'coffee_table':
    case 'bar_counter':
      layout = buildTableArchitecture(cfg, W, H, D, T, gap);
      break;
    case 'bed_frame':
    case 'kids_bed':
      layout = buildBedArchitecture(cfg, W, H, D, T, gap);
      break;
    case 'sofa_frame':
    case 'armchair':
      layout = buildSofaArchitecture(cfg, W, H, D, T, gap);
      break;
    case 'dining_chair':
      layout = buildDiningChairArchitecture(cfg, W, H, D, T);
      break;
    case 'dining_bench':
      layout = buildBenchArchitecture(cfg, W, H, D, T, gap);
      break;
    case 'desk':
    case 'study_station':
      layout = buildDeskArchitecture(cfg, W, H, D, T, gap);
      break;
    case 'vanity_table':
      layout = buildVanityArchitecture(cfg, W, H, D, T, gap);
      break;
    case 'hallway_rack':
      layout = buildHallwayArchitecture(cfg, W, H, D, T, gap);
      break;
    default:
      layout = buildCabinetArchitecture(cfg, W, H, D, T, gap);
      break;
  }
  return enrichLayoutMeasurements(layout);
}

function addCornerLegs(
  hardware: HardwareSpec[],
  W: number,
  D: number,
  legH: number,
  inset: number,
  diameter: number
) {
  const legPositions: [number, number][] = [
    [-W / 2 + inset, -D / 2 + inset],
    [W / 2 - inset, -D / 2 + inset],
    [-W / 2 + inset, D / 2 - inset],
    [W / 2 - inset, D / 2 - inset],
  ];
  legPositions.forEach(([lx, lz], i) => {
    hardware.push({
      id: `leg_${i}`,
      kind: 'leg',
      position: [lx, legH / 2, lz],
      size: [diameter, legH, diameter],
    });
  });
}

function buildTableArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const doors: DoorSpec[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const isCoffee = cfg.category === 'coffee_table';
  const isBar = cfg.category === 'bar_counter';
  const topThick = Math.max(T, 0.028);
  const apronH = isBar ? Math.min(0.65, H * 0.62) : cfg.drawersCount > 0 ? 0.13 : 0.07;
  const legH = Math.max(0.24, H - topThick);
  const legInset = isBar ? 0.05 : 0.06;

  // Tabletop
  panels.push({
    id: 'table_top',
    role: 'body',
    position: [0, H - topThick / 2, 0],
    size: [W, topThick, D],
    applyPattern: cfg.pattern.applyToSides,
  });

  if (isBar) {
    // Architectural bar counter: raised front gallery apron + footrest rail + interior shelves
    const barBodyW = W - legInset * 2;
    const barBodyD = D * 0.72;
    const basePlinthH = 0.08;
    const cabinetH = H - topThick - basePlinthH;
    panels.push(
      {
        id: 'bar_plinth',
        role: 'body',
        position: [0, basePlinthH / 2, -0.02],
        size: [barBodyW, basePlinthH, barBodyD],
      },
      {
        id: 'bar_front_wall',
        role: 'accent',
        position: [0, basePlinthH + cabinetH / 2, barBodyD / 2 - T / 2],
        size: [barBodyW, cabinetH, T],
        applyPattern: cfg.pattern.applyToSides || cfg.pattern.applyToDoors,
      },
      {
        id: 'bar_side_l',
        role: 'body',
        position: [-barBodyW / 2 + T / 2, basePlinthH + cabinetH / 2, -0.02],
        size: [T, cabinetH, barBodyD],
      },
      {
        id: 'bar_side_r',
        role: 'body',
        position: [barBodyW / 2 - T / 2, basePlinthH + cabinetH / 2, -0.02],
        size: [T, cabinetH, barBodyD],
      }
    );

    const shelfCount = Math.max(1, Math.min(3, cfg.shelvesCount));
    for (let s = 1; s <= shelfCount; s++) {
      const sy = basePlinthH + (s * cabinetH) / (shelfCount + 1);
      panels.push({
        id: `bar_shelf_${s}`,
        role: 'shelves',
        position: [0, sy, -0.02],
        size: [barBodyW - T * 2, T, barBodyD - T],
      });
    }

    // Footrest rail on customer side
    hardware.push({
      id: 'bar_footrest',
      kind: 'rod',
      position: [0, 0.2, D / 2 - 0.04],
      size: [barBodyW, 0.026, 0.026],
    });
    hardware.push(
      {
        id: 'bar_foot_l',
        kind: 'rod_mount',
        position: [-barBodyW / 2 + 0.04, 0.2, D / 2 - 0.07],
        size: [0.025, 0.025, 0.08],
      },
      {
        id: 'bar_foot_r',
        kind: 'rod_mount',
        position: [barBodyW / 2 - 0.04, 0.2, D / 2 - 0.07],
        size: [0.025, 0.025, 0.08],
      }
    );

    if (cfg.hardware.ledLighting) {
      hardware.push({
        id: 'bar_led',
        kind: 'led_strip',
        position: [0, H - topThick - 0.015, D / 2 - 0.03],
        size: [barBodyW - 0.08, 0.012, 0.016],
      });
    }
  } else {
    addCornerLegs(hardware, W, D, legH, legInset, isCoffee ? 0.044 : 0.055);

    const apronY = H - topThick - apronH / 2;
    const apronW = W - legInset * 2;
    const apronD = D - legInset * 2;
    panels.push(
      {
        id: 'apron_back',
        role: 'accent',
        position: [0, apronY, -apronD / 2 + T / 2],
        size: [apronW, apronH, T],
        applyPattern: cfg.pattern.applyToAccent,
      },
      {
        id: 'apron_left',
        role: 'accent',
        position: [-apronW / 2 + T / 2, apronY, 0],
        size: [T, apronH, apronD],
      },
      {
        id: 'apron_right',
        role: 'accent',
        position: [apronW / 2 - T / 2, apronY, 0],
        size: [T, apronH, apronD],
      }
    );

    if (cfg.drawersCount > 0) {
      const count = Math.min(3, cfg.drawersCount);
      const slotW = (apronW - T * 2 - gap * (count + 1)) / count;
      for (let i = 0; i < count; i++) {
        const dx = -apronW / 2 + T + gap + slotW / 2 + i * (slotW + gap);
        drawers.push({
          id: `table_drawer_${i}`,
          index: i,
          position: [dx, apronY, apronD / 2 - T / 2],
          frontSize: [slotW, apronH - gap * 2, T],
          boxSize: [slotW - 0.02, apronH - 0.03, apronD * 0.72],
          handleOffset: [0, 0, T / 2 + 0.012],
          applyPattern: cfg.pattern.applyToDrawers,
        });
      }
    } else {
      panels.push({
        id: 'apron_front',
        role: 'accent',
        position: [0, apronY, apronD / 2 - T / 2],
        size: [apronW, apronH, T],
        applyPattern: cfg.pattern.applyToAccent,
      });
    }

    if (isCoffee && cfg.shelvesCount > 0) {
      panels.push({
        id: 'coffee_lower_shelf',
        role: 'shelves',
        position: [0, Math.max(0.1, H * 0.3), 0],
        size: [apronW - 0.02, T, apronD - 0.02],
      });
    }
  }

  return {
    config: cfg,
    panels,
    doors,
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, doors, drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(legH * 100),
      bodyHeightCm: Math.round((topThick + (isBar ? 40 : apronH)) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cfg.compartments,
      bayWidthCm: Math.round(((W - legInset * 2) / Math.max(1, cfg.drawersCount || 1)) * 100),
      topCompartmentCm: 0,
      drawerZoneHeightCm: cfg.drawersCount > 0 ? Math.round(apronH * 100) : 0,
      drawerRowCount: cfg.drawersCount > 0 ? 1 : 0,
      shelvesPerBay: isCoffee && cfg.shelvesCount > 0 ? 1 : 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: true,
    },
  };
}

function buildBedArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const doors: DoorSpec[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const isKids = cfg.category === 'kids_bed';
  const legH = cfg.hardware.legStyle === 'plinth' ? 0.04 : 0.12;
  const railH = cfg.drawersCount > 0 ? 0.28 : 0.22;
  const frameBottomY = legH;
  const headThick = Math.max(T * 1.6, 0.038);

  if (cfg.hardware.legStyle !== 'plinth') {
    addCornerLegs(hardware, W, D, legH, 0.06, 0.05);
  }

  // Headboard (tall back structure at -Z)
  panels.push({
    id: 'bed_headboard',
    role: 'accent',
    position: [0, H / 2, -D / 2 + headThick / 2],
    size: [W, H, headThick],
    applyPattern: cfg.pattern.applyToAccent || cfg.pattern.applyToDoors,
  });
  // Headboard crown cap
  panels.push({
    id: 'bed_head_cap',
    role: 'body',
    position: [0, H - T / 2, -D / 2 + headThick / 2],
    size: [W + 0.02, T, headThick + 0.015],
  });

  // Side rails & footboard
  const railLen = D - headThick;
  const railCenterZ = headThick / 2;
  const footH = isKids ? railH + 0.14 : railH;

  panels.push(
    {
      id: 'bed_rail_left',
      role: 'body',
      position: [-W / 2 + T / 2, frameBottomY + railH / 2, railCenterZ],
      size: [T, railH, railLen],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'bed_rail_right',
      role: 'body',
      position: [W / 2 - T / 2, frameBottomY + railH / 2, railCenterZ],
      size: [T, railH, railLen],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'bed_footboard',
      role: 'body',
      position: [0, frameBottomY + footH / 2, D / 2 - T / 2],
      size: [W, footH, T],
    }
  );

  // Kids Bed side safety guard rail
  if (isKids) {
    panels.push({
      id: 'kids_safety_rail',
      role: 'accent',
      position: [-W / 2 + T / 2, frameBottomY + railH + 0.14, -D * 0.1],
      size: [T, 0.16, railLen * 0.58],
    });
  }

  // Recessed mattress platform + minimalist mattress/pillow block
  const deckY = frameBottomY + railH * 0.78;
  panels.push({
    id: 'bed_platform',
    role: 'shelves',
    position: [0, deckY, railCenterZ],
    size: [W - T * 2, T, railLen - T],
  });
  panels.push({
    id: 'bed_mattress',
    role: 'cushion',
    position: [0, deckY + T / 2 + 0.09, railCenterZ + 0.02],
    size: [W - T * 2.6, 0.18, railLen - T * 2.2],
  });
  panels.push({
    id: 'bed_pillow',
    role: 'cushion',
    position: [0, deckY + T / 2 + 0.21, -D / 2 + headThick + 0.22],
    size: [W * 0.72, 0.09, 0.34],
  });

  // Under-bed storage drawers
  if (cfg.drawersCount > 0) {
    const count = Math.min(4, cfg.drawersCount);
    const frontDrawerCount = Math.min(2, count);
    const slotW = (W - T * 4 - gap * (frontDrawerCount + 1)) / frontDrawerCount;
    const drH = Math.max(0.14, railH - 0.06);
    for (let i = 0; i < frontDrawerCount; i++) {
      const dx = -W / 2 + T * 2 + gap + slotW / 2 + i * (slotW + gap);
      drawers.push({
        id: `bed_drawer_${i}`,
        index: i,
        position: [dx, frameBottomY + drH / 2 + 0.02, D / 2 - T / 2 + 0.004],
        frontSize: [slotW, drH, T],
        boxSize: [slotW - 0.02, drH - 0.03, 0.52],
        handleOffset: [0, 0, T / 2 + 0.012],
        applyPattern: cfg.pattern.applyToDrawers,
      });
    }
  }

  if (cfg.hardware.ledLighting) {
    hardware.push({
      id: 'bed_led',
      kind: 'led_strip',
      position: [0, H - 0.14, -D / 2 + headThick + 0.01],
      size: [W - 0.22, 0.014, 0.018],
    });
  }

  return {
    config: cfg,
    panels,
    doors,
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, doors, drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(legH * 100),
      bodyHeightCm: Math.round((H - legH) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cfg.compartments,
      bayWidthCm: Math.round((W / cfg.compartments) * 100),
      topCompartmentCm: 0,
      drawerZoneHeightCm: cfg.drawersCount > 0 ? Math.round(railH * 100) : 0,
      drawerRowCount: cfg.drawersCount > 0 ? 1 : 0,
      shelvesPerBay: 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: false,
    },
  };
}

function buildSofaArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const doors: DoorSpec[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const legH = 0.16;
  const baseFrameH = 0.14;
  const armW = Math.max(T * 2.2, 0.09);
  const armH = H * 0.68 - legH;
  const seatDeckY = legH + baseFrameH;
  const innerW = W - armW * 2;
  const cushionsCount = cfg.category === 'armchair' ? 1 : Math.max(2, Math.min(4, cfg.compartments));

  addCornerLegs(hardware, W, D, legH, 0.06, 0.044);

  // Timber base plinth & back rail
  panels.push(
    {
      id: 'sofa_base',
      role: 'body',
      position: [0, legH + baseFrameH / 2, 0],
      size: [W - 0.02, baseFrameH, D - 0.02],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'sofa_arm_l',
      role: 'body',
      position: [-W / 2 + armW / 2, legH + armH / 2, 0],
      size: [armW, armH, D],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'sofa_arm_r',
      role: 'body',
      position: [W / 2 - armW / 2, legH + armH / 2, 0],
      size: [armW, armH, D],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'sofa_back_rail',
      role: 'body',
      position: [0, legH + (H - legH) * 0.45, -D / 2 + T * 1.2],
      size: [innerW, (H - legH) * 0.72, T * 1.8],
    }
  );

  // Plush seat & backrest cushions
  const cw = (innerW - gap * (cushionsCount + 1)) / cushionsCount;
  const seatThick = 0.14;
  const backCushionH = Math.max(0.32, H - seatDeckY - seatThick + 0.04);
  for (let i = 0; i < cushionsCount; i++) {
    const cx = -innerW / 2 + gap + cw / 2 + i * (cw + gap);
    panels.push(
      {
        id: `seat_cushion_${i}`,
        role: 'cushion',
        position: [cx, seatDeckY + seatThick / 2, 0.06],
        size: [cw, seatThick, D - 0.16],
      },
      {
        id: `back_cushion_${i}`,
        role: 'cushion',
        position: [cx, seatDeckY + seatThick + backCushionH / 2 - 0.03, -D / 2 + 0.16],
        size: [cw, backCushionH, 0.16],
      }
    );
  }

  // Optional under-sofa drawers
  if (cfg.drawersCount > 0 && cfg.category === 'sofa_frame') {
    const count = Math.min(2, cfg.drawersCount);
    const dw = (innerW - gap * (count + 1)) / count;
    for (let i = 0; i < count; i++) {
      const dx = -innerW / 2 + gap + dw / 2 + i * (dw + gap);
      drawers.push({
        id: `sofa_drawer_${i}`,
        index: i,
        position: [dx, legH + baseFrameH / 2, D / 2 - T / 2],
        frontSize: [dw, baseFrameH - 0.02, T],
        boxSize: [dw - 0.02, baseFrameH - 0.04, D * 0.6],
        handleOffset: [0, 0, T / 2 + 0.01],
        applyPattern: cfg.pattern.applyToDrawers,
      });
    }
  }

  return {
    config: cfg,
    panels,
    doors,
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, doors, drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(legH * 100),
      bodyHeightCm: Math.round((H - legH) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cushionsCount,
      bayWidthCm: Math.round((innerW / cushionsCount) * 100),
      topCompartmentCm: 0,
      drawerZoneHeightCm: cfg.drawersCount > 0 ? Math.round(baseFrameH * 100) : 0,
      drawerRowCount: cfg.drawersCount > 0 ? 1 : 0,
      shelvesPerBay: 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: false,
    },
  };
}

function buildDiningChairArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const hardware: HardwareSpec[] = [];

  const seatY = 0.45;
  const legInset = 0.04;
  const apronH = 0.06;

  // Front legs up to seat, rear stiles all the way to H
  addCornerLegs(hardware, W, D, seatY - T, legInset, 0.036);

  // Rear backrest uprights
  panels.push(
    {
      id: 'chair_stile_l',
      role: 'body',
      position: [-W / 2 + legInset, seatY + (H - seatY) / 2, -D / 2 + legInset],
      size: [0.034, H - seatY, 0.036],
    },
    {
      id: 'chair_stile_r',
      role: 'body',
      position: [W / 2 - legInset, seatY + (H - seatY) / 2, -D / 2 + legInset],
      size: [0.034, H - seatY, 0.036],
    },
    {
      id: 'chair_seat_board',
      role: 'body',
      position: [0, seatY - T / 2, 0],
      size: [W, T, D],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'chair_seat_pad',
      role: 'cushion',
      position: [0, seatY + 0.022, 0.01],
      size: [W - 0.04, 0.042, D - 0.05],
    },
    {
      id: 'chair_apron_front',
      role: 'body',
      position: [0, seatY - T - apronH / 2, D / 2 - legInset],
      size: [W - legInset * 2, apronH, T],
    },
    {
      id: 'chair_back_top_rail',
      role: 'accent',
      position: [0, H - 0.09, -D / 2 + legInset],
      size: [W - legInset * 2, 0.14, 0.028],
      applyPattern: cfg.pattern.applyToAccent,
    },
    {
      id: 'chair_back_mid_rail',
      role: 'body',
      position: [0, seatY + (H - seatY) * 0.44, -D / 2 + legInset],
      size: [W - legInset * 2, 0.08, 0.024],
    }
  );

  return {
    config: cfg,
    panels,
    doors: [],
    drawers: [],
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, [], []),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(seatY * 100),
      bodyHeightCm: Math.round((H - seatY) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: 1,
      bayWidthCm: cfg.widthCm,
      topCompartmentCm: 0,
      drawerZoneHeightCm: 0,
      drawerRowCount: 0,
      shelvesPerBay: 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: true,
    },
  };
}

function buildBenchArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const seatThick = Math.max(T, 0.028);
  const legH = H - seatThick;
  const legInset = 0.05;

  addCornerLegs(hardware, W, D, legH, legInset, 0.044);

  panels.push(
    {
      id: 'bench_top',
      role: 'body',
      position: [0, H - seatThick / 2, 0],
      size: [W, seatThick, D],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'bench_pad',
      role: 'cushion',
      position: [0, H + 0.02, 0],
      size: [W - 0.05, 0.04, D - 0.04],
    }
  );

  if (cfg.shelvesCount > 0) {
    panels.push({
      id: 'bench_shoe_shelf',
      role: 'shelves',
      position: [0, 0.14, 0],
      size: [W - legInset * 2, T, D - legInset * 2],
    });
  }

  if (cfg.drawersCount > 0) {
    const count = Math.min(2, cfg.drawersCount);
    const apronW = W - legInset * 2;
    const dw = (apronW - gap * (count + 1)) / count;
    const drH = 0.14;
    for (let i = 0; i < count; i++) {
      const dx = -apronW / 2 + gap + dw / 2 + i * (dw + gap);
      drawers.push({
        id: `bench_drawer_${i}`,
        index: i,
        position: [dx, H - seatThick - drH / 2, D / 2 - legInset],
        frontSize: [dw, drH, T],
        boxSize: [dw - 0.02, drH - 0.03, D * 0.7],
        handleOffset: [0, 0, T / 2 + 0.012],
        applyPattern: cfg.pattern.applyToDrawers,
      });
    }
  }

  return {
    config: cfg,
    panels,
    doors: [],
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, [], drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(legH * 100),
      bodyHeightCm: Math.round(seatThick * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cfg.compartments,
      bayWidthCm: Math.round((W / cfg.compartments) * 100),
      topCompartmentCm: 0,
      drawerZoneHeightCm: cfg.drawersCount > 0 ? 14 : 0,
      drawerRowCount: cfg.drawersCount > 0 ? 1 : 0,
      shelvesPerBay: cfg.shelvesCount > 0 ? 1 : 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: true,
    },
  };
}

function buildDeskArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const isStudyStation = cfg.category === 'study_station';
  const deskY = isStudyStation ? 0.75 : H;
  const topThick = Math.max(T, 0.026);
  const legH = deskY - topThick;
  const pedestalW = Math.min(0.46, W * 0.34);
  const baseH = cfg.hardware.legStyle === 'plinth' ? 0.06 : 0.1;

  // Main desktop slab
  panels.push({
    id: 'desk_top',
    role: 'body',
    position: [0, deskY - topThick / 2, 0],
    size: [W, topThick, D],
    applyPattern: cfg.pattern.applyToSides,
  });

  // Modesty back panel
  panels.push({
    id: 'desk_modesty',
    role: 'accent',
    position: [0, deskY - topThick - 0.18, -D / 2 + 0.04],
    size: [W - 0.12, 0.32, T],
  });

  const pedOnLeft = cfg.drawerPlacement === 'left';
  const pedX = pedOnLeft ? -W / 2 + pedestalW / 2 + 0.02 : W / 2 - pedestalW / 2 - 0.02;
  const openSideX = pedOnLeft ? W / 2 - 0.05 : -W / 2 + 0.05;

  // Open side architectural legs
  hardware.push(
    {
      id: 'desk_leg_f',
      kind: 'leg',
      position: [openSideX, legH / 2, D / 2 - 0.06],
      size: [0.045, legH, 0.045],
    },
    {
      id: 'desk_leg_b',
      kind: 'leg',
      position: [openSideX, legH / 2, -D / 2 + 0.06],
      size: [0.045, legH, 0.045],
    }
  );

  // Pedestal drawer cabinet
  if (cfg.drawersCount > 0) {
    const pedH = legH - baseH;
    const pedD = D - 0.06;
    panels.push(
      {
        id: 'ped_left',
        role: 'body',
        position: [pedX - pedestalW / 2 + T / 2, baseH + pedH / 2, 0],
        size: [T, pedH, pedD],
      },
      {
        id: 'ped_right',
        role: 'body',
        position: [pedX + pedestalW / 2 - T / 2, baseH + pedH / 2, 0],
        size: [T, pedH, pedD],
      },
      {
        id: 'ped_bottom',
        role: 'body',
        position: [pedX, baseH + T / 2, 0],
        size: [pedestalW - T * 2, T, pedD],
      },
      {
        id: 'ped_back',
        role: 'body',
        position: [pedX, baseH + pedH / 2, -pedD / 2 + 0.004],
        size: [pedestalW, pedH, 0.008],
      }
    );

    const rows = Math.min(4, cfg.drawersCount);
    const drH = (pedH - T - gap * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      const dy = baseH + T + gap + drH / 2 + r * (drH + gap);
      drawers.push({
        id: `desk_drawer_${r}`,
        index: r,
        position: [pedX, dy, pedD / 2 - T / 2],
        frontSize: [pedestalW - T * 2 - gap * 2, drH, T],
        boxSize: [pedestalW - T * 2 - 0.03, drH - 0.03, pedD - 0.06],
        handleOffset: [0, 0, T / 2 + 0.012],
        applyPattern: cfg.pattern.applyToDrawers,
      });
    }
  } else {
    hardware.push(
      {
        id: 'desk_leg_opp_f',
        kind: 'leg',
        position: [pedX, legH / 2, D / 2 - 0.06],
        size: [0.045, legH, 0.045],
      },
      {
        id: 'desk_leg_opp_b',
        kind: 'leg',
        position: [pedX, legH / 2, -D / 2 + 0.06],
        size: [0.045, legH, 0.045],
      }
    );
  }

  // Upper bookshelf hutch for Study Station
  if (isStudyStation && H > 1.1) {
    const hutchH = H - deskY;
    const hutchD = Math.min(0.32, D * 0.52);
    const hutchZ = -D / 2 + hutchD / 2;
    const bays = Math.max(1, Math.min(4, cfg.compartments));
    const innerW = W - T * 2;
    const bayW = (innerW - (bays - 1) * T) / bays;

    panels.push(
      {
        id: 'hutch_l',
        role: 'body',
        position: [-W / 2 + T / 2, deskY + hutchH / 2, hutchZ],
        size: [T, hutchH, hutchD],
      },
      {
        id: 'hutch_r',
        role: 'body',
        position: [W / 2 - T / 2, deskY + hutchH / 2, hutchZ],
        size: [T, hutchH, hutchD],
      },
      {
        id: 'hutch_top',
        role: 'body',
        position: [0, H - T / 2, hutchZ],
        size: [innerW, T, hutchD],
      },
      {
        id: 'hutch_back',
        role: 'body',
        position: [0, deskY + hutchH / 2, -D / 2 + 0.004],
        size: [W, hutchH, 0.008],
      }
    );

    for (let b = 1; b < bays; b++) {
      const divX = -innerW / 2 + b * bayW + (b - 0.5) * T;
      panels.push({
        id: `hutch_div_${b}`,
        role: 'body',
        position: [divX, deskY + hutchH / 2, hutchZ],
        size: [T, hutchH - T, hutchD],
      });
    }

    const rows = Math.max(1, Math.min(3, Math.ceil(cfg.shelvesCount / bays)));
    for (let s = 1; s <= rows; s++) {
      const sy = deskY + (s * hutchH) / (rows + 1);
      panels.push({
        id: `hutch_shelf_${s}`,
        role: 'shelves',
        position: [0, sy, hutchZ],
        size: [innerW, T, hutchD - 0.01],
      });
    }

    if (cfg.hardware.ledLighting) {
      hardware.push({
        id: 'hutch_led',
        kind: 'led_strip',
        position: [0, deskY + hutchH * 0.35, -D / 2 + hutchD - 0.02],
        size: [innerW - 0.1, 0.012, 0.016],
      });
    }
  }

  return {
    config: cfg,
    panels,
    doors: [],
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, [], drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(legH * 100),
      bodyHeightCm: Math.round((H - legH + topThick) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cfg.compartments,
      bayWidthCm: Math.round((W / cfg.compartments) * 100),
      topCompartmentCm: isStudyStation ? Math.round((H - deskY) * 100) : 0,
      drawerZoneHeightCm: cfg.drawersCount > 0 ? Math.round(legH * 100) : 0,
      drawerRowCount: cfg.drawersCount > 0 ? Math.min(4, cfg.drawersCount) : 0,
      shelvesPerBay: isStudyStation ? Math.max(1, Math.ceil(cfg.shelvesCount / cfg.compartments)) : 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: !isStudyStation,
    },
  };
}

function buildVanityArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const deskY = 0.76;
  const topThick = Math.max(T, 0.022);
  const apronH = 0.14;
  const legH = deskY - topThick;
  const legInset = 0.05;

  addCornerLegs(hardware, W, D, legH, legInset, 0.038);

  panels.push(
    {
      id: 'vanity_top',
      role: 'body',
      position: [0, deskY - topThick / 2, 0],
      size: [W, topThick, D],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'vanity_back_apron',
      role: 'body',
      position: [0, deskY - topThick - apronH / 2, -D / 2 + legInset],
      size: [W - legInset * 2, apronH, T],
    },
    {
      id: 'vanity_side_l',
      role: 'body',
      position: [-W / 2 + legInset, deskY - topThick - apronH / 2, 0],
      size: [T, apronH, D - legInset * 2],
    },
    {
      id: 'vanity_side_r',
      role: 'body',
      position: [W / 2 - legInset, deskY - topThick - apronH / 2, 0],
      size: [T, apronH, D - legInset * 2],
    }
  );

  // Under-counter drawers
  const dCount = Math.max(1, Math.min(4, cfg.drawersCount || 2));
  const apronW = W - legInset * 2;
  const dw = (apronW - T * 2 - gap * (dCount + 1)) / dCount;
  for (let i = 0; i < dCount; i++) {
    const dx = -apronW / 2 + T + gap + dw / 2 + i * (dw + gap);
    drawers.push({
      id: `vanity_drawer_${i}`,
      index: i,
      position: [dx, deskY - topThick - apronH / 2, D / 2 - legInset],
      frontSize: [dw, apronH - gap * 2, T],
      boxSize: [dw - 0.02, apronH - 0.03, D * 0.7],
      handleOffset: [0, 0, T / 2 + 0.012],
      applyPattern: cfg.pattern.applyToDrawers,
    });
  }

  // Architectural Mirror Frame & Mirror Glass on top
  const mirrorH = Math.max(0.45, H - deskY - 0.04);
  const mirrorW = Math.min(W * 0.72, mirrorH * 1.15);
  const mirrorY = deskY + mirrorH / 2 + 0.02;
  const mirrorZ = -D / 2 + 0.06;

  panels.push({
    id: 'vanity_mirror_frame',
    role: 'accent',
    position: [0, mirrorY, mirrorZ],
    size: [mirrorW, mirrorH, 0.03],
    applyPattern: cfg.pattern.applyToAccent,
  });
  hardware.push({
    id: 'vanity_mirror_glass',
    kind: 'mirror',
    position: [0, mirrorY, mirrorZ + 0.016],
    size: [mirrorW - 0.06, mirrorH - 0.06, 0.006],
  });

  if (cfg.hardware.ledLighting) {
    hardware.push({
      id: 'vanity_led_top',
      kind: 'led_strip',
      position: [0, mirrorY + mirrorH / 2 - 0.02, mirrorZ + 0.02],
      size: [mirrorW - 0.08, 0.012, 0.012],
    });
  }

  return {
    config: cfg,
    panels,
    doors: [],
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, [], drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(legH * 100),
      bodyHeightCm: Math.round((H - legH) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cfg.compartments,
      bayWidthCm: Math.round((W / cfg.compartments) * 100),
      topCompartmentCm: Math.round(mirrorH * 100),
      drawerZoneHeightCm: Math.round(apronH * 100),
      drawerRowCount: 1,
      shelvesPerBay: 0,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: false,
    },
  };
}

function buildHallwayArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const doors: DoorSpec[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const baseH = 0.08;
  const benchTopY = 0.48;
  const lowerBodyH = benchTopY - baseH;
  const upperZoneH = H - benchTopY;
  const slatCount = Math.max(5, Math.min(14, Math.floor(W / 0.11)));

  // Lower bench/shoe base
  panels.push(
    {
      id: 'hall_plinth',
      role: 'body',
      position: [0, baseH / 2, 0],
      size: [W - 0.04, baseH, D - 0.04],
    },
    {
      id: 'hall_bench_top',
      role: 'body',
      position: [0, benchTopY - T / 2, 0],
      size: [W, T, D],
    },
    {
      id: 'hall_side_l',
      role: 'body',
      position: [-W / 2 + T / 2, baseH + lowerBodyH / 2, 0],
      size: [T, lowerBodyH, D],
    },
    {
      id: 'hall_side_r',
      role: 'body',
      position: [W / 2 - T / 2, baseH + lowerBodyH / 2, 0],
      size: [T, lowerBodyH, D],
    },
    {
      id: 'hall_back_wall',
      role: 'body',
      position: [0, H / 2, -D / 2 + 0.012],
      size: [W, H - baseH, 0.02],
      applyPattern: cfg.pattern.applyToSides,
    }
  );

  // Slatted vertical architectural backdrop ribs
  const slatZoneW = W - 0.08;
  for (let i = 0; i < slatCount; i++) {
    const sx = -slatZoneW / 2 + (i * slatZoneW) / Math.max(1, slatCount - 1);
    panels.push({
      id: `hall_slat_${i}`,
      role: 'accent',
      position: [sx, benchTopY + upperZoneH / 2 - 0.02, -D / 2 + 0.032],
      size: [0.032, upperZoneH - 0.08, 0.024],
      applyPattern: cfg.pattern.applyToAccent,
    });
  }

  // Upper hat shelf & coat hanging rod
  const hatShelfY = H - Math.max(0.28, cfg.topCompartmentHeightCm / 100);
  const shelfD = Math.min(0.32, D * 0.72);
  panels.push(
    {
      id: 'hall_top_cap',
      role: 'body',
      position: [0, H - T / 2, -D / 2 + shelfD / 2],
      size: [W, T, shelfD],
    },
    {
      id: 'hall_hat_shelf',
      role: 'shelves',
      position: [0, hatShelfY, -D / 2 + shelfD / 2],
      size: [W, T, shelfD],
    }
  );

  hardware.push({
    id: 'hall_coat_rod',
    kind: 'rod',
    position: [0, hatShelfY - 0.09, -D / 2 + shelfD * 0.55],
    size: [W - 0.14, 0.024, 0.024],
  });

  // Lower bench shoe drawers
  const dCount = Math.max(1, Math.min(3, cfg.drawersCount || 2));
  const innerW = W - T * 2;
  const dw = (innerW - gap * (dCount + 1)) / dCount;
  for (let i = 0; i < dCount; i++) {
    const dx = -innerW / 2 + gap + dw / 2 + i * (dw + gap);
    drawers.push({
      id: `hall_drawer_${i}`,
      index: i,
      position: [dx, baseH + lowerBodyH / 2 - T / 2, D / 2 - T / 2],
      frontSize: [dw, lowerBodyH - T - gap * 2, T],
      boxSize: [dw - 0.02, lowerBodyH - T - 0.04, D - 0.06],
      handleOffset: [0, 0, T / 2 + 0.012],
      applyPattern: cfg.pattern.applyToDrawers,
    });
  }

  if (cfg.hardware.ledLighting) {
    hardware.push({
      id: 'hall_led',
      kind: 'led_strip',
      position: [0, hatShelfY - 0.015, -D / 2 + shelfD - 0.02],
      size: [W - 0.12, 0.012, 0.016],
    });
  }

  return {
    config: cfg,
    panels,
    doors,
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, doors, drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(baseH * 100),
      bodyHeightCm: Math.round((H - baseH) * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: cfg.compartments,
      bayWidthCm: Math.round((W / cfg.compartments) * 100),
      topCompartmentCm: Math.round((H - hatShelfY) * 100),
      drawerZoneHeightCm: Math.round(lowerBodyH * 100),
      drawerRowCount: 1,
      shelvesPerBay: 1,
      doors: 0,
      doorStyle: 'open',
      doorWidthCm: 0,
      isTable: false,
    },
  };
}

function buildCabinetArchitecture(
  cfg: FurnitureConfig,
  W: number,
  H: number,
  D: number,
  T: number,
  gap: number
): FurnitureLayout {
  const panels: PanelBox[] = [];
  const doors: DoorSpec[] = [];
  const drawers: DrawerSpec[] = [];
  const hardware: HardwareSpec[] = [];

  const isIsland = cfg.category === 'kitchen_island';
  const isVitrine = cfg.category === 'display_vitrine';
  const isWineRack = cfg.category === 'wine_rack';
  const isPrayer = cfg.category === 'prayer_stand';

  let baseH = 0;
  if (cfg.hardware.legStyle === 'plinth') {
    baseH = 0.08;
  } else if (cfg.hardware.legStyle === 'tapered_wood' || cfg.hardware.legStyle === 'metal_pin') {
    baseH = 0.14;
  } else {
    baseH = 0.02;
  }

  const bodyH = H - baseH;
  const bodyBottomY = baseH;
  const bodyTopY = H;
  const backThick = 0.008;
  const overhangD = isIsland ? 0.14 : 0;
  const cabinetD = D - overhangD;
  const cabinetZOffset = isIsland ? overhangD / 2 : 0;
  const innerD = cabinetD - backThick - (cfg.doorStyle === 'open' ? 0 : T + 0.01);
  const innerZCenter = cabinetZOffset + backThick / 2;

  // Base / Plinth / Legs
  if (cfg.hardware.legStyle === 'plinth') {
    panels.push(
      {
        id: 'plinth_front',
        role: 'body',
        position: [0, baseH / 2, cabinetZOffset + cabinetD / 2 - 0.035],
        size: [W - 0.02, baseH, T],
      },
      {
        id: 'plinth_back',
        role: 'body',
        position: [0, baseH / 2, cabinetZOffset - cabinetD / 2 + 0.035],
        size: [W - 0.02, baseH, T],
      },
      {
        id: 'plinth_left',
        role: 'body',
        position: [-W / 2 + T / 2 + 0.01, baseH / 2, cabinetZOffset],
        size: [T, baseH, cabinetD - 0.05],
      },
      {
        id: 'plinth_right',
        role: 'body',
        position: [W / 2 - T / 2 - 0.01, baseH / 2, cabinetZOffset],
        size: [T, baseH, cabinetD - 0.05],
      }
    );
  } else if (cfg.hardware.legStyle === 'tapered_wood' || cfg.hardware.legStyle === 'metal_pin') {
    const insetX = 0.05;
    const insetZ = 0.05;
    const legCols = W > 1.8 ? 3 : 2;
    for (let c = 0; c < legCols; c++) {
      const lx =
        legCols === 2
          ? c === 0
            ? -W / 2 + insetX
            : W / 2 - insetX
          : -W / 2 + insetX + (c * (W - insetX * 2)) / (legCols - 1);
      hardware.push(
        {
          id: `leg_f_${c}`,
          kind: 'leg',
          position: [lx, baseH / 2, cabinetZOffset + cabinetD / 2 - insetZ],
          size: [0.036, baseH, 0.036],
        },
        {
          id: `leg_b_${c}`,
          kind: 'leg',
          position: [lx, baseH / 2, cabinetZOffset - cabinetD / 2 + insetZ],
          size: [0.036, baseH, 0.036],
        }
      );
    }
  } else {
    panels.push({
      id: 'flush_glide',
      role: 'body',
      position: [0, baseH / 2, cabinetZOffset],
      size: [W - 0.02, baseH, cabinetD - 0.02],
    });
  }

  // Outer Carcass
  panels.push(
    {
      id: 'side_left',
      role: 'body',
      position: [-W / 2 + T / 2, bodyBottomY + bodyH / 2, cabinetZOffset],
      size: [T, bodyH, cabinetD],
      applyPattern: cfg.pattern.applyToSides,
    },
    {
      id: 'side_right',
      role: 'body',
      position: [W / 2 - T / 2, bodyBottomY + bodyH / 2, cabinetZOffset],
      size: [T, bodyH, cabinetD],
      applyPattern: cfg.pattern.applyToSides,
    }
  );

  const innerSpanW = W - T * 2;
  panels.push(
    {
      id: 'panel_bottom',
      role: 'body',
      position: [0, bodyBottomY + T / 2, cabinetZOffset],
      size: [innerSpanW, T, cabinetD],
    },
    {
      id: 'panel_top',
      role: isIsland ? 'accent' : 'body',
      position: [0, bodyTopY - T / 2, isIsland ? 0 : cabinetZOffset],
      size: [isIsland ? W + 0.04 : innerSpanW, isIsland ? Math.max(T, 0.034) : T, isIsland ? D : cabinetD],
      applyPattern: isIsland ? cfg.pattern.applyToAccent : false,
    },
    {
      id: 'panel_back',
      role: 'body',
      position: [0, bodyBottomY + bodyH / 2, cabinetZOffset - cabinetD / 2 + backThick / 2],
      size: [W - T, bodyH - T, backThick],
    }
  );

  // Ornamental top arch crown for Prayer Stand / Carved Console
  if (isPrayer) {
    panels.push({
      id: 'prayer_crown',
      role: 'accent',
      position: [0, bodyTopY + 0.04, cabinetZOffset - cabinetD / 2 + T],
      size: [W * 0.82, 0.08, T * 1.4],
      applyPattern: cfg.pattern.applyToAccent,
    });
  }

  const topZoneH = cfg.hasTopCompartment ? cfg.topCompartmentHeightCm / 100 : 0;
  const mainZoneBottomY = bodyBottomY + T;
  const mainZoneTopY = cfg.hasTopCompartment ? bodyTopY - T - topZoneH : bodyTopY - T;
  const mainZoneH = Math.max(0.25, mainZoneTopY - mainZoneBottomY);

  if (cfg.hasTopCompartment && topZoneH > 0.15) {
    panels.push({
      id: 'mezzanine_divider',
      role: 'shelves',
      position: [0, mainZoneTopY + T / 2, innerZCenter],
      size: [innerSpanW, T, innerD],
    });
  }

  // Vertical Compartment Dividers (supports per-section custom widths)
  const bays = cfg.compartments;
  const totalDividerThickness = Math.max(0, bays - 1) * T;
  const usableBaysSpan = Math.max(0.2, innerSpanW - totalDividerThickness);
  const customW = cfg.customSectionWidthsCm;
  const rawWTotal = customW && customW.length === bays ? customW.reduce((s, v) => s + v, 0) : 0;
  const bayWidths: number[] =
    rawWTotal > 0 && customW
      ? customW.map((wCm) => (wCm / rawWTotal) * usableBaysSpan)
      : Array(bays).fill(usableBaysSpan / bays);
  const bayWidth = usableBaysSpan / bays;

  const bayCentersX: number[] = [];
  let cursorBayX = -innerSpanW / 2;
  for (let b = 0; b < bays; b++) {
    const bw = bayWidths[b];
    bayCentersX.push(cursorBayX + bw / 2);
    if (b < bays - 1) {
      const divX = cursorBayX + bw + T / 2;
      panels.push({
        id: `divider_v_${b + 1}`,
        role: 'body',
        position: [divX, bodyBottomY + T + (bodyH - T * 2) / 2, innerZCenter],
        size: [T, bodyH - T * 2, innerD],
      });
    }
    cursorBayX += bw + T;
  }

  const getBayCenterX = (bayIdx: number) => bayCentersX[bayIdx] ?? 0;
  const getBayW = (bayIdx: number) => bayWidths[bayIdx] ?? bayWidth;

  // Drawers Layout (supports per-drawer custom heights)
  let drawerZoneHeight = 0;
  let drawerRowCount = 0;
  const bayDrawerRows: number[] = Array(bays).fill(0);
  const bayDrawerStackH: number[] = Array(bays).fill(0);
  const drawerFrontZ =
    cabinetZOffset + cabinetD / 2 - (cfg.doorStyle === 'open' ? T / 2 : T * 1.65);

  const getDrawerH = (idx: number, fallbackH: number) => {
    const customCm = cfg.customDrawerHeightsCm?.[idx];
    if (typeof customCm === 'number' && customCm >= 8 && customCm <= 40) {
      return Math.min(mainZoneH * 0.45, customCm / 100);
    }
    return fallbackH;
  };

  if (cfg.drawersCount > 0) {
    const singleDrawerH = Math.min(0.22, Math.max(0.14, mainZoneH * 0.18));
    if (cfg.drawerPlacement === 'bottom') {
      const rows = Math.ceil(cfg.drawersCount / bays);
      drawerRowCount = rows;
      const defaultTotalH = Math.min(mainZoneH * 0.68, rows * singleDrawerH + T);
      const fallbackDrawerH = (defaultTotalH - T - gap * (rows + 1)) / rows;
      const rowHeights: number[] = [];
      for (let r = 0; r < rows; r++) {
        rowHeights.push(getDrawerH(r * bays, fallbackDrawerH));
      }
      const rawStackSum = rowHeights.reduce((s, h) => s + h, 0) + gap * (rows + 1) + T;
      const scaleFactor = rawStackSum > mainZoneH * 0.72 ? (mainZoneH * 0.72 - T - gap * (rows + 1)) / Math.max(0.1, rowHeights.reduce((s, h) => s + h, 0)) : 1;

      let placed = 0;
      let yAcc = mainZoneBottomY + gap;
      for (let r = 0; r < rows; r++) {
        const rowH = rowHeights[r] * scaleFactor;
        for (let b = 0; b < bays; b++) {
          if (placed >= cfg.drawersCount) break;
          bayDrawerRows[b] = Math.max(bayDrawerRows[b], r + 1);
          const bx = getBayCenterX(b);
          const bw = getBayW(b);
          const dy = yAcc + rowH / 2;
          drawers.push({
            id: `drawer_${placed}`,
            index: placed,
            position: [bx, dy, drawerFrontZ],
            frontSize: [bw - gap * 2, rowH, T],
            boxSize: [Math.max(0.1, bw - 0.03), Math.max(0.05, rowH - 0.025), Math.max(0.2, innerD - 0.05)],
            handleOffset: [0, 0, T / 2 + 0.012],
            applyPattern: cfg.pattern.applyToDrawers,
          });
          bayDrawerStackH[b] = (yAcc + rowH) - mainZoneBottomY;
          placed++;
        }
        yAcc += rowH + gap;
      }
      drawerZoneHeight = Math.max(...bayDrawerStackH, 0) + T;
      if (drawerZoneHeight > 0.08) {
        for (let b = 0; b < bays; b++) {
          const bw = getBayW(b);
          const capY = mainZoneBottomY + bayDrawerStackH[b] + T / 2;
          if (bayDrawerRows[b] > 0 && capY < mainZoneTopY - 0.12) {
            panels.push({
              id: `drawer_cap_${b}`,
              role: 'shelves',
              position: [getBayCenterX(b), capY, innerZCenter],
              size: [bw - 0.002, T, innerD],
            });
          }
        }
      }
    } else {
      const targetBay =
        cfg.drawerPlacement === 'left'
          ? 0
          : cfg.drawerPlacement === 'right'
            ? bays - 1
            : Math.floor(bays / 2);
      const rows = Math.min(
        cfg.drawersCount,
        Math.max(1, Math.floor((mainZoneH * 0.65) / singleDrawerH))
      );
      drawerRowCount = rows;
      const fallbackDrawerH = Math.min(0.21, (mainZoneH * 0.6) / rows);
      const rowHeights = Array.from({ length: rows }, (_, r) => getDrawerH(r, fallbackDrawerH));
      const rawStackSum = rowHeights.reduce((s, h) => s + h, 0);
      const scaleFactor = rawStackSum > mainZoneH * 0.7 ? (mainZoneH * 0.7) / rawStackSum : 1;

      bayDrawerRows[targetBay] = rows;
      const bx = getBayCenterX(targetBay);
      const bw = getBayW(targetBay);
      let yAcc = mainZoneBottomY + gap;
      for (let r = 0; r < rows; r++) {
        const rowH = rowHeights[r] * scaleFactor;
        const dy = yAcc + rowH / 2;
        drawers.push({
          id: `drawer_${r}`,
          index: r,
          position: [bx, dy, drawerFrontZ],
          frontSize: [bw - gap * 2, rowH, T],
          boxSize: [Math.max(0.1, bw - 0.03), Math.max(0.05, rowH - 0.025), Math.max(0.2, innerD - 0.05)],
          handleOffset: [0, 0, T / 2 + 0.012],
          applyPattern: cfg.pattern.applyToDrawers,
        });
        yAcc += rowH + gap;
      }
      bayDrawerStackH[targetBay] = yAcc - mainZoneBottomY;
      drawerZoneHeight = bayDrawerStackH[targetBay] + T;
      const capY = mainZoneBottomY + bayDrawerStackH[targetBay] + T / 2;
      if (capY < mainZoneTopY - 0.12) {
        panels.push({
          id: `drawer_cap_${targetBay}`,
          role: 'shelves',
          position: [bx, capY, innerZCenter],
          size: [bw - 0.002, T, innerD],
        });
      }
    }
  }

  // Shelves distribution
  let shelvesPlaced = 0;
  let bayIndexCursor = 0;
  const bayShelvesCount: number[] = Array(bays).fill(0);
  const bayOrder = Array.from({ length: bays }, (_, i) => i).sort((a, b) =>
    cfg.hangingRod ? b - a : a - b
  );
  for (let s = 0; s < cfg.shelvesCount; s++) {
    const b = bayOrder[bayIndexCursor % bayOrder.length];
    bayShelvesCount[b]++;
    bayIndexCursor++;
  }

  for (let b = 0; b < bays; b++) {
    const count = bayShelvesCount[b];
    const bayDrawerOffset = bayDrawerRows[b] > 0 ? bayDrawerStackH[b] + T : 0;
    const availStart = mainZoneBottomY + bayDrawerOffset;
    const availH = Math.max(0.15, mainZoneTopY - availStart);
    const bx = getBayCenterX(b);
    const bw = getBayW(b);

    if (count > 0) {
      const step = availH / (count + 1);
      for (let k = 1; k <= count; k++) {
        const sy = availStart + k * step;
        if (sy > availStart + 0.06 && sy < mainZoneTopY - 0.06) {
          panels.push({
            id: `shelf_${b}_${k}`,
            role: 'shelves',
            position: [bx, sy, innerZCenter],
            size: [bw - 0.002, T, innerD],
          });
          shelvesPlaced++;
        }
      }
    }

    // Wine rack cubby dividers in top compartment of bay 0
    if (isWineRack && b === 0) {
      const cols = Math.max(2, Math.floor(bw / 0.11));
      for (let wc = 1; wc < cols; wc++) {
        const wx = bx - bw / 2 + (wc * bw) / cols;
        panels.push({
          id: `wine_div_${wc}`,
          role: 'shelves',
          position: [wx, availStart + availH * 0.68, innerZCenter],
          size: [T * 0.7, availH * 0.45, innerD * 0.85],
        });
      }
    }

    if (cfg.hangingRod && count <= 1 && availH >= 0.85) {
      const rodY = mainZoneTopY - 0.09;
      hardware.push(
        {
          id: `rod_${b}`,
          kind: 'rod',
          position: [bx, rodY, innerZCenter],
          size: [bw - 0.02, 0.024, 0.024],
        },
        {
          id: `rod_mount_l_${b}`,
          kind: 'rod_mount',
          position: [bx - bw / 2 + 0.015, rodY, innerZCenter],
          size: [0.02, 0.04, 0.04],
        },
        {
          id: `rod_mount_r_${b}`,
          kind: 'rod_mount',
          position: [bx + bw / 2 - 0.015, rodY, innerZCenter],
          size: [0.02, 0.04, 0.04],
        }
      );
    }

    if (cfg.hardware.ledLighting) {
      hardware.push({
        id: `led_${b}`,
        kind: 'led_strip',
        position: [bx, mainZoneTopY - 0.012, cabinetZOffset + cabinetD / 2 - T * 2.2],
        size: [bw - 0.04, 0.01, 0.018],
      });
    }
  }

  // Doors (if vitrine or open lower drawers, keep vitrine doors above bottom drawer zone if drawers exist!)
  const doorBottomTrim =
    (isVitrine || isPrayer || isWineRack) && drawerZoneHeight > 0.08 ? drawerZoneHeight : 0;
  const doorHeight = bodyH - gap * 2 - doorBottomTrim;
  const doorCenterY = bodyBottomY + doorBottomTrim + doorHeight / 2 + gap;
  const doorFrontZ = cabinetZOffset + cabinetD / 2 - T / 2 + 0.002;
  const numDoors = cfg.doorStyle === 'open' ? 0 : cfg.doors;

  if (numDoors > 0 && doorHeight > 0.25) {
    if (cfg.doorStyle === 'sliding') {
      const overlap = 0.02;
      const doorW = (W - gap * 2 + overlap * (numDoors - 1)) / numDoors;
      const trackDepthOffset = 0.022;
      for (let d = 0; d < numDoors; d++) {
        const isFrontTrack = d % 2 === 0;
        const centerX = -W / 2 + gap + doorW / 2 + d * (doorW - overlap);
        const zPos = isFrontTrack ? doorFrontZ + 0.008 : doorFrontZ - trackDepthOffset;
        const dir = d < numDoors / 2 ? 1 : -1;
        doors.push({
          id: `door_slide_${d}`,
          index: d,
          bayIndex: Math.min(bays - 1, Math.floor((d / numDoors) * bays)),
          pivotPosition: [centerX, doorCenterY, zPos],
          panelOffset: [0, 0, 0],
          size: [doorW, doorHeight, T],
          hingeSide: d % 2 === 0 ? 'left' : 'right',
          style: 'sliding',
          slideDirection: dir,
          slideDistance: doorW * 0.72,
          handleOffset: [dir > 0 ? -doorW / 2 + 0.055 : doorW / 2 - 0.055, 0, T / 2 + 0.012],
          handleOrientation: 'vertical',
          applyPattern: cfg.pattern.applyToDoors,
          isGlazed: isVitrine,
        });
      }
    } else {
      const totalGaps = (numDoors + 1) * gap;
      const doorW = (W - totalGaps) / numDoors;
      for (let d = 0; d < numDoors; d++) {
        const leftEdgeX = -W / 2 + gap + d * (doorW + gap);
        const hingeSide: 'left' | 'right' = d % 2 === 0 ? 'left' : 'right';
        const pivotX = hingeSide === 'left' ? leftEdgeX : leftEdgeX + doorW;
        const panelOffsetX = hingeSide === 'left' ? doorW / 2 : -doorW / 2;
        const handleX = hingeSide === 'left' ? doorW / 2 - 0.045 : -doorW / 2 + 0.045;
        const handleY = doorHeight > 1.2 ? -doorHeight * 0.08 : 0;

        doors.push({
          id: `door_hinge_${d}`,
          index: d,
          bayIndex: Math.min(bays - 1, Math.floor((d / numDoors) * bays)),
          pivotPosition: [pivotX, doorCenterY, doorFrontZ],
          panelOffset: [panelOffsetX, 0, 0],
          size: [doorW, doorHeight, T],
          hingeSide,
          style: 'hinged',
          slideDirection: 0,
          slideDistance: 0,
          handleOffset: [handleX, handleY, T / 2 + 0.014],
          handleOrientation: doorHeight > 0.9 ? 'vertical' : 'horizontal',
          applyPattern: cfg.pattern.applyToDoors,
          isGlazed: isVitrine,
        });
      }
    }
  }

  return {
    config: cfg,
    panels,
    doors,
    drawers,
    hardware,
    totalPanelAreaSqm: computeTotalArea(panels, doors, drawers),
    tech2D: {
      widthCm: cfg.widthCm,
      heightCm: cfg.heightCm,
      depthCm: cfg.depthCm,
      baseHeightCm: Math.round(baseH * 100),
      bodyHeightCm: Math.round(bodyH * 100),
      panelThicknessMm: cfg.panelThicknessMm,
      compartments: bays,
      bayWidthCm: Math.round(bayWidth * 100),
      topCompartmentCm: cfg.hasTopCompartment ? cfg.topCompartmentHeightCm : 0,
      drawerZoneHeightCm: Math.round(drawerZoneHeight * 100),
      drawerRowCount,
      shelvesPerBay: Math.round((shelvesPlaced / bays) * 10) / 10,
      doors: numDoors,
      doorStyle: cfg.doorStyle,
      doorWidthCm: doors.length > 0 ? Math.round(doors[0].size[0] * 100) : 0,
      isTable: false,
    },
  };
}

function computeTotalArea(
  panels: PanelBox[],
  doors: DoorSpec[],
  drawers: DrawerSpec[]
): number {
  let area = 0;
  for (const p of panels) {
    const dims = [...p.size].sort((a, b) => b - a);
    area += dims[0] * dims[1];
  }
  for (const d of doors) {
    area += d.size[0] * d.size[1];
  }
  for (const dr of drawers) {
    area += dr.frontSize[0] * dr.frontSize[1];
    area += dr.boxSize[0] * dr.boxSize[2] + 2 * (dr.boxSize[1] * dr.boxSize[2]);
  }
  return Math.round(area * 100) / 100;
}
