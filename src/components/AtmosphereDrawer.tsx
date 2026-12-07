import { Lightbulb, LightbulbOff } from 'lucide-react';
import { SEASON_LABELS } from '../data/modules';
import type {
  AudioSettings,
  PalaceSettings,
  QualityPreset,
  Season,
  SnowIntensity,
  TimeOfDay,
} from '../types/palace';

interface AtmosphereDrawerProps {
  settings: PalaceSettings;
  fps: number | null;
  onUpdateSettings: (patch: Partial<PalaceSettings>) => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onSetAllLights: (on: boolean) => void;
}

const SEASON_OPTIONS: Season[] = ['winter', 'spring', 'summer', 'autumn'];

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'night', label: '靜夜' },
  { id: 'dawn', label: '拂曉' },
  { id: 'day', label: '晴晝' },
  { id: 'dusk', label: '暮色' },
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
  onSetAllLights,
}: AtmosphereDrawerProps) {
  const sMeta = SEASON_LABELS[settings.season];
  const weatherOptions: Array<{ id: SnowIntensity; label: string }> = [
    { id: 'calm', label: sMeta.weatherLevels[0] },
    { id: 'light', label: sMeta.weatherLevels[1] },
    { id: 'heavy', label: sMeta.weatherLevels[2] },
  ];

  const sliders: Array<{ key: keyof Omit<AudioSettings, 'enabled'>; label: string }> = [
    { key: 'master', label: '總音量' },
    { key: 'wind', label: '簷下微風' },
    { key: 'snow', label: settings.season === 'summer' ? '簷下雨聲' : '落雪沙沙' },
    { key: 'guqin', label: '遠處古琴' },
    { key: 'chime', label: '銅鈴微響' },
    { key: 'sfx', label: '互動音效' },
  ];

  return (
    <aside className="drawer-right glass-panel-strong" aria-label="天時與音景面板">
      <div className="drawer-section">
        <div className="drawer-label">
          <span>四時流轉</span>
          <span className="drawer-sub">{sMeta.name}</span>
        </div>
        <div className="chip-grid">
          {SEASON_OPTIONS.map((sid) => (
            <button
              key={sid}
              type="button"
              className={`chip-btn ${settings.season === sid ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ season: sid })}
            >
              {SEASON_LABELS[sid].name}
            </button>
          ))}
        </div>
      </div>

      <div className="drawer-section">
        <div className="drawer-label">
          <span>時辰光影</span>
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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 2 }}>
          <button type="button" className="mini-btn" style={{ justifyContent: 'center' }} onClick={() => onSetAllLights(true)}>
            <Lightbulb size={12} />
            <span>全城掌燈</span>
          </button>
          <button type="button" className="mini-btn" style={{ justifyContent: 'center' }} onClick={() => onSetAllLights(false)}>
            <LightbulbOff size={12} />
            <span>全城熄燈</span>
          </button>
        </div>
      </div>

      <div className="drawer-section">
        <div className="drawer-label">
          <span>{sMeta.weatherLabel}</span>
          <span className="drawer-sub">
            {settings.season === 'summer' ? '下雨時會撐紅傘' : settings.season === 'winter' ? '大雪時會撐紅傘' : '隨風輕舞'}
          </span>
        </div>
        <div className="chip-grid cols-3">
          {weatherOptions.map((opt) => (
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
          <span>宮廷音景</span>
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
          <span>御貓陪伴（橘圓／雪團／墨玉）</span>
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
