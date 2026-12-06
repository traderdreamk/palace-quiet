import {
  BookOpen,
  Camera,
  CloudSnow,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Hammer,
  MessageCircleHeart,
  Settings,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MOOD_CONFIGS } from '../scene/lighting';
import { getCandleRatePerMin, getTotalGridCount, getUnlockedCount } from '../state/palaceState';
import type { CameraMode, PalaceSaveState } from '../types/palace';

interface HudTopProps {
  state: PalaceSaveState;
  zenMode: boolean;
  cameraMode: CameraMode;
  buildEditMode: boolean;
  atmosphereOpen: boolean;
  hasPendingEvent: boolean;
  onToggleAudio: () => void;
  onToggleAtmosphere: () => void;
  onToggleBuildEdit: () => void;
  onToggleCameraMode: () => void;
  onResetCamera: () => void;
  onOpenDialogue: () => void;
  onOpenEvents: () => void;
  onOpenWish: () => void;
  onCapturePhoto: () => void;
  onToggleZen: () => void;
  onOpenSettings: () => void;
}

export function HudTop({
  state,
  zenMode,
  cameraMode,
  buildEditMode,
  atmosphereOpen,
  hasPendingEvent,
  onToggleAudio,
  onToggleAtmosphere,
  onToggleBuildEdit,
  onToggleCameraMode,
  onResetCamera,
  onOpenDialogue,
  onOpenEvents,
  onOpenWish,
  onCapturePhoto,
  onToggleZen,
  onOpenSettings,
}: HudTopProps) {
  const mood = MOOD_CONFIGS[state.settings.timeOfDay];
  const unlocked = getUnlockedCount(state);
  const total = getTotalGridCount(state.expandedGrid);
  const rate = getCandleRatePerMin(state);

  return (
    <header className={`hud-top ${zenMode ? 'zen-hidden' : ''}`}>
      <div className="brand-card glass-panel">
        <div className="brand-seal">夢</div>
        <div className="brand-text">
          <div className="brand-row">
            <span className="brand-name">{state.palaceName}</span>
            <span className="brand-meta">
              {mood.shichen} · {mood.label} · 已闢 {unlocked}/{total} 境
            </span>
          </div>
          <div className="candle-pill">
            <span className="candle-dot" />
            <span>燭火 {Math.floor(state.candles)}</span>
            <span className="candle-rate">（+{rate}/分）</span>
            {state.settings.sandboxMode && <span className="sandbox-badge">隨喜沙盒</span>}
          </div>
        </div>
      </div>

      <nav className="toolbar glass-panel" aria-label="觀景與營造工具列">
        <button
          type="button"
          className="tool-btn"
          onClick={onOpenDialogue}
          title={`與${state.maidName}茶話閒聊／管理御貓與迎客`}
        >
          <MessageCircleHeart size={15} />
          <span>茶話</span>
        </button>

        <button
          type="button"
          className="tool-btn has-dot-host"
          onClick={onOpenEvents}
          title="冬夜微事件與典藏手札"
        >
          <BookOpen size={15} />
          <span>手札</span>
          {hasPendingEvent && <span className="gold-ping" aria-label="有新的冬夜微事" />}
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenWish}
          title="寫一句今日心情，放飛孔明燈"
        >
          <Flame size={15} />
          <span>放燈</span>
        </button>

        <span className="toolbar-sep" aria-hidden="true" />

        <button
          type="button"
          className={`tool-btn ${buildEditMode ? 'active' : ''}`}
          onClick={onToggleBuildEdit}
          title="開啟後可點擊既有院落旋轉或改建（快捷鍵 B）"
        >
          <Hammer size={15} />
          <span>{buildEditMode ? '修繕中' : '修繕'}</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${cameraMode === 'follow' ? 'active' : ''}`}
          onClick={onToggleCameraMode}
          title="切換全景沙盤與隨行視角（快捷鍵 F）"
        >
          <UserRound size={15} />
          <span>{cameraMode === 'follow' ? '隨行中' : '隨行'}</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${atmosphereOpen ? 'active' : ''}`}
          onClick={onToggleAtmosphere}
          title="時辰、雪勢、音景混音與 4K 畫質"
        >
          <CloudSnow size={15} />
          <span>天時</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onResetCamera}
          title="重置全景視角（快捷鍵 R）"
        >
          <Compass size={15} />
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onCapturePhoto}
          title="一鍵保存無介面 4K PNG 桌布（快捷鍵 P）"
        >
          <Camera size={15} />
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onToggleAudio}
          title={state.settings.audio.enabled ? '靜音' : '開啟冬夜音景'}
        >
          {state.settings.audio.enabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onToggleZen}
          title="純淨觀景模式（快捷鍵 H）"
        >
          {zenMode ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenSettings}
          title="擴疆、存檔備份、沙盒與操作說明"
        >
          <Settings size={15} />
        </button>
      </nav>
    </header>
  );
}
