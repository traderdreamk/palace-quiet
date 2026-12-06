import { useState } from 'react';
import { Flame, Send, Trash2, X } from 'lucide-react';
import type { LanternColor, WishLanternRecord } from '../types/palace';

interface LanternWishModalProps {
  wishes: WishLanternRecord[];
  onClose: () => void;
  onLaunchWish: (text: string, color: LanternColor) => void;
  onReplayWish: (wish: WishLanternRecord) => void;
  onDeleteWish: (id: string) => void;
}

const COLOR_OPTS: Array<{ id: LanternColor; label: string; dot: string }> = [
  { id: 'amber', label: '暖金', dot: '#ffbe62' },
  { id: 'crimson', label: '胭脂', dot: '#ff7d6b' },
  { id: 'jade', label: '玉白', dot: '#fff6e0' },
];

export function LanternWishModal({
  wishes,
  onClose,
  onLaunchWish,
  onReplayWish,
  onDeleteWish,
}: LanternWishModalProps) {
  const [text, setText] = useState('');
  const [color, setColor] = useState<LanternColor>('amber');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onLaunchWish(text.trim(), color);
    setText('');
    onClose();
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
          <h2>放飛孔明燈</h2>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="關閉">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="wish-form">
          <p className="guest-hint" style={{ margin: 0 }}>
            寫下一句今日心情、小願望或想放下的事（僅存於你的電腦瀏覽器，不會上傳雲端）。
          </p>
          <textarea
            className="wish-input"
            rows={2}
            maxLength={64}
            placeholder="例如：願今晚好眠，明天少一點焦慮……"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <div className="wish-actions">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {COLOR_OPTS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`mini-btn ${color === opt.id ? 'active-chip' : ''}`}
                  onClick={() => setColor(opt.id)}
                >
                  <span className="module-swatch" style={{ background: opt.dot }} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
            <button type="submit" className="primary-btn" disabled={!text.trim()}>
              <Send size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
              點燈升空
            </button>
          </div>
        </form>

        <div className="drawer-section">
          <div className="drawer-label">
            <span>天燈箋錄（{wishes.length}）</span>
            <span className="drawer-sub">點火焰可再次升空重溫</span>
          </div>
          {wishes.length === 0 ? (
            <p className="guest-hint" style={{ margin: '4px 0' }}>
              尚未放飛過孔明燈。點亮第一盞送進雪夜吧。
            </p>
          ) : (
            <div className="wish-list">
              {wishes.map((w) => {
                const dot = COLOR_OPTS.find((c) => c.id === w.color)?.dot ?? '#ffbe62';
                return (
                  <div className="wish-item" key={w.id}>
                    <span className="module-swatch" style={{ background: dot, marginTop: 5 }} />
                    <div style={{ flex: 1 }}>
                      <div className="wish-text">{w.text}</div>
                      <div className="wish-date">{w.dateLabel}</div>
                    </div>
                    <button
                      type="button"
                      className="icon-ghost-btn"
                      onClick={() => {
                        onReplayWish(w);
                        onClose();
                      }}
                      title="重新放飛這盞天燈"
                    >
                      <Flame size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-ghost-btn"
                      onClick={() => onDeleteWish(w.id)}
                      title="刪除箋條"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
