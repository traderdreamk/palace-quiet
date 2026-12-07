import { BASE_GRID_RADIUS, EXPANDED_GRID_RADIUS, MODULES } from '../data/modules';
import type {
  BlueprintSlot,
  CompanionId,
  JournalEntry,
  LanternColor,
  ModuleId,
  NeighborMask,
  PalaceSaveState,
  PalaceSettings,
  QualityPreset,
  Season,
  SelectedPlot,
  TileRecord,
  TileRotation,
  TimeOfDay,
  WishLanternRecord,
} from '../types/palace';

export const SAVE_STORAGE_KEY = 'rumeng_palace_save_v1';
export const SAVE_VERSION = 4;
export const STARTING_CANDLES = 24;
export const DAILY_VISIT_BONUS = 12;
export const MAX_OFFLINE_MINUTES = 480; // 離線最多累積 8 小時靜氣
export const REMODEL_DISCOUNT = 0.5;
export const EXPAND_GRID_COST = 80; // 5x5 -> 7x7 御旨擴疆費用（沙盒模式下免費）
export const MAX_WISHES = 60;

const VALID_COMPANIONS: CompanionId[] = ['gardener', 'musician', 'guard', 'teaboy', 'painter'];
const VALID_SEASONS: Season[] = ['winter', 'spring', 'summer', 'autumn'];
const VALID_LANTERN_COLORS: LanternColor[] = ['amber', 'crimson', 'jade'];

export function tileKey(gx: number, gz: number): string {
  return `${gx},${gz}`;
}

export function getGridRadius(expandedGrid: boolean): number {
  return expandedGrid ? EXPANDED_GRID_RADIUS : BASE_GRID_RADIUS;
}

export function isWithinBounds(gx: number, gz: number, radius = BASE_GRID_RADIUS): boolean {
  return Math.abs(gx) <= radius && Math.abs(gz) <= radius;
}

export function getAllGridCoords(radius = BASE_GRID_RADIUS): Array<{ gx: number; gz: number; key: string }> {
  const result: Array<{ gx: number; gz: number; key: string }> = [];
  for (let gz = -radius; gz <= radius; gz++) {
    for (let gx = -radius; gx <= radius; gx++) {
      result.push({ gx, gz, key: tileKey(gx, gz) });
    }
  }
  return result;
}

/** 計算指定地塊的四鄰已闢狀態與長廊相鄰狀態（供自動接路使用） */
export function getNeighborMask(
  tiles: Record<string, TileRecord>,
  gx: number,
  gz: number
): NeighborMask {
  const n = tiles[tileKey(gx, gz - 1)];
  const s = tiles[tileKey(gx, gz + 1)];
  const e = tiles[tileKey(gx + 1, gz)];
  const w = tiles[tileKey(gx - 1, gz)];

  const north = Boolean(n);
  const south = Boolean(s);
  const east = Boolean(e);
  const west = Boolean(w);
  const northCorridor = n?.moduleId === 'corridor';
  const southCorridor = s?.moduleId === 'corridor';
  const eastCorridor = e?.moduleId === 'corridor';
  const westCorridor = w?.moduleId === 'corridor';

  const signature = [
    north ? 1 : 0,
    south ? 1 : 0,
    east ? 1 : 0,
    west ? 1 : 0,
    '-',
    northCorridor ? 1 : 0,
    southCorridor ? 1 : 0,
    eastCorridor ? 1 : 0,
    westCorridor ? 1 : 0,
  ].join('');

  return {
    north,
    south,
    east,
    west,
    northCorridor,
    southCorridor,
    eastCorridor,
    westCorridor,
    signature,
  };
}

export function getLocalDateString(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveTimeOfDayFromClock(nowMs = Date.now()): TimeOfDay {
  const hour = new Date(nowMs).getHours();
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19) return 'dusk';
  return 'night';
}

export function createDefaultSettings(): PalaceSettings {
  return {
    season: 'winter',
    timeOfDay: 'night',
    syncRealTime: false,
    snow: 'light',
    quality: 'high',
    bloom: true,
    showWhispers: true,
    showPerimeter: true,
    catsEnabled: true,
    sandboxMode: false,
    audio: {
      enabled: true,
      master: 0.72,
      wind: 0.55,
      snow: 0.42,
      guqin: 0.58,
      chime: 0.36,
      sfx: 0.65,
    },
  };
}

