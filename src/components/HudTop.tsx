import {
  BookOpen,
  Camera,
  CloudSnow,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Hammer,
  Hourglass,
  MessageCircleHeart,
  Orbit,
  Settings,
  Sparkles,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SEASON_LABELS } from '../data/modules';
import { MOOD_CONFIGS } from '../scene/lighting';
import { getCandleRatePerMin, getTotalGridCount, getUnlockedCount } from '../state/palaceState';
import type { CameraMode, PalaceSaveState } from '../types/palace';

interface HudTopProps {
  state: PalaceSaveState;
  zenMode: boolean;
  cameraMode: CameraMode;
  buildEditMode: boolean;
  atmosphereOpen: boolean;
  focusOpen: boolean;
  hasPendingEvent: boolean;
  onToggleAudio: () => void;
  onToggleAtmosphere: () => void;
  onToggleBuildEdit: () => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onResetCamera: () => void;
  onOpenDialogue: () => void;
  onOpenEvents: () => void;
  onOpenWish: () => void;
  onLaunchFirework: () => void;
  onToggleFocus: () => void;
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
  focusOpen,
  hasPendingEvent,
  onToggleAudio,
  onToggleAtmosphere,
  onToggleBuildEdit,
  onSetCameraMode,
  onResetCamera,
  onOpenDialogue,
  onOpenEvents,
  onOpenWish,
  onLaunchFirework,
  onToggleFocus,
  onCapturePhoto,
  onToggleZen,
  onOpenSettings,
}: HudTopProps) {
  const mood = MOOD_CONFIGS[state.settings.timeOfDay];
  const season = SEASON_LABELS[state.settings.season];
  const unlocked = getUnlockedCount(state);
  const total = getTotalGridCount(state.expandedGrid);
  const rate = getCandleRatePerMin(state);

  return (
    <header className={`hud-top ${zenMode ? 'zen-hidden' : ''}`}>
      <div className="brand-card glass-panel">
        <div className="brand-seal">{season.seal}</div>
        <div className="brand-text">
          <div className="brand-row">
            <span className="brand-name">{state.palaceName}</span>
            <span className="brand-meta">
              {season.name} · {mood.shichen}{mood.label} · {unlocked}/{total} 境
            </span>
          </div>
          <div className="candle-pill">
            <span className="candle-dot" />
            <span>燭火 {Math.floor(state.candles)}</span>
            <span className="candle-rate">（+{rate}/分）</span>
            {state.settings.sandboxMode && <span className="sandbox-badge">沙盒</span>}
          </div>
        </div>
      </div>

      <nav className="toolbar glass-panel" aria-label="觀景與營造工具列">
        <button
          type="button"
          className="tool-btn"
          onClick={onOpenDialogue}
          title={`與${state.maidName}茶話閒聊／御貓與迎客名錄`}
        >
          <MessageCircleHeart size={14} />
          <span>茶話</span>
        </button>

        <button
          type="button"
          className="tool-btn has-dot-host"
          onClick={onOpenEvents}
          title="四季微事件與典藏手札"
        >
          <BookOpen size={14} />
          <span>手札</span>
          {hasPendingEvent && <span className="gold-ping" aria-label="有新的微事件" />}
        </button>

        <button
          type="button"
          className="tool-btn"
          onClick={onOpenWish}
          title="放飛心情孔明燈與查看天燈箋錄"
        >
          <Flame size={14} />
          <span>放燈</span>
        </button>

        <button
          type="button"
          className="tool-btn icon-only"
          onClick={onLaunchFirework}
          title="燃放古風流光煙火（快捷鍵 K）"
        >
          <Sparkles size={14} />
        </button>

        <button
          type="button"
          className={`tool-btn icon-only ${focusOpen ? 'active' : ''}`}
          onClick={onToggleFocus}
          title="靜心專注鐘與 4-4-6 呼吸引導"
        >
          <Hourglass size={14} />
        </button>

        <span className="toolbar-sep" aria-hidden="true" />

        <button
          type="button"
          className={`tool-btn ${buildEditMode ? 'active' : ''}`}
          onClick={onToggleBuildEdit}
          title="修繕模式：點擊既有院落旋轉或改建（快捷鍵 B）"
        >
          <Hammer size={14} />
          <span>{buildEditMode ? '修繕中' : '修繕'}</span>
        </button>

        <button
          type="button"
          className={`tool-btn ${atmosphereOpen ? 'active' : ''}`}
          onClick={onToggleAtmosphere}
          title="四季、時辰、天氣、音景混音與 4K 畫質"
        >
          <CloudSnow size={14} />
          <span>天時</span>
        </button>

        <button
          type="button"
          className={`tool-btn icon-only ${cameraMode === 'follow' ? 'active' : ''}`}
          onClick={() => onSetCameraMode(cameraMode === 'follow' ? 'overview' : 'follow')}
          title="隨行視角：跟隨小宮女慢行（快捷鍵 F）"
        >
          <UserRound size={14} />
        </button>

        <button
          type="button"
          className={`tool-btn icon-only ${cameraMode === 'cruise' ? 'active' : ''}`}
          onClick={() => onSetCameraMode(cameraMode === 'cruise' ? 'overview' : 'cruise')}
          title="電影巡遊鏡頭：自動緩慢繞城（快捷鍵 C）"
        >
          <Orbit size={14} />
        </button>

        <button
          type="button"
          className="tool-btn icon-only"
          onClick={onResetCamera}
          title="重置全景視角（快捷鍵 R）"
        >
          <Compass size={14} />
        </button>

        <button
          type="button"
          className="tool-btn icon-only"
          onClick={onCapturePhoto}
          title="保存純淨無介面 PNG 桌布（快捷鍵 P）"
        >
          <Camera size={14} />
        </button>

        <button
          type="button"
          className="tool-btn icon-only"
          onClick={onToggleAudio}
          title={state.settings.audio.enabled ? '靜音' : '開啟宮廷音景'}
        >
          {state.settings.audio.enabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          type="button"
          className="tool-btn icon-only"
          onClick={onToggleZen}
          title="純淨觀景模式（快捷鍵 H）"
        >
          {zenMode ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>

        <button
          type="button"
          className="tool-btn icon-only"
          onClick={onOpenSettings}
          title="擴疆、藍圖快照、存檔備份與說明"
        >
          <Settings size={14} />
        </button>
      </nav>
    </header>
  );
}
