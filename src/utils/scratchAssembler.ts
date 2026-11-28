import {
  FurnitureCategoryId,
  ScratchPartKind,
  WorkbenchPart,
} from '../types/woodcraft';

export interface ScratchCatalogItem {
  kind: ScratchPartKind;
  group: 'wood' | 'upholstery' | 'functional';
  name: { uz: string; en: string; ru: string };
  defaultW: number;
  defaultH: number;
  defaultD: number;
  defaultColor: string;
}

export const WORKBENCH_W = 800;
export const WORKBENCH_H = 500;

export const SCRATCH_PART_CATALOG: ScratchCatalogItem[] = [
  {
    kind: 'wood_board',
    group: 'wood',
    name: {
      uz: "Yog'och taxta (Gorizontal)",
      en: 'Horizontal Wood Board',
      ru: 'Деревянная плита (Гориз.)',
    },
    defaultW: 160,
    defaultH: 3,
    defaultD: 55,
    defaultColor: '#A67C52',
  },
  {
    kind: 'side_panel',
    group: 'wood',
    name: {
      uz: 'Tik yon devor paneli',
      en: 'Vertical Side Panel',
      ru: 'Боковая стойка (Верт.)',
    },
    defaultW: 3,
    defaultH: 180,
    defaultD: 55,
    defaultColor: '#A67C52',
  },
  {
    kind: 'back_panel',
    group: 'wood',
    name: {
      uz: 'Orqa fanera / Devor',
      en: 'Back Plywood Panel',
      ru: 'Задняя стенка (Фанера)',
    },
    defaultW: 160,
    defaultH: 180,
    defaultD: 2,
    defaultColor: '#D8C3A5',
  },
  {
    kind: 'tabletop',
    group: 'wood',
    name: {
      uz: 'Stol usti / Stolishnitsa',
      en: 'Tabletop Slab',
      ru: 'Столешница',
    },
    defaultW: 160,
    defaultH: 4,
    defaultD: 80,
    defaultColor: '#8B5E3C',
  },
  {
    kind: 'shelf_board',
    group: 'wood',
    name: {
      uz: 'Ichki tokcha (Polka)',
      en: 'Interior Shelf',
      ru: 'Внутренняя полка',
    },
    defaultW: 76,
    defaultH: 2,
    defaultD: 50,
    defaultColor: '#D8C3A5',
  },
  {
    kind: 'frame_beam',
    group: 'wood',
    name: {
      uz: "Karkas yog'och brus",
      en: 'Timber Frame Beam',
      ru: 'Каркасный брус',
    },
    defaultW: 150,
    defaultH: 8,
    defaultD: 8,
    defaultColor: '#7A5434',
  },
  {
    kind: 'sofa_seat',
    group: 'upholstery',
    name: {
      uz: "Divan o'rindiq yostig'i",
      en: 'Sofa Seat Cushion',
      ru: 'Сиденье дивана',
    },
    defaultW: 180,
    defaultH: 24,
    defaultD: 85,
    defaultColor: '#C4B6A4',
  },
  {
    kind: 'sofa_back',
    group: 'upholstery',
    name: {
      uz: 'Divan suyanchiq yostig\'i',
      en: 'Sofa Backrest',
      ru: 'Спинка дивана',
    },
    defaultW: 180,
    defaultH: 52,
    defaultD: 20,
    defaultColor: '#B5A693',
  },
  {
    kind: 'sofa_arm',
    group: 'upholstery',
    name: {
      uz: "Divan yon qo'ltig'i",
      en: 'Sofa Armrest',
      ru: 'Подлокотник дивана',
    },
    defaultW: 20,
    defaultH: 58,
    defaultD: 85,
    defaultColor: '#A69682',
  },
  {
    kind: 'mattress',
    group: 'upholstery',
    name: {
      uz: 'Yumshoq matras bloki',
      en: 'Mattress Block',
      ru: 'Матрас блок',
    },
    defaultW: 160,
    defaultH: 24,
    defaultD: 200,
    defaultColor: '#EDEAE2',
  },
  {
    kind: 'drawer_box',
    group: 'functional',
    name: {
      uz: 'Tortma qutisi',
      en: 'Drawer Box',
      ru: 'Выдвижной ящик',
    },
    defaultW: 76,
    defaultH: 22,
    defaultD: 48,
    defaultColor: '#D8C3A5',
  },
  {
    kind: 'door_leaf',
    group: 'functional',
    name: {
      uz: 'Eshik qanoti',
      en: 'Cabinet Door Leaf',
      ru: 'Дверца шкафа',
    },
    defaultW: 52,
    defaultH: 174,
    defaultD: 2,
    defaultColor: '#EAE4D8',
  },
  {
    kind: 'glass_door',
    group: 'functional',
    name: {
      uz: 'Oynali eshik qanoti',
      en: 'Glass Door Leaf',
      ru: 'Стеклянная дверца',
    },
    defaultW: 52,
    defaultH: 174,
    defaultD: 2,
    defaultColor: '#D6E2E8',
  },
  {
    kind: 'hanging_rod',
    group: 'functional',
    name: {
      uz: 'Kiyim osgich shtanga',
      en: 'Hanging Garment Rod',
      ru: 'Штанга для одежды',
    },
    defaultW: 76,
    defaultH: 3,
    defaultD: 3,
    defaultColor: '#C2C2BC',
  },
  {
    kind: 'furniture_leg',
    group: 'functional',
    name: {
      uz: 'Mebel oyog\'i',
      en: 'Furniture Leg',
      ru: 'Мебельная ножка',
    },
    defaultW: 6,
    defaultH: 15,
    defaultD: 6,
    defaultColor: '#5C4430',
  },
  {
    kind: 'handle_piece',
    group: 'functional',
    name: {
      uz: 'Tutqich (Ruchka)',
      en: 'Metal Handle',
      ru: 'Мебельная ручка',
    },
    defaultW: 3,
    defaultH: 18,
    defaultD: 3,
    defaultColor: '#B58A5A',
  },
  {
    kind: 'led_bar',
    group: 'functional',
    name: {
      uz: 'Ichki LED yoritgich',
      en: 'Interior LED Bar',
      ru: 'LED подсветка',
    },
    defaultW: 74,
    defaultH: 2,
    defaultD: 3,
    defaultColor: '#FFD58A',
  },
];