export function createInitialState(nowMs = Date.now()): PalaceSaveState {
  const centerKey = tileKey(0, 0);
  return {
    version: SAVE_VERSION,
    palaceName: '入夢',
    maidName: '晚晴',
    warmth: 1,
    focusMinutes: 0,
    expandedGrid: false,
    candles: STARTING_CANDLES,
    totalCandlesEarned: STARTING_CANDLES,
    daysVisited: 1,
    lastVisitDate: getLocalDateString(nowMs),
    lastSavedAt: nowMs,
    tiles: {
      [centerKey]: {
        key: centerKey,
        gx: 0,
        gz: 0,
        moduleId: 'main_courtyard',
        rotation: 0,
        lightsOn: true,
        unlockedAt: nowMs,
      },
    },
    activeCompanions: [], // 預設純獨處，由玩家主動邀請
    journal: [],
    wishes: [],
    seenDialogueIds: [],
    blueprints: {},
    settings: createDefaultSettings(),
  };
}

export function getUnlockedCount(state: PalaceSaveState): number {
  return Object.keys(state.tiles).length;
}

export function getTotalGridCount(expandedGrid = false): number {
  const side = getGridRadius(expandedGrid) * 2 + 1;
  return side * side;
}

export function isPlotReachable(
  tiles: Record<string, TileRecord>,
  gx: number,
  gz: number,
  radius = BASE_GRID_RADIUS
): boolean {
  if (!isWithinBounds(gx, gz, radius)) return false;
  if (tiles[tileKey(gx, gz)]) return false;
  const neighbors = [
    [gx + 1, gz],
    [gx - 1, gz],
    [gx, gz + 1],
    [gx, gz - 1],
  ];
  return neighbors.some(([nx, nz]) => Boolean(tiles[tileKey(nx, nz)]));
}

export function buildSelectedPlot(state: PalaceSaveState, gx: number, gz: number): SelectedPlot {
  const key = tileKey(gx, gz);
  const tile = state.tiles[key];
  const radius = getGridRadius(state.expandedGrid);
  return {
    gx,
    gz,
    key,
    isUnlocked: Boolean(tile),
    isReachable: isPlotReachable(state.tiles, gx, gz, radius),
    tile,
  };
}

export function getCandleRatePerMin(state: PalaceSaveState): number {
  let rate = 0;
  for (const tile of Object.values(state.tiles)) {
    const def = MODULES[tile.moduleId];
    if (def) {
      rate += def.candlePerMin;
    }
  }
  return Math.round(rate * 10) / 10;
}

export function getModuleEffectiveCost(
  moduleId: ModuleId,
  isRemodel: boolean,
  sandboxMode: boolean
): number {
  if (sandboxMode) return 0;
  const def = MODULES[moduleId];
  if (!def) return 0;
  if (isRemodel) {
    return Math.max(2, Math.ceil(def.cost * REMODEL_DISCOUNT));
  }
  return def.cost;
}

export function canBuildModule(
  state: PalaceSaveState,
  gx: number,
  gz: number,
  moduleId: ModuleId
): { ok: boolean; reason?: string; cost: number; isRemodel: boolean } {
  const radius = getGridRadius(state.expandedGrid);
  if (!isWithinBounds(gx, gz, radius)) {
    return { ok: false, reason: '超出目前皇城疆界', cost: 0, isRemodel: false };
  }
  if (gx === 0 && gz === 0) {
    return { ok: false, reason: '聽雪偏院為初起之地，無法拆改', cost: 0, isRemodel: true };
  }
  const def = MODULES[moduleId];
  if (!def || !def.buildable) {
    return { ok: false, reason: '此建築無法營造', cost: 0, isRemodel: false };
  }

  const key = tileKey(gx, gz);
  const existing = state.tiles[key];
  const isRemodel = Boolean(existing);

  if (!isRemodel && !isPlotReachable(state.tiles, gx, gz, radius)) {
    return { ok: false, reason: '須先撥開相鄰地塊的雲霧', cost: def.cost, isRemodel: false };
  }

  if (existing && existing.moduleId === moduleId) {
    return { ok: false, reason: '此處已是相同院景', cost: 0, isRemodel: true };
  }

  const unlockedCount = getUnlockedCount(state);
  if (
    !state.settings.sandboxMode &&
    def.requiresUnlockedCount &&
    unlockedCount < def.requiresUnlockedCount
  ) {
    return {
      ok: false,
      reason: `需先闢開 ${def.requiresUnlockedCount} 境後方可營造`,
      cost: getModuleEffectiveCost(moduleId, isRemodel, false),
      isRemodel,
    };
  }

  const cost = getModuleEffectiveCost(moduleId, isRemodel, state.settings.sandboxMode);
  if (state.candles + 1e-6 < cost) {
    return { ok: false, reason: `尚缺 ${Math.ceil(cost - state.candles)} 燭火`, cost, isRemodel };
  }

  return { ok: true, cost, isRemodel };
}

