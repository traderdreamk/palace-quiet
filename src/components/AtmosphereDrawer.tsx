import type {
  AudioSettings,
  PalaceSettings,
  QualityPreset,
  SnowIntensity,
  TimeOfDay,
} from '../types/palace';

interface AtmosphereDrawerProps {
  settings: PalaceSettings;
  fps: number | null;
  onUpdateSettings: (patch: Partial<PalaceSettings>) => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
}

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'night', label: '雪夜' },
  { id: 'dawn', label: '拂曉' },
  { id: 'day', label: '晴晝' },
  { id: 'dusk', label: '暮雪' },
];

const SNOW_OPTIONS: Array<{ id: SnowIntensity; label: string }> = [
  { id: 'calm', label: '停雪' },
  { id: 'light', label: '微雪' },
  { id: 'heavy', label: '大雪' },
];

const QUALITY_OPTIONS: Array<{ id: QualityPreset; label: string }> = [
  { id: 'ultra', label: '極致 4K' },
  { id: 'high', label: '高畫質' },
  { id: 'soft', label: '省電柔和' },
];

export function AtmosphereDrawer({
  settings,
  fps,
  onUpdateSettings,
  onUpdateAudio,
}: AtmosphereDrawerProps) {
  const sliders: Array<{ key: keyof Omit<AudioSettings, 'enabled'>; label: string }> = [
    { key: 'master', label: '總音量' },
    { key: 'wind', label: '簷下冬風' },
    { key: 'snow', label: '落雪沙沙' },
    { key: 'guqin', label: '遠處古琴' },
    { key: 'chime', label: '銅鈴微響' },
    { key: 'sfx', label: '互動音效' },
  ];

  return (
    <aside className="drawer-right glass-panel-strong" aria-label="天時與音景面板">
      <div className="drawer-section">
        <div className="drawer-label">
          <span>冬日時辰</span>
          <span className="drawer-sub">{settings.syncRealTime ? '隨現實流轉' : '手動定格'}</span>
        </div>
        <div className="chip-grid">
          {TIME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`chip-btn ${settings.timeOfDay === opt.id ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ timeOfDay: opt.id, syncRealTime: false })}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <label className="toggle-row">
          <span>同步本機真實時間</span>
          <input
            type="checkbox"
            checked={settings.syncRealTime}
            onChange={(e) => onUpdateSettings({ syncRealTime: e.target.checked })}
          />
        </label>
      </div>

      <div className="drawer-section">
        <div className="drawer-label">
          <span>落雪大小</span>
          <span className="drawer-sub">大雪時小宮女會撐傘</span>
        </div>
        <div className="chip-grid cols-3">
          {SNOW_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`chip-btn ${settings.snow === opt.id ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ snow: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="drawer-section">
        <div className="drawer-label">
          <span>冬夜音景</span>
          <span className="drawer-sub">{settings.audio.enabled ? '聆聽中' : '已靜音'}</span>
        </div>
        {sliders.map(({ key, label }) => {
          const val = settings.audio[key];
          return (
            <label className="slider-row" key={key}>
              <span>{label}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(val * 100)}
                onChange={(e) =>
                  onUpdateAudio({
                    enabled: true,
                    [key]: Number(e.target.value) / 100,
                  })
                }
              />
              <span className="slider-val">{Math.round(val * 100)}</span>
            </label>
          );
        })}
      </div>

      <div className="drawer-section">
        <div className="drawer-label">
          <span>渲染畫質</span>
          <span className="drawer-sub">{fps ? `${fps} FPS` : '已就緒'}</span>
        </div>
        <div className="chip-grid cols-3">
          {QUALITY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`chip-btn ${settings.quality === opt.id ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ quality: opt.id })}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <label className="toggle-row" title="關閉後保留宮燈自帶柔光暈，可大幅提升 4K 幀率">
          <span>宮燈後處理光暈（Bloom）</span>
          <input
            type="checkbox"
            checked={settings.bloom}
            onChange={(e) => onUpdateSettings({ bloom: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>外紅牆、入夢門與護城河</span>
          <input
            type="checkbox"
            checked={settings.showPerimeter}
            onChange={(e) => onUpdateSettings({ showPerimeter: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>御貓陪伴（橘圓／雪團）</span>
          <input
            type="checkbox"
            checked={settings.catsEnabled}
            onChange={(e) => onUpdateSettings({ catsEnabled: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>顯示小宮女輕聲呢喃</span>
          <input
            type="checkbox"
            checked={settings.showWhispers}
            onChange={(e) => onUpdateSettings({ showWhispers: e.target.checked })}
          />
        </label>
      </div>
    </aside>
  );
}
