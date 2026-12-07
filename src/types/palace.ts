export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export type TimeOfDay = 'night' | 'dawn' | 'day' | 'dusk';

export type SnowIntensity = 'calm' | 'light' | 'heavy';

export type QualityPreset = 'ultra' | 'high' | 'soft';

export type CameraMode = 'overview' | 'follow' | 'cruise';

export type CompanionId = 'gardener' | 'musician' | 'guard' | 'teaboy' | 'painter';

export type LanternColor = 'amber' | 'crimson' | 'jade';

export type ModuleId =
  | 'main_courtyard'
  | 'blank_snow'
  | 'courtyard_path'
  | 'archway_gate'
  | 'plum_garden'
  | 'bamboo_grove'
  | 'pine_rockery'
  | 'snowman_yard'
  | 'floating_lotus'
  | 'rockery_waterfall'
  | 'corridor'
  | 'hex_pavilion'
  | 'imperial_kitchen'
  | 'study_pavilion'
  | 'lotus_pond'
  | 'lantern_plaza'
  | 'side_hall'
  | 'opera_stage'
  | 'bell_tower'
  | 'grand_hall';

export type TileRotation = 0 | 1 | 2 | 3;

export interface TileRecord {
  key: string;
  gx: number;
  gz: number;
  moduleId: ModuleId;
  rotation: TileRotation;
  lightsOn: boolean;
  unlockedAt: number;
}

export interface NeighborMask {
  north: boolean;
  south: boolean;
  east: boolean;
  west: boolean;
  northCorridor: boolean;
  southCorridor: boolean;
  eastCorridor: boolean;
  westCorridor: boolean;
  signature: string;
}

export interface ModuleDefinition {
  id: ModuleId;
  name: string;
  subtitle: string;
  description: string;
  cost: number;
  candlePerMin: number;
  category: 'core' | 'path' | 'garden' | 'architecture' | 'landmark';
  buildable: boolean;
  requiresUnlockedCount?: number;
  accentColor: string;
  whisperOnBuild: string;
}

export interface WishLanternRecord {
  id: string;
  text: string;
  color: LanternColor;
  createdAt: number;
  dateLabel: string;
}

export interface JournalEntry {
  eventId: string;
  choiceIndex: number;
  unlockedAt: number;
  dateLabel: string;
}

export interface BlueprintSlot {
  id: 'slot_a' | 'slot_b' | 'slot_c';
  label: string;
  savedAt: number;
  dateLabel: string;
  tileCount: number;
  expandedGrid: boolean;
  tiles: Record<string, TileRecord>;
}

export interface AudioSettings {
  enabled: boolean;
  master: number;
  wind: number;
  snow: number;
  guqin: number;
  chime: number;
  sfx: number;
}

export interface PalaceSettings {
  season: Season;
  timeOfDay: TimeOfDay;
  syncRealTime: boolean;
  snow: SnowIntensity; // 隨季節代表：雪勢 / 落花 / 雨勢 / 落葉
  quality: QualityPreset;
  bloom: boolean;
  showWhispers: boolean;
  showPerimeter: boolean;
  catsEnabled: boolean;
  sandboxMode: boolean;
  audio: AudioSettings;
}

export interface PalaceSaveState {
  version: number;
  palaceName: string;
  maidName: string;
  warmth: number;
  focusMinutes: number; // 累計靜心專注分鐘數
  expandedGrid: boolean;
  candles: number;
  totalCandlesEarned: number;
  daysVisited: number;
  lastVisitDate: string;
  lastSavedAt: number;
  tiles: Record<string, TileRecord>;
  activeCompanions: CompanionId[];
  journal: JournalEntry[];
  wishes: WishLanternRecord[];
  seenDialogueIds: string[];
  blueprints: Partial<Record<BlueprintSlot['id'], BlueprintSlot>>;
  settings: PalaceSettings;
}

export interface SelectedPlot {
  gx: number;
  gz: number;
  key: string;
  isUnlocked: boolean;
  isReachable: boolean;
  tile?: TileRecord;
}

export type MaidActivity = 'stroll' | 'lantern' | 'plum' | 'pond' | 'eaves' | 'bell' | 'idle';

export interface EngineCallbacks {
  onSelectPlot: (plot: SelectedPlot | null) => void;
  onMaidClick: (whisper: string) => void;
  onMaidDoubleClick: () => void;
  onMaidWhisper: (whisper: string, activity: MaidActivity) => void;
  onMaidScreenPos: (x: number, y: number, visible: boolean) => void;
  onCatPet: (catName: string, message: string) => void;
  onCompanionClick: (name: string, line: string) => void;
  onSnowmanClick: () => void;
  onOperaClick: () => void;
  onToggleTileLight: (key: string, lightsOn: boolean) => void;
  onBellRing: () => void;
  onIncenseTouch: () => void;
  onWalkStep: () => void;
  onFpsSample?: (fps: number) => void;
}
