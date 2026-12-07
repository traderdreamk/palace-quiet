import { useRef, useState } from 'react';
import { Bookmark, Download, Expand, RotateCcw, Upload, X } from 'lucide-react';
import { PALACE_EVENTS } from '../data/events';
import {
  EXPAND_GRID_COST,
  getTotalGridCount,
  getUnlockedCount,
} from '../state/palaceState';
import type { BlueprintSlot, PalaceSaveState } from '../types/palace';

interface SettingsModalProps {
  state: PalaceSaveState;
  onClose: () => void;
  onToggleSandbox: (enabled: boolean) => void;
  onExpandGrid: () => void;
  onSaveBlueprint: (slotId: BlueprintSlot['id'], label: string) => void;
  onLoadBlueprint: (slotId: BlueprintSlot['id']) => void;
  onGiftCandles: () => void;
  onImportJson: (raw: string) => boolean;
  onResetPalace: () => void;
}

const SLOTS: Array<{ id: BlueprintSlot['id']; defaultLabel: string }> = [
  { id: 'slot_a', defaultLabel: '甲卷・主城' },
  { id: 'slot_b', defaultLabel: '乙卷・園林' },
  { id: 'slot_c', defaultLabel: '丙卷・別苑' },
];

export function SettingsModal({
  state,
  onClose,
  onToggleSandbox,
  onExpandGrid,
  onSaveBlueprint,
  onLoadBlueprint,
  onGiftCandles,
  onImportJson,
  onResetPalace,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const expandCost = state.settings.sandboxMode ? 0 : EXPAND_GRID_COST;
  const canExpand = !state.expandedGrid && state.candles >= expandCost;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rumeng-save-${state.lastVisitDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('已匯出存檔 JSON 備份。');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result ?? ''));
      setStatusMsg(ok ? '存檔已成功還原。' : '無法辨識此檔案，請確認為《入夢》匯出的 JSON。');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card glass-panel-strong modal-wide" role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>入夢 · 典籍與存檔</h2>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="關閉視窗">
            <X size={14} />
          </button>
        </div>

        <div className="stat-grid cols-4">
          <div className="stat-box">
            <strong>
              {getUnlockedCount(state)}/{getTotalGridCount(state.expandedGrid)}
            </strong>
            <span>已闢院境</span>
          </div>
          <div className="stat-box">
            <strong>{state.warmth}</strong>
            <span>暖意默契</span>
          </div>
          <div className="stat-box">
            <strong>
              {state.journal.length}/{PALACE_EVENTS.length}
            </strong>
            <span>手札奇聞</span>
          </div>
          <div className="stat-box">
            <strong>{state.focusMinutes}</strong>
            <span>靜心分鐘</span>
          </div>
        </div>

        <div className="drawer-section">
          <div className="drawer-label">
            <span>皇城疆域與體驗</span>
            <span className="drawer-sub">v0.4.0 四季盛景版</span>
          </div>
          <label className="toggle-row">
            <span>隨喜沙盒（免消耗燭火，自由試看全部 19 種建築）</span>
            <input
              type="checkbox"
              checked={state.settings.sandboxMode}
              onChange={(e) => onToggleSandbox(e.target.checked)}
            />
          </label>
          <div className="btn-row" style={{ marginTop: 6 }}>
            {!state.expandedGrid ? (
              <button
                type="button"
                className="primary-btn"
                disabled={!canExpand}
                onClick={onExpandGrid}
                title="外紅牆與護城河將自動外推一圈，新增 24 境雲霧地塊"
              >
                <Expand size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                御旨擴疆至 7×7（49 境 · {expandCost === 0 ? '免費' : `${expandCost} 燭火`}）
              </button>
            ) : (
              <span className="pill-tag">已擴疆至 7×7（49 境）大皇城</span>
            )}
            <button type="button" className="mini-btn" onClick={onGiftCandles}>
              添長明燈（+50 燭火）
            </button>
          </div>
        </div>

        <div className="drawer-section">
          <div className="drawer-label">
            <span>皇城佈局藍圖（三卷快照）</span>
            <span className="drawer-sub">隨時保存或切換設計方案</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {SLOTS.map(({ id, defaultLabel }) => {
              const saved = state.blueprints[id];
              return (
                <div className="blueprint-row" key={id}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Bookmark size={13} color="#e6be73" />
                    <span style={{ fontSize: 12.5 }}>{saved?.label ?? defaultLabel}</span>
                    <span className="drawer-sub">
                      {saved
                        ? `${saved.tileCount} 境 · ${saved.expandedGrid ? '7×7' : '5×5'} · ${saved.dateLabel}`
                        : '空白卷軸'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => {
                        onSaveBlueprint(id, defaultLabel);
                        setStatusMsg(`已將目前佈局存入「${defaultLabel}」。`);
                      }}
                    >
                      存入
                    </button>
                    {saved && (
                      <button
                        type="button"
                        className="primary-btn"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => {
                          onLoadBlueprint(id);
                          setStatusMsg(`已切換為「${saved.label}」佈局。`);
                        }}
                      >
                        載入
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="drawer-section">
          <div className="drawer-label">
            <span>快捷鍵與互動</span>
          </div>
          <ul className="guide-list">
            <li>
              <strong><code>H</code></strong> 純淨觀景 · <strong><code>C</code></strong> 電影巡遊 ·{' '}
              <strong><code>F</code></strong> 隨行 · <strong><code>R</code></strong> 重置鏡頭 ·{' '}
              <strong><code>B</code></strong> 修繕 · <strong><code>K</code></strong> 燃放煙火 ·{' '}
              <strong><code>P</code></strong> 保存無介面 PNG 桌布。
            </li>
            <li>
              <strong>點擊建築互動</strong>：暢音戲樓可奏古風雅樂、角樓銅鐘可敲響、雪人可抖雪、香爐與茶寮炭爐可添煙、御貓可撸貓、雙擊 {state.maidName} 開啟茶話。
            </li>
          </ul>
        </div>

        <div className="drawer-section">
          <div className="drawer-label">
            <span>本機存檔備份</span>
            <span className="drawer-sub">自動存於瀏覽器</span>
          </div>
          <div className="btn-row">
            <button type="button" className="primary-btn" onClick={handleExport}>
              <Download size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
              匯出 JSON
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={13} />
              匯入還原
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            {!confirmReset ? (
              <button
                type="button"
                className="danger-btn"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                重置皇城
              </button>
            ) : (
              <button
                type="button"
                className="danger-btn"
                onClick={() => {
                  onResetPalace();
                  setConfirmReset(false);
                  setStatusMsg('已重返最初的聽雪偏院。');
                }}
              >
                確定重置？
              </button>
            )}
          </div>
          {statusMsg && (
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#f0cc82' }}>{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
