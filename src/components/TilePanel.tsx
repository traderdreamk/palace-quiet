import { useState } from 'react';
import { Lightbulb, RotateCw, X } from 'lucide-react';
import { BUILDABLE_MODULES, CATEGORY_LABELS, MODULES } from '../data/modules';
import { canBuildModule } from '../state/palaceState';
import type { ModuleDefinition, ModuleId, PalaceSaveState, SelectedPlot } from '../types/palace';

interface TilePanelProps {
  state: PalaceSaveState;
  plot: SelectedPlot;
  onBuild: (gx: number, gz: number, moduleId: ModuleId) => void;
  onRotate: (gx: number, gz: number) => void;
  onToggleLights: (key: string) => void;
  onClose: () => void;
}

type FilterKey = 'all' | Exclude<ModuleDefinition['category'], 'core'>;

const FILTERS: Array<{ id: FilterKey; label: string }> = [
  { id: 'all', label: '全部（19）' },
  { id: 'path', label: '徑道' },
  { id: 'garden', label: '園林水景' },
  { id: 'architecture', label: '殿閣長廊' },
  { id: 'landmark', label: '皇家地標' },
];

export function TilePanel({
  state,
  plot,
  onBuild,
  onRotate,
  onToggleLights,
  onClose,
}: TilePanelProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const isCenter = plot.gx === 0 && plot.gz === 0;
  const currentDef = plot.tile ? MODULES[plot.tile.moduleId] : null;

  const visibleModules =
    filter === 'all'
      ? BUILDABLE_MODULES
      : BUILDABLE_MODULES.filter((m) => m.category === filter);

  return (
    <section className="tile-panel glass-panel-strong" aria-label="撥霧營造與院落修繕">
      <div className="tile-panel-head">
        <div className="tile-panel-title">
          <h3>
            {plot.isUnlocked && currentDef
              ? isCenter
                ? `${currentDef.name}（初起核心）`
                : `修繕 · ${currentDef.name}`
              : '撥開雲霧 · 闢建新境'}
          </h3>
          <span>
            座標 ({plot.gx}, {plot.gz})
            {plot.isUnlocked && !isCenter
              ? ' · 改建半價，道路與連廊自動焊接'
              : ' · 道路、連廊與拱橋將自動銜接鄰院'}
          </span>
        </div>

        <div className="tile-panel-actions">
          {plot.isUnlocked && plot.tile && (
            <button type="button" className="mini-btn" onClick={() => onToggleLights(plot.key)}>
              <Lightbulb size={13} />
              <span>{plot.tile.lightsOn ? '熄燈' : '點燈'}</span>
            </button>
          )}
          {plot.isUnlocked && !isCenter && (
            <button type="button" className="mini-btn" onClick={() => onRotate(plot.gx, plot.gz)}>
              <RotateCw size={13} />
              <span>旋轉 90°</span>
            </button>
          )}
          <button type="button" className="mini-btn" onClick={onClose} aria-label="關閉面板">
            <X size={14} />
          </button>
        </div>
      </div>

      {isCenter ? (
        <p style={{ margin: '2px 0 4px', fontSize: 13, color: 'rgba(242,237,226,0.72)' }}>
          聽雪偏院是入夢皇城的起點，無法拆改。點擊周圍其他地塊或到設定頁擴疆至 7×7，即可繼續拓展皇城。
        </p>
      ) : (
        <>
          <div className="filter-bar">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-pill ${filter === f.id ? 'active' : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="module-strip">
            {visibleModules.map((mod) => {
              const isCurrent = plot.tile?.moduleId === mod.id;
              const check = canBuildModule(state, plot.gx, plot.gz, mod.id);
              return (
                <button
                  key={mod.id}
                  type="button"
                  className={`module-card ${isCurrent ? 'current' : ''}`}
                  disabled={!check.ok}
                  onClick={() => onBuild(plot.gx, plot.gz, mod.id)}
                  title={check.reason ?? `點擊營造${mod.name}`}
                >
                  <div className="module-card-top">
                    <span className="module-name">{mod.name}</span>
                    <span
                      className="module-swatch"
                      style={{ background: mod.accentColor }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="module-sub">
                    {CATEGORY_LABELS[mod.category]} · {mod.subtitle}
                  </span>
                  <p className="module-desc">{mod.description}</p>
                  <div className="module-foot">
                    {isCurrent ? (
                      <span style={{ color: '#fce9c2' }}>目前院景</span>
                    ) : !check.ok && check.reason?.startsWith('需先闢開') ? (
                      <span className="module-lock">{check.reason}</span>
                    ) : (
                      <>
                        <span>{check.cost === 0 ? '免費（沙盒）' : `燭火 ${check.cost}`}</span>
                        <span style={{ color: '#b89d6b', fontSize: 10.5 }}>
                          +{mod.candlePerMin}/分
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
