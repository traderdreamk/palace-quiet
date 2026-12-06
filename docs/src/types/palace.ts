export type TimeOfDay = 'night' | 'dawn' | 'day' | 'dusk';

export type SnowIntensity = 'calm' | 'light' | 'heavy';

export type QualityPreset = 'ultra' | 'high' | 'soft';

export type CameraMode = 'overview' | 'follow';

export type ModuleId =
  | 'main_courtyard'
  | 'blank_snow'
  | 'courtyard_path'
  | 'plum_garden'
  | 'hex_pavilion'
  | 'lotus_pond'
  | 'pine_rockery'
  | 'corridor'
  | 'side_hall'
  | 'bamboo_grove'
  | 'lantern_plaza'
  | 'bell_tower';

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
  bloom: boolean; // 獨立後處理光暈開關（可兼顧原生 4K 與高幀率）
  showWhispers: boolean;
  sandboxMode: boolean; // 隨喜沙盒：免消耗燭火自由營造體驗
  audio: AudioSettings;
}

export interface PalaceSaveState {
  version: number;
  palaceName: string;
  candles: number;
  totalCandlesEarned: number;
  daysVisited: number;
  lastVisitDate: string; // YYYY-MM-DD
  lastSavedAt: number; // unix ms
  tiles: Record<string, TileRecord>;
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
  onMaidWhisper: (whisper: string, activity: MaidActivity) => void;
  onMaidScreenPos: (x: number, y: number, visible: boolean) => void;
  onToggleTileLight: (key: string, lightsOn: boolean) => void;
  onBellRing: () => void;
  onIncenseTouch: () => void;
  onWalkStep: () => void;
  onFpsSample?: (fps: number) => void;
}
