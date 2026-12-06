import { useRef, useState } from 'react';
import { Download, Expand, RotateCcw, Upload, X } from 'lucide-react';
import { PALACE_EVENTS } from '../data/events';
import {
  EXPAND_GRID_COST,
  getTotalGridCount,
  getUnlockedCount,
} from '../state/palaceState';
import type { PalaceSaveState } from '../types/palace';

interface SettingsModalProps {
  state: PalaceSaveState;
  onClose: () => void;
  onToggleSandbox: (enabled: boolean) => void;
  onExpandGrid: () => void;
  onGiftCandles: () => void;
  onImportJson: (raw: string) => boolean;
  onResetPalace: () => void;
}

export function SettingsModal({
  state,
  onClose,
  onToggleSandbox,
  onExpandGrid,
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
              {getUnlockedCount(state)} / {getTotalGridCount(state.expandedGrid)}
            </strong>
            <span>已闢院境</span>
          </div>
          <div className="stat-box">
            <strong>{state.daysVisited}</strong>
            <span>入園日數</span>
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
        </div>

        <div className="drawer-section">
          <div className="drawer-label">
            <span>皇城疆域與體驗</span>
            <span className="drawer-sub">v0.3.0 瑞雪長安版</span>
          </div>
          <label className="toggle-row">
            <span>隨喜沙盒（免消耗燭火，自由試看全部建築）</span>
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
            <span>互動與快捷鍵</span>
          </div>
          <ul className="guide-list">
            <li>
              <strong>左鍵拖曳／滾輪</strong>：旋轉與縮放視角；<strong>右鍵拖曳</strong>平移畫面。
            </li>
            <li>
              <strong>點擊泛金邊雲霧</strong>：撥霧拓城；道路、長廊轉角與金水池拱橋皆會自動接平。
            </li>
            <li>
              <strong>點擊／雙擊 {state.maidName}</strong>：單擊問候（+1 燭火），雙擊開啟爐邊茶話。
            </li>
            <li>
              <strong>點擊御貓與雪人</strong>：撸貓聽「喵～」跳躍撒花（+1 燭火），點雪人會搖頭抖雪。
            </li>
            <li>
              <strong>點擊暖窗／宮燈／香爐／古鐘</strong>：開關燈、添檀煙或敲響角樓古鐘。
            </li>
            <li>
              <strong>快捷鍵</strong>：<code>H</code> 純淨觀景 · <code>F</code> 隨行 ·{' '}
              <code>R</code> 重置鏡頭 · <code>B</code> 修繕 · <code>P</code> 保存純淨 PNG 桌布 ·{' '}
              <code>Esc</code> 關閉面板。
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