export function applyBuildModule(
  state: PalaceSaveState,
  gx: number,
  gz: number,
  moduleId: ModuleId,
  rotation: TileRotation = 0,
  nowMs = Date.now()
): { state: PalaceSaveState; built: boolean; isRemodel: boolean; cost: number; reason?: string } {
  const check = canBuildModule(state, gx, gz, moduleId);
  if (!check.ok) {
    return { state, built: false, isRemodel: check.isRemodel, cost: check.cost, reason: check.reason };
  }
  const key = tileKey(gx, gz);
  const nextTile: TileRecord = {
    key,
    gx,
    gz,
    moduleId,
    rotation,
    lightsOn: state.tiles[key]?.lightsOn ?? true,
    unlockedAt: state.tiles[key]?.unlockedAt ?? nowMs,
  };
  return {
    built: true,
    isRemodel: check.isRemodel,
    cost: check.cost,
    state: {
      ...state,
      candles: Math.max(0, Math.round((state.candles - check.cost) * 100) / 100),
      lastSavedAt: nowMs,
      tiles: {
        ...state.tiles,
        [key]: nextTile,
      },
    },
  };
}

/** 擴疆：從 5×5（25 境）向外拓成 7×7（49 境），外紅牆與護城河同步外推 */
export function expandPalaceGrid(
  state: PalaceSaveState,
  nowMs = Date.now()
): { state: PalaceSaveState; expanded: boolean; reason?: string } {
  if (state.expandedGrid) {
    return { state, expanded: false, reason: '皇城已是 7×7（49 境）宏大疆域' };
  }
  const cost = state.settings.sandboxMode ? 0 : EXPAND_GRID_COST;
  if (state.candles + 1e-6 < cost) {
    return { state, expanded: false, reason: `尚缺 ${Math.ceil(cost - state.candles)} 燭火` };
  }
  return {
    expanded: true,
    state: {
      ...state,
      expandedGrid: true,
      candles: Math.max(0, Math.round((state.candles - cost) * 100) / 100),
      lastSavedAt: nowMs,
    },
  };
}

export function rotateTileRecord(
  state: PalaceSaveState,
  gx: number,
  gz: number,
  nowMs = Date.now()
): PalaceSaveState {
  if (gx === 0 && gz === 0) return state;
  const key = tileKey(gx, gz);
  const existing = state.tiles[key];
  if (!existing) return state;
  const nextRotation = ((existing.rotation + 1) % 4) as TileRotation;
  return {
    ...state,
    lastSavedAt: nowMs,
    tiles: {
      ...state.tiles,
      [key]: { ...existing, rotation: nextRotation },
    },
  };
}

export function toggleTileLightsRecord(
  state: PalaceSaveState,
  key: string,
  lightsOn?: boolean
): PalaceSaveState {
  const existing = state.tiles[key];
  if (!existing) return state;
  const nextOn = typeof lightsOn === 'boolean' ? lightsOn : !existing.lightsOn;
  return {
    ...state,
    tiles: {
      ...state.tiles,
      [key]: { ...existing, lightsOn: nextOn },
    },
  };
}

export function toggleCompanionRecord(state: PalaceSaveState, id: CompanionId): PalaceSaveState {
  const exists = state.activeCompanions.includes(id);
  const next = exists
    ? state.activeCompanions.filter((c) => c !== id)
    : [...state.activeCompanions, id];
  return { ...state, activeCompanions: next };
}

