export type TimeOfDay = 'night' | 'dawn' | 'day' | 'dusk';

export type SnowIntensity = 'calm' | 'light' | 'heavy';

export type QualityPreset = 'ultra' | 'high' | 'soft';

export type CameraMode = 'overview' | 'follow';

export type CompanionId = 'gardener' | 'musician' | 'guard';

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
  | 'corridor'
  | 'hex_pavilion'
  | 'study_pavilion'
  | 'lotus_pond'
  | 'lantern_plaza'
  | 'side_hall'
  | 'bell_tower'
  | 'grand_hall';

export type TileRotation = 0 | 1 | 2 | 3; // 0, 90, 180, 270 degrees

export interface TileRecord {
  key: string; // `${gx},${gz}`
  gx: number;
  gz: number;
  moduleId: ModuleId;
  rotation: TileRotation;
  lightsOn: boolean;
  unlockedAt: number; // unix ms
}

/** 四鄰自動接路資訊（世界座標：北=-Z、南=+Z、東=+X、西=-X） */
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
  cost: number; // 燭火
  candlePerMin: number; // 被動靜氣產出加成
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

export interface AudioSettings {
  enabled: boolean;
  master: number; // 0..1
  wind: number; // 0..1
  snow: number; // 0..1
  guqin: number; // 0..1
  chime: number; // 0..1
  sfx: number; // 0..1
}

export interface PalaceSettings {
  timeOfDay: TimeOfDay;
  syncRealTime: boolean;
  snow: SnowIntensity;
  quality: QualityPreset;
  bloom: boolean;
  showWhispers: boolean;
  showPerimeter: boolean; // 是否顯示外紅牆、午門與護城河
  catsEnabled: boolean; // 是否顯示宮貓陪伴
  sandboxMode: boolean;
  audio: AudioSettings;
}

export interface PalaceSaveState {
  version: number;
  palaceName: string;
  maidName: string;
  warmth: number; // 與小宮女的淡淡暖意／默契（純正向累積）
  expandedGrid: boolean; // false = 5x5 (25 境), true = 7x7 (49 境)
  candles: number;
  totalCandlesEarned: number;
  daysVisited: number;
  lastVisitDate: string; // YYYY-MM-DD
  lastSavedAt: number; // unix ms
  tiles: Record<string, TileRecord>;
  activeCompanions: CompanionId[]; // 預設為空（純獨處），由玩家主動邀請或請回
  journal: JournalEntry[]; // 已收錄的皇城微事件手札
  wishes: WishLanternRecord[]; // 放飛過的孔明燈心願箋
  seenDialogueIds: string[];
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
  onToggleTileLight: (key: string, lightsOn: boolean) => void;
  onBellRing: () => void;
  onIncenseTouch: () => void;
  onWalkStep: () => void;
  onFpsSample?: (fps: number) => void;
}