export function createWorkbenchPart(
  kind: ScratchPartKind,
  materialId: string,
  lang: 'uz' | 'en' | 'ru',
  canvasX = WORKBENCH_W / 2,
  canvasY = WORKBENCH_H / 2
): WorkbenchPart {
  const spec = SCRATCH_PART_CATALOG.find((c) => c.kind === kind) ?? SCRATCH_PART_CATALOG[0];
  return {
    id: `wpart_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind,
    label: spec.name[lang],
    canvasX: Math.max(40, Math.min(WORKBENCH_W - 40, Math.round(canvasX))),
    canvasY: Math.max(40, Math.min(WORKBENCH_H - 40, Math.round(canvasY))),
    widthCm: spec.defaultW,
    heightCm: spec.defaultH,
    depthCm: spec.defaultD,
    materialId,
    color: spec.defaultColor,
    rotationDeg: 0,
  };
}

export function createScratchStarterKit(
  kit: 'blank' | 'sofa' | 'wardrobe' | 'table',
  materialId: string,
  lang: 'uz' | 'en' | 'ru'
): WorkbenchPart[] {
  if (kit === 'blank') return [];

  if (kit === 'sofa') {
    const baseWood = createWorkbenchPart('wood_board', materialId, lang, 400, 340);
    baseWood.widthCm = 200;
    baseWood.heightCm = 12;
    baseWood.depthCm = 85;

    const seat = createWorkbenchPart('sofa_seat', materialId, lang, 400, 260);
    seat.widthCm = 180;
    seat.heightCm = 22;
    seat.depthCm = 85;

    const back = createWorkbenchPart('sofa_back', materialId, lang, 400, 140);
    back.widthCm = 180;
    back.heightCm = 52;
    back.depthCm = 20;

    const armL = createWorkbenchPart('sofa_arm', materialId, lang, 170, 240);
    armL.widthCm = 18;
    armL.heightCm = 56;
    armL.depthCm = 85;

    const armR = createWorkbenchPart('sofa_arm', materialId, lang, 630, 240);
    armR.widthCm = 18;
    armR.heightCm = 56;
    armR.depthCm = 85;

    const leg1 = createWorkbenchPart('furniture_leg', materialId, lang, 220, 425);
    leg1.heightCm = 14;
    const leg2 = createWorkbenchPart('furniture_leg', materialId, lang, 340, 425);
    leg2.heightCm = 14;
    const leg3 = createWorkbenchPart('furniture_leg', materialId, lang, 460, 425);
    leg3.heightCm = 14;
    const leg4 = createWorkbenchPart('furniture_leg', materialId, lang, 580, 425);
    leg4.heightCm = 14;

    return [baseWood, seat, back, armL, armR, leg1, leg2, leg3, leg4];
  }

  if (kit === 'table') {
    const top = createWorkbenchPart('tabletop', materialId, lang, 400, 180);
    top.widthCm = 160;
    top.heightCm = 4;
    top.depthCm = 85;

    const beam = createWorkbenchPart('frame_beam', materialId, lang, 400, 245);
    beam.widthCm = 146;
    beam.heightCm = 8;
    beam.depthCm = 72;

    const drawer = createWorkbenchPart('drawer_box', materialId, lang, 400, 305);
    drawer.widthCm = 60;
    drawer.heightCm = 14;
    drawer.depthCm = 48;

    const leg1 = createWorkbenchPart('furniture_leg', materialId, lang, 220, 395);
    leg1.heightCm = 72;
    const leg2 = createWorkbenchPart('furniture_leg', materialId, lang, 340, 395);
    leg2.heightCm = 72;
    const leg3 = createWorkbenchPart('furniture_leg', materialId, lang, 460, 395);
    leg3.heightCm = 72;
    const leg4 = createWorkbenchPart('furniture_leg', materialId, lang, 580, 395);
    leg4.heightCm = 72;

    return [top, beam, drawer, leg1, leg2, leg3, leg4];
  }

  // Wardrobe starter loose pieces
  const sideL = createWorkbenchPart('side_panel', materialId, lang, 165, 250);
  sideL.heightCm = 190;
  sideL.depthCm = 58;

  const sideR = createWorkbenchPart('side_panel', materialId, lang, 635, 250);
  sideR.heightCm = 190;
  sideR.depthCm = 58;

  const midDiv = createWorkbenchPart('side_panel', materialId, lang, 400, 250);
  midDiv.heightCm = 186;
  midDiv.depthCm = 54;

  const topBoard = createWorkbenchPart('wood_board', materialId, lang, 400, 95);
  topBoard.widthCm = 160;
  topBoard.depthCm = 58;

  const bottomBoard = createWorkbenchPart('wood_board', materialId, lang, 400, 395);
  bottomBoard.widthCm = 160;
  bottomBoard.depthCm = 58;

  const shelf1 = createWorkbenchPart('shelf_board', materialId, lang, 285, 210);
  shelf1.widthCm = 76;
  shelf1.depthCm = 52;

  const drawer1 = createWorkbenchPart('drawer_box', materialId, lang, 285, 325);
  drawer1.widthCm = 76;
  drawer1.heightCm = 22;
  drawer1.depthCm = 48;

  const drawer2 = createWorkbenchPart('drawer_box', materialId, lang, 285, 275);
  drawer2.widthCm = 76;
  drawer2.heightCm = 22;
  drawer2.depthCm = 48;

  const rod = createWorkbenchPart('hanging_rod', materialId, lang, 515, 165);
  rod.widthCm = 76;

  const back = createWorkbenchPart('back_panel', materialId, lang, 400, 250);
  back.widthCm = 160;
  back.heightCm = 190;

  return [sideL, sideR, midDiv, topBoard, bottomBoard, shelf1, drawer1, drawer2, rod, back];
}

export interface AssembledResult {
  parts: WorkbenchPart[];
  widthCm: number;
  heightCm: number;
  depthCm: number;
  compartments: number;
  drawersCount: number;
  shelvesCount: number;
  doors: number;
  inferredCategory: FurnitureCategoryId;
}

export function assembleWorkbenchParts(rawParts: WorkbenchPart[]): AssembledResult {
  if (!rawParts.length) {
    return {
      parts: [],
      widthCm: 120,
      heightCm: 80,
      depthCm: 55,
      compartments: 1,
      drawersCount: 0,
      shelvesCount: 0,
      doors: 0,
      inferredCategory: 'custom_cabinet',
    };
  }

  const parts = rawParts.map((p) => ({ ...p }));

  const legs = parts.filter((p) => p.kind === 'furniture_leg');
  const sofaSeats = parts.filter((p) => p.kind === 'sofa_seat');
  const sofaBacks = parts.filter((p) => p.kind === 'sofa_back');
  const sofaArms = parts.filter((p) => p.kind === 'sofa_arm');
  const mattresses = parts.filter((p) => p.kind === 'mattress');
  const horizontalBoards = parts.filter((p) =>
    ['wood_board', 'tabletop', 'frame_beam'].includes(p.kind)
  );
  const sidePanels = parts.filter((p) => p.kind === 'side_panel');
  const backPanels = parts.filter((p) => p.kind === 'back_panel');
  const shelves = parts.filter((p) => p.kind === 'shelf_board');
  const drawers = parts.filter((p) => p.kind === 'drawer_box');
  const doors = parts.filter((p) => p.kind === 'door_leaf' || p.kind === 'glass_door');
  const rods = parts.filter((p) => p.kind === 'hanging_rod');
  const handles = parts.filter((p) => p.kind === 'handle_piece');
  const leds = parts.filter((p) => p.kind === 'led_bar');

  const isSofaBuild = sofaSeats.length > 0 || sofaBacks.length > 0 || sofaArms.length > 0;
  const isBedBuild = mattresses.length > 0 && !isSofaBuild;
  const isTableBuild =
    !isSofaBuild &&
    !isBedBuild &&
    sidePanels.length === 0 &&
    horizontalBoards.some((b) => b.kind === 'tabletop');

  // 1. Floor leg elevation
  const legH = legs.length > 0 ? Math.max(...legs.map((l) => l.heightCm)) / 100 : 0;
  const baseY = legH;

  // 2. Determine overall assembly Width & Depth in meters
  let mainDepthM = 0.55;
  const depthCandidates = [
    ...sofaSeats,
    ...mattresses,
    ...horizontalBoards,
    ...sidePanels,
    ...sofaArms,
  ];
  if (depthCandidates.length > 0) {
    mainDepthM = Math.max(...depthCandidates.map((p) => p.depthCm / 100));
  }

  let bodyWidthM = 1.6;
  let bodyTopY = baseY + 0.8;

  if (isSofaBuild) {
    // Snap sofa seats side-by-side along X sorted by canvasX
    const sortedSeats = [...sofaSeats].sort((a, b) => a.canvasX - b.canvasX);
    const totalSeatW = sortedSeats.reduce((s, p) => s + p.widthCm / 100, 0);
    const sortedBoards = [...horizontalBoards].sort((a, b) => a.canvasY - b.canvasY);
    const baseFrame = sortedBoards[sortedBoards.length - 1];
    const baseFrameH = baseFrame ? baseFrame.heightCm / 100 : 0;

    // Place horizontal wood base board(s) under seats
    const seatBaseY = baseY + baseFrameH;
    const seatMaxH = sortedSeats.length > 0 ? Math.max(...sortedSeats.map((s) => s.heightCm / 100)) : 0.22;
    const seatSpanW = totalSeatW > 0 ? totalSeatW : (baseFrame ? baseFrame.widthCm / 100 : 1.6);

    let cursorX = -seatSpanW / 2;
    sortedSeats.forEach((seat) => {
      const w = seat.widthCm / 100;
      const h = seat.heightCm / 100;
      const d = seat.depthCm / 100;
      seat.assembledSize = [w, h, d];
      seat.assembledPos = [cursorX + w / 2, seatBaseY + h / 2, 0];
      cursorX += w;
    });

    // Arms on left & right of seat
    const sortedArms = [...sofaArms].sort((a, b) => a.canvasX - b.canvasX);
    let leftArmW = 0;
    let rightArmW = 0;
    if (sortedArms.length === 1) {
      const arm = sortedArms[0];
      const w = arm.widthCm / 100;
      const h = arm.heightCm / 100;
      const d = arm.depthCm / 100;
      const onLeft = arm.canvasX < WORKBENCH_W / 2;
      arm.assembledSize = [w, h, d];
      arm.assembledPos = [
        onLeft ? -seatSpanW / 2 - w / 2 : seatSpanW / 2 + w / 2,
        baseY + h / 2,
        0,
      ];
      if (onLeft) leftArmW = w;
      else rightArmW = w;
    } else if (sortedArms.length >= 2) {
      sortedArms.forEach((arm, idx) => {
        const w = arm.widthCm / 100;
        const h = arm.heightCm / 100;
        const d = arm.depthCm / 100;
        const isLeft = idx < Math.ceil(sortedArms.length / 2);
        arm.assembledSize = [w, h, d];
        arm.assembledPos = [
          isLeft ? -seatSpanW / 2 - w / 2 - leftArmW : seatSpanW / 2 + w / 2 + rightArmW,
          baseY + h / 2,
          0,
        ];
        if (isLeft) leftArmW += w;
        else rightArmW += w;
      });
    }

    bodyWidthM = seatSpanW + leftArmW + rightArmW;
    const xShift = (rightArmW - leftArmW) / 2;
    // Center entire sofa around X=0
    [...sortedSeats, ...sortedArms].forEach((p) => {
      if (p.assembledPos) p.assembledPos[0] -= xShift;
    });

    // Base frame under seats/arms
    sortedBoards.forEach((b) => {
      const h = b.heightCm / 100;
      const d = Math.min(mainDepthM, b.depthCm / 100);
      b.assembledSize = [Math.max(seatSpanW, Math.min(bodyWidthM, b.widthCm / 100)), h, d];
      b.assembledPos = [0, baseY + h / 2, 0];
    });

    // Backrests snapped neatly behind seats
    const sortedBacks = [...sofaBacks].sort((a, b) => a.canvasX - b.canvasX);
    const backSpanW = sortedBacks.reduce((s, p) => s + p.widthCm / 100, 0);
    let bCursorX = -Math.min(seatSpanW, backSpanW) / 2 - xShift;
    let maxBackTop = seatBaseY + seatMaxH;
    sortedBacks.forEach((bk) => {
      const w = sortedBacks.length === 1 ? Math.max(seatSpanW, bk.widthCm / 100) : bk.widthCm / 100;
      const h = bk.heightCm / 100;
      const d = bk.depthCm / 100;
      const bottom = seatBaseY + seatMaxH * 0.35;
      bk.assembledSize = [w, h, d];
      bk.assembledPos = [
        sortedBacks.length === 1 ? -xShift : bCursorX + w / 2,
        bottom + h / 2,
        -mainDepthM / 2 + d / 2,
      ];
      maxBackTop = Math.max(maxBackTop, bottom + h);
      bCursorX += w;
    });

    // Place any drawers under sofa seat
    if (drawers.length > 0) {
      const slotW = seatSpanW / drawers.length;
      drawers.forEach((dr, idx) => {
        const w = Math.min(slotW - 0.02, dr.widthCm / 100);
        const h = Math.min(Math.max(0.12, baseFrameH + seatMaxH * 0.5), dr.heightCm / 100);
        const d = dr.depthCm / 100;
        dr.assembledSize = [w, h, d];
        dr.assembledPos = [-seatSpanW / 2 + slotW * (idx + 0.5) - xShift, baseY + h / 2 + 0.01, mainDepthM / 2 - d / 2];
      });
    }

    bodyTopY = Math.max(
      maxBackTop,
      ...sortedArms.map((a) => (a.assembledPos ? a.assembledPos[1] + (a.assembledSize?.[1] ?? 0) / 2 : 0))
    );
  } else {
    // Structural Cabinet / Table / Bed / Shelf Assembly
    const widthCandidates = [...horizontalBoards, ...mattresses, ...backPanels];
    bodyWidthM =
      widthCandidates.length > 0
        ? Math.max(...widthCandidates.map((p) => p.widthCm / 100))
        : Math.max(0.8, (sidePanels.length > 1 ? sidePanels.length - 1 : 1) * 0.75);

    // Side panels sorted left-to-right by canvasX
    const sortedSides = [...sidePanels].sort((a, b) => a.canvasX - b.canvasX);
    const maxSideH = sortedSides.length > 0 ? Math.max(...sortedSides.map((s) => s.heightCm / 100)) : 0;

    // Sort horizontal boards top-to-bottom by canvasY (smaller canvasY = higher on furniture)
    const sortedHBoards = [...horizontalBoards].sort((a, b) => a.canvasY - b.canvasY);

    let frameHeightM = maxSideH;
    if (frameHeightM === 0) {
      const mattressH = mattresses.length > 0 ? Math.max(...mattresses.map((m) => m.heightCm / 100)) : 0;
      const boardsTotalH = sortedHBoards.reduce((s, b) => s + b.heightCm / 100, 0);
      const drawersTotalH = drawers.reduce((s, d) => s + d.heightCm / 100, 0);
      frameHeightM = Math.max(0.18, mattressH + boardsTotalH + drawersTotalH);
    }

    bodyTopY = baseY + frameHeightM;

    // Snap side panels to outer left/right and inner dividers cleanly
    const bayPositionsX: number[] = [];
    if (sortedSides.length === 1) {
      const s = sortedSides[0];
      const t = s.widthCm / 100;
      const h = s.heightCm / 100;
      const x = s.canvasX < WORKBENCH_W / 2 ? -bodyWidthM / 2 + t / 2 : bodyWidthM / 2 - t / 2;
      s.assembledSize = [t, h, Math.min(mainDepthM, s.depthCm / 100)];
      s.assembledPos = [x, baseY + h / 2, 0];
      bayPositionsX.push(0);
    } else if (sortedSides.length >= 2) {
      sortedSides.forEach((s, idx) => {
        const t = s.widthCm / 100;
        const h = s.heightCm / 100;
        const frac = idx / (sortedSides.length - 1);
        const x = -bodyWidthM / 2 + t / 2 + frac * (bodyWidthM - t);
        s.assembledSize = [t, h, Math.min(mainDepthM, s.depthCm / 100)];
        s.assembledPos = [x, baseY + h / 2, 0];
      });
      for (let i = 0; i < sortedSides.length - 1; i++) {
        const x0 = sortedSides[i].assembledPos![0];
        const x1 = sortedSides[i + 1].assembledPos![0];
        bayPositionsX.push((x0 + x1) / 2);
      }
    } else {
      bayPositionsX.push(0);
    }

    // Snap horizontal boards / tabletops / beams
    sortedHBoards.forEach((b, idx) => {
      const w = Math.min(bodyWidthM, b.widthCm / 100);
      const h = b.heightCm / 100;
      const d = Math.min(mainDepthM, b.depthCm / 100);
      let yCenter = baseY + h / 2;
      if (isTableBuild) {
        yCenter = idx === 0 ? bodyTopY - h / 2 : bodyTopY - sortedHBoards[0].heightCm / 100 - h / 2;
      } else if (sortedHBoards.length === 1) {
        yCenter = b.canvasY < WORKBENCH_H / 2 ? bodyTopY - h / 2 : baseY + h / 2;
      } else {
        const frac = idx / (sortedHBoards.length - 1); // 0 = top, 1 = bottom
        yCenter = bodyTopY - h / 2 - frac * Math.max(0, frameHeightM - h);
      }
      b.assembledSize = [w, h, d];
      b.assembledPos = [0, yCenter, 0];
    });

    // Snap mattresses on top of bed base
    mattresses.forEach((m) => {
      const w = Math.min(bodyWidthM, m.widthCm / 100);
      const h = m.heightCm / 100;
      const d = m.depthCm / 100;
      const bedBaseTop = sortedHBoards.length > 0
        ? Math.max(...sortedHBoards.map((b) => b.assembledPos![1] + b.assembledSize![1] / 2))
        : baseY;
      m.assembledSize = [w, h, d];
      m.assembledPos = [0, bedBaseTop + h / 2, 0];
      bodyTopY = Math.max(bodyTopY, bedBaseTop + h);
    });

    // Back panels at rear Z
    backPanels.forEach((bp) => {
      const w = Math.min(bodyWidthM, bp.widthCm / 100);
      const h = Math.min(frameHeightM, bp.heightCm / 100);
      const d = bp.depthCm / 100;
      bp.assembledSize = [w, h, d];
      bp.assembledPos = [0, baseY + h / 2, -mainDepthM / 2 + d / 2];
    });

    // Helper: map any canvasX to closest bay center X
    const minCX = Math.min(...parts.map((p) => p.canvasX));
    const maxCX = Math.max(...parts.map((p) => p.canvasX));
    const pickBayX = (cx: number) => {
      if (bayPositionsX.length <= 1 || maxCX === minCX) return bayPositionsX[0] ?? 0;
      const norm = (cx - minCX) / (maxCX - minCX);
      const bayIdx = Math.min(bayPositionsX.length - 1, Math.floor(norm * bayPositionsX.length));
      return bayPositionsX[bayIdx];
    };

    // Drawers stacked cleanly inside their bay from bottom board upward
    const bottomBoardH =
      sortedHBoards.length > 0 ? sortedHBoards[sortedHBoards.length - 1].heightCm / 100 : 0.02;
    const drawersByBay = new Map<number, WorkbenchPart[]>();
    drawers.forEach((dr) => {
      const bx = pickBayX(dr.canvasX);
      const bayIdx = bayPositionsX.indexOf(bx);
      const list = drawersByBay.get(bayIdx) || [];
      list.push(dr);
      drawersByBay.set(bayIdx, list);
    });
    drawersByBay.forEach((list, bayIdx) => {
      list.sort((a, b) => b.canvasY - a.canvasY); // bottom-most first
      let yCursor = baseY + (isTableBuild ? frameHeightM - 0.14 : bottomBoardH) + 0.005;
      const bx = bayPositionsX[bayIdx] ?? 0;
      const maxBayW = bayPositionsX.length > 1 ? bodyWidthM / bayPositionsX.length - 0.03 : bodyWidthM - 0.04;
      list.forEach((dr) => {
        const w = Math.min(maxBayW, dr.widthCm / 100);
        const h = dr.heightCm / 100;
        const d = Math.min(mainDepthM - 0.04, dr.depthCm / 100);
        dr.assembledSize = [w, h, d];
        dr.assembledPos = [bx, yCursor + h / 2, mainDepthM / 2 - d / 2];
        yCursor += h + 0.004;
      });
    });

    // Shelves aligned in their bay at relative vertical position
    const topBoardH = sortedHBoards.length > 0 ? sortedHBoards[0].heightCm / 100 : 0.02;
    shelves.forEach((sh) => {
      const bx = pickBayX(sh.canvasX);
      const maxBayW = bayPositionsX.length > 1 ? bodyWidthM / bayPositionsX.length - 0.025 : bodyWidthM - 0.035;
      const w = Math.min(maxBayW, sh.widthCm / 100);
      const h = sh.heightCm / 100;
      const d = Math.min(mainDepthM - 0.03, sh.depthCm / 100);
      const relY = 1 - Math.max(0.15, Math.min(0.88, sh.canvasY / WORKBENCH_H));
      const yPos = baseY + bottomBoardH + relY * Math.max(0.2, frameHeightM - bottomBoardH - topBoardH);
      sh.assembledSize = [w, h, d];
      sh.assembledPos = [bx, yPos, 0];
    });

    // Hanging rods in upper zone
    rods.forEach((rod) => {
      const bx = pickBayX(rod.canvasX);
      const maxBayW = bayPositionsX.length > 1 ? bodyWidthM / bayPositionsX.length - 0.03 : bodyWidthM - 0.04;
      const w = Math.min(maxBayW, rod.widthCm / 100);
      rod.assembledSize = [w, 0.028, 0.028];
      rod.assembledPos = [bx, Math.max(baseY + 0.4, bodyTopY - 0.12), 0];
    });

    // Doors aligned across front face sorted by canvasX
    if (doors.length > 0) {
      const sortedDoors = [...doors].sort((a, b) => a.canvasX - b.canvasX);
      const doorW = (bodyWidthM - 0.008 * (sortedDoors.length + 1)) / sortedDoors.length;
      sortedDoors.forEach((door, idx) => {
        const h = Math.min(frameHeightM - 0.01, door.heightCm / 100);
        const d = door.depthCm / 100;
        const x = -bodyWidthM / 2 + 0.008 + doorW * (idx + 0.5) + idx * 0.008;
        door.assembledSize = [doorW, h, d];
        door.assembledPos = [x, baseY + frameHeightM / 2, mainDepthM / 2 + d / 2];
      });
    }
  }

  // 3. Snap Furniture Legs neatly under corners / base span
  if (legs.length > 0) {
    const insetX = Math.min(0.12, bodyWidthM * 0.14);
    const insetZ = Math.min(0.1, mainDepthM * 0.16);
    const defaultCorners: [number, number][] = [
      [-bodyWidthM / 2 + insetX, mainDepthM / 2 - insetZ],
      [bodyWidthM / 2 - insetX, mainDepthM / 2 - insetZ],
      [-bodyWidthM / 2 + insetX, -mainDepthM / 2 + insetZ],
      [bodyWidthM / 2 - insetX, -mainDepthM / 2 + insetZ],
    ];
    legs.forEach((leg, idx) => {
      const h = leg.heightCm / 100;
      const diam = Math.max(0.04, leg.widthCm / 100);
      const corner = defaultCorners[idx % defaultCorners.length];
      const extraXOffset = idx >= 4 ? (idx % 2 === 0 ? 0 : 0.25) : 0;
      leg.assembledSize = [diam, h, Math.max(0.04, leg.depthCm / 100)];
      leg.assembledPos = [corner[0] + extraXOffset, h / 2, corner[1]];
    });
  }

  // 4. Handles & LED bars
  handles.forEach((hdl, idx) => {
    const targetDoor = doors[idx % Math.max(1, doors.length)];
    const targetDrawer = drawers[idx % Math.max(1, drawers.length)];
    const target = targetDoor || targetDrawer;
    const w = hdl.widthCm / 100;
    const h = hdl.heightCm / 100;
    const d = hdl.depthCm / 100;
    hdl.assembledSize = [w, h, d];
    if (target && target.assembledPos && target.assembledSize) {
      hdl.assembledPos = [
        target.assembledPos[0],
        target.assembledPos[1],
        target.assembledPos[2] + target.assembledSize[2] / 2 + d / 2,
      ];
    } else {
      hdl.assembledPos = [0, Math.max(0.5, bodyTopY * 0.6), mainDepthM / 2 + d / 2];
    }
  });

  leds.forEach((led) => {
    const w = Math.min(bodyWidthM - 0.08, led.widthCm / 100);
    led.assembledSize = [w, 0.014, 0.02];
    led.assembledPos = [0, Math.max(0.25, bodyTopY - 0.045), mainDepthM / 2 - 0.06];
  });

  const inferredCategory: FurnitureCategoryId = isSofaBuild
    ? 'sofa_frame'
    : isBedBuild
      ? 'bed_frame'
      : isTableBuild
        ? 'table'
        : doors.some((d) => d.kind === 'glass_door')
          ? 'display_vitrine'
          : doors.length > 0
            ? 'wardrobe'
            : shelves.length > 0
              ? 'bookshelf'
              : 'custom_cabinet';

  return {
    parts,
    widthCm: Math.max(25, Math.round(bodyWidthM * 100)),
    heightCm: Math.max(20, Math.round(bodyTopY * 100)),
    depthCm: Math.max(20, Math.round(mainDepthM * 100)),
    compartments: Math.max(1, sidePanels.length > 1 ? sidePanels.length - 1 : 1),
    drawersCount: drawers.length,
    shelvesCount: shelves.length,
    doors: doors.length,
    inferredCategory,
  };
}