export function addWishLantern(
  state: PalaceSaveState,
  text: string,
  color: LanternColor,
  nowMs = Date.now()
): { state: PalaceSaveState; wish: WishLanternRecord | null } {
  const clean = text.trim().slice(0, 64);
  if (!clean) return { state, wish: null };
  const wish: WishLanternRecord = {
    id: `w_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    text: clean,
    color: VALID_LANTERN_COLORS.includes(color) ? color : 'amber',
    createdAt: nowMs,
    dateLabel: getLocalDateString(nowMs),
  };
  return {
    wish,
    state: {
      ...state,
      warmth: state.warmth + 1,
      wishes: [wish, ...state.wishes].slice(0, MAX_WISHES),
      lastSavedAt: nowMs,
    },
  };
}

export function deleteWishLantern(state: PalaceSaveState, wishId: string): PalaceSaveState {
  return {
    ...state,
    wishes: state.wishes.filter((w) => w.id !== wishId),
  };
}

export function recordJournalEvent(
  state: PalaceSaveState,
  eventId: string,
  choiceIndex: number,
  candleGain: number,
  warmthGain: number,
  nowMs = Date.now()
): PalaceSaveState {
  const existsIdx = state.journal.findIndex((j) => j.eventId === eventId);
  const entry: JournalEntry = {
    eventId,
    choiceIndex,
    unlockedAt: nowMs,
    dateLabel: getLocalDateString(nowMs),
  };
  const nextJournal =
    existsIdx >= 0
      ? state.journal.map((j, i) => (i === existsIdx ? entry : j))
      : [entry, ...state.journal];

  return {
    ...addCandles(state, candleGain),
    warmth: state.warmth + Math.max(0, warmthGain),
    journal: nextJournal,
    lastSavedAt: nowMs,
  };
}

export function recordDialogueComplete(
  state: PalaceSaveState,
  dialogueId: string,
  candleGain: number,
  warmthGain: number
): PalaceSaveState {
  const seen = state.seenDialogueIds.includes(dialogueId)
    ? state.seenDialogueIds
    : [...state.seenDialogueIds, dialogueId];
  return {
    ...addCandles(state, candleGain),
    warmth: state.warmth + Math.max(0, warmthGain),
    seenDialogueIds: seen,
  };
}

export function renameMaidRecord(state: PalaceSaveState, name: string): PalaceSaveState {
  const clean = name.trim().slice(0, 8);
  if (!clean) return state;
  return { ...state, maidName: clean };
}

export function setAllTileLights(state: PalaceSaveState, lightsOn: boolean): PalaceSaveState {
  const nextTiles: Record<string, TileRecord> = {};
  for (const [k, t] of Object.entries(state.tiles)) {
    nextTiles[k] = { ...t, lightsOn };
  }
  return { ...state, tiles: nextTiles };
}

export function saveBlueprintSlot(
  state: PalaceSaveState,
  slotId: BlueprintSlot['id'],
  label: string,
  nowMs = Date.now()
): PalaceSaveState {
  const clonedTiles: Record<string, TileRecord> = {};
  for (const [k, t] of Object.entries(state.tiles)) {
    clonedTiles[k] = { ...t };
  }
  const slot: BlueprintSlot = {
    id: slotId,
    label: label.trim().slice(0, 12) || slotId,
    savedAt: nowMs,
    dateLabel: getLocalDateString(nowMs),
    tileCount: Object.keys(clonedTiles).length,
    expandedGrid: state.expandedGrid,
    tiles: clonedTiles,
  };
  return {
    ...state,
    lastSavedAt: nowMs,
    blueprints: {
      ...state.blueprints,
      [slotId]: slot,
    },
  };
}

export function loadBlueprintSlot(
  state: PalaceSaveState,
  slotId: BlueprintSlot['id'],
  nowMs = Date.now()
): PalaceSaveState {
  const slot = state.blueprints[slotId];
  if (!slot || !slot.tiles['0,0']) return state;
  const restoredTiles: Record<string, TileRecord> = {};
  for (const [k, t] of Object.entries(slot.tiles)) {
    if (t.moduleId in MODULES) {
      restoredTiles[k] = { ...t };
    }
  }
  return {
    ...state,
    expandedGrid: slot.expandedGrid || state.expandedGrid,
    tiles: restoredTiles,
    lastSavedAt: nowMs,
  };
}

export function recordFocusSession(
  state: PalaceSaveState,
  minutes: number,
  candleReward: number
): PalaceSaveState {
  return {
    ...addCandles(state, candleReward),
    focusMinutes: state.focusMinutes + Math.max(1, Math.round(minutes)),
    warmth: state.warmth + 2,
  };
}

export function applyOfflineProgress(
  state: PalaceSaveState,
  nowMs = Date.now()
): { state: PalaceSaveState; offlineCandles: number; dailyBonus: number } {
  const elapsedMs = Math.max(0, nowMs - state.lastSavedAt);
  const elapsedMinutes = Math.min(MAX_OFFLINE_MINUTES, elapsedMs / 60000);
  const rate = getCandleRatePerMin(state);
  const offlineCandles =
    elapsedMinutes >= 2 ? Math.floor(elapsedMinutes * rate * 0.4) : 0;

  const today = getLocalDateString(nowMs);
  const isNewDay = state.lastVisitDate !== today;
  const dailyBonus = isNewDay ? DAILY_VISIT_BONUS : 0;

  if (offlineCandles === 0 && dailyBonus === 0) {
    return { state: { ...state, lastSavedAt: nowMs }, offlineCandles: 0, dailyBonus: 0 };
  }

  const gained = offlineCandles + dailyBonus;
  return {
    offlineCandles,
    dailyBonus,
    state: {
      ...state,
      candles: Math.round((state.candles + gained) * 100) / 100,
      totalCandlesEarned: Math.round((state.totalCandlesEarned + gained) * 100) / 100,
      daysVisited: isNewDay ? state.daysVisited + 1 : state.daysVisited,
      lastVisitDate: today,
      lastSavedAt: nowMs,
    },
  };
}

export function addCandles(state: PalaceSaveState, amount: number): PalaceSaveState {
  if (amount <= 0) return state;
  return {
    ...state,
    candles: Math.round((state.candles + amount) * 100) / 100,
    totalCandlesEarned: Math.round((state.totalCandlesEarned + amount) * 100) / 100,
  };
}

export function parseSaveJson(raw: string): PalaceSaveState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PalaceSaveState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.tiles) return null;
    const base = createInitialState();

    // 偵測是否包含超過 5x5 範圍的地塊，自動開啟 expandedGrid
    let hasOuterTile = Boolean(parsed.expandedGrid);
    const validTiles: Record<string, TileRecord> = {};

    for (const [, t] of Object.entries(parsed.tiles)) {
      if (
        t &&
        typeof t.gx === 'number' &&
        typeof t.gz === 'number' &&
        isWithinBounds(t.gx, t.gz, EXPANDED_GRID_RADIUS) &&
        typeof t.moduleId === 'string' &&
        t.moduleId in MODULES
      ) {
        if (Math.abs(t.gx) > BASE_GRID_RADIUS || Math.abs(t.gz) > BASE_GRID_RADIUS) {
          hasOuterTile = true;
        }
        const rot = ([0, 1, 2, 3].includes(t.rotation) ? t.rotation : 0) as TileRotation;
        validTiles[tileKey(t.gx, t.gz)] = {
          key: tileKey(t.gx, t.gz),
          gx: t.gx,
          gz: t.gz,
          moduleId: t.moduleId,
          rotation: rot,
          lightsOn: typeof t.lightsOn === 'boolean' ? t.lightsOn : true,
          unlockedAt: typeof t.unlockedAt === 'number' ? t.unlockedAt : base.lastSavedAt,
        };
      }
    }

    if (!validTiles['0,0']) {
      validTiles['0,0'] = base.tiles['0,0'];
    }

    const s = (parsed.settings ?? base.settings) as Partial<PalaceSettings>;
    const a = s.audio ?? base.settings.audio;
    const quality: QualityPreset =
      s.quality && ['ultra', 'high', 'soft'].includes(s.quality) ? s.quality : 'high';
    const defaultBloom = quality !== 'soft';

    const activeCompanions = Array.isArray(parsed.activeCompanions)
      ? parsed.activeCompanions.filter((c): c is CompanionId => VALID_COMPANIONS.includes(c))
      : [];

    const journal: JournalEntry[] = Array.isArray(parsed.journal)
      ? parsed.journal
          .filter(
            (j): j is JournalEntry =>
              Boolean(j && typeof j.eventId === 'string' && typeof j.choiceIndex === 'number')
          )
          .slice(0, 60)
      : [];

    const wishes: WishLanternRecord[] = Array.isArray(parsed.wishes)
      ? parsed.wishes
          .filter(
            (w): w is WishLanternRecord =>
              Boolean(w && typeof w.id === 'string' && typeof w.text === 'string')
          )
          .map((w) => ({
            ...w,
            text: w.text.slice(0, 64),
            color: VALID_LANTERN_COLORS.includes(w.color) ? w.color : 'amber',
            dateLabel: typeof w.dateLabel === 'string' ? w.dateLabel : base.lastVisitDate,
          }))
          .slice(0, MAX_WISHES)
      : [];

    const seenDialogueIds = Array.isArray(parsed.seenDialogueIds)
      ? parsed.seenDialogueIds.filter((id): id is string => typeof id === 'string').slice(0, 100)
      : [];

    return {
      version: SAVE_VERSION,
      palaceName:
        typeof parsed.palaceName === 'string' && parsed.palaceName.trim().length > 0
          ? parsed.palaceName.trim().slice(0, 12)
          : '入夢',
      maidName:
        typeof parsed.maidName === 'string' && parsed.maidName.trim().length > 0
          ? parsed.maidName.trim().slice(0, 8)
          : '晚晴',
      warmth:
        typeof parsed.warmth === 'number' && Number.isFinite(parsed.warmth) && parsed.warmth >= 0
          ? Math.floor(parsed.warmth)
          : 1,
      focusMinutes:
        typeof parsed.focusMinutes === 'number' && Number.isFinite(parsed.focusMinutes) && parsed.focusMinutes >= 0
          ? Math.floor(parsed.focusMinutes)
          : 0,
      expandedGrid: hasOuterTile,
      candles:
        typeof parsed.candles === 'number' && Number.isFinite(parsed.candles) && parsed.candles >= 0
          ? parsed.candles
          : base.candles,
      totalCandlesEarned:
        typeof parsed.totalCandlesEarned === 'number' && Number.isFinite(parsed.totalCandlesEarned)
          ? Math.max(parsed.totalCandlesEarned, parsed.candles ?? 0)
          : base.totalCandlesEarned,
      daysVisited:
        typeof parsed.daysVisited === 'number' && parsed.daysVisited >= 1
          ? Math.floor(parsed.daysVisited)
          : 1,
      lastVisitDate:
        typeof parsed.lastVisitDate === 'string' ? parsed.lastVisitDate : base.lastVisitDate,
      lastSavedAt:
        typeof parsed.lastSavedAt === 'number' && Number.isFinite(parsed.lastSavedAt)
          ? parsed.lastSavedAt
          : base.lastSavedAt,
      tiles: validTiles,
      activeCompanions,
      journal,
      wishes,
      seenDialogueIds,
      blueprints:
        parsed.blueprints && typeof parsed.blueprints === 'object'
          ? (parsed.blueprints as PalaceSaveState['blueprints'])
          : {},
      settings: {
        season: s.season && VALID_SEASONS.includes(s.season) ? s.season : 'winter',
        timeOfDay:
          s.timeOfDay && ['night', 'dawn', 'day', 'dusk'].includes(s.timeOfDay)
            ? s.timeOfDay
            : 'night',
        syncRealTime: Boolean(s.syncRealTime),
        snow: s.snow && ['calm', 'light', 'heavy'].includes(s.snow) ? s.snow : 'light',
        quality,
        bloom: typeof s.bloom === 'boolean' ? s.bloom : defaultBloom,
        showWhispers: typeof s.showWhispers === 'boolean' ? s.showWhispers : true,
        showPerimeter: typeof s.showPerimeter === 'boolean' ? s.showPerimeter : true,
        catsEnabled: typeof s.catsEnabled === 'boolean' ? s.catsEnabled : true,
        sandboxMode: Boolean(s.sandboxMode),
        audio: {
          enabled: typeof a.enabled === 'boolean' ? a.enabled : true,
          master: clamp01(a.master, 0.72),
          wind: clamp01(a.wind, 0.55),
          snow: clamp01(a.snow, 0.42),
          guqin: clamp01(a.guqin, 0.58),
          chime: clamp01(a.chime, 0.36),
          sfx: clamp01(a.sfx, 0.65),
        },
      },
    };
  } catch {
    return null;
  }
}

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export function loadSavedState(nowMs = Date.now()): {
  state: PalaceSaveState;
  offlineCandles: number;
  dailyBonus: number;
  isFirstVisit: boolean;
} {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return {
        state: createInitialState(nowMs),
        offlineCandles: 0,
        dailyBonus: 0,
        isFirstVisit: true,
      };
    }
    const parsed = parseSaveJson(raw);
    if (!parsed) {
      return {
        state: createInitialState(nowMs),
        offlineCandles: 0,
        dailyBonus: 0,
        isFirstVisit: true,
      };
    }
    const progressed = applyOfflineProgress(parsed, nowMs);
    return {
      ...progressed,
      isFirstVisit: false,
    };
  } catch {
    return {
      state: createInitialState(nowMs),
      offlineCandles: 0,
      dailyBonus: 0,
      isFirstVisit: true,
    };
  }
}

export function persistState(state: PalaceSaveState): void {
  try {
    const toSave: PalaceSaveState = { ...state, lastSavedAt: Date.now() };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // 忽略無痕模式或儲存空間不足錯誤
  }
}
