import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Wind, X } from 'lucide-react';

interface FocusTimerWidgetProps {
  totalFocusMinutes: number;
  onComplete: (minutes: number, candleReward: number) => void;
  onClose: () => void;
}

const PRESETS = [
  { label: '一炷香', minutes: 15, reward: 18 },
  { label: '半盞茶', minutes: 25, reward: 30 },
  { label: '一更天', minutes: 45, reward: 55 },
];

export function FocusTimerWidget({
  totalFocusMinutes,
  onComplete,
  onClose,
}: FocusTimerWidgetProps) {
  const [mode, setMode] = useState<'timer' | 'breath'>('timer');
  const [presetIdx, setPresetIdx] = useState(1);
  const [remainingSec, setRemainingSec] = useState(PRESETS[1].minutes * 60);
  const [running, setRunning] = useState(false);

  // 4-4-6 舒緩呼吸引導（14 秒一輪）
  const [breathTick, setBreathTick] = useState(0);

  useEffect(() => {
    if (!running || mode !== 'timer') return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const p = PRESETS[presetIdx];
          onComplete(p.minutes, p.reward);
          return p.minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, presetIdx, onComplete]);

  useEffect(() => {
    if (mode !== 'breath') return;
    const id = window.setInterval(() => {
      setBreathTick((t) => (t + 1) % 14);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode]);

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  const preset = PRESETS[presetIdx];
  const progress = 1 - remainingSec / (preset.minutes * 60);

  const breathPhase =
    breathTick < 4
      ? { label: '緩慢吸氣', sec: 4 - breathTick, scale: 1.24 }
      : breathTick < 8
        ? { label: '輕輕屏息', sec: 8 - breathTick, scale: 1.24 }
        : { label: '溫柔吐氣', sec: 14 - breathTick, scale: 0.84 };

  return (
    <aside className="focus-widget glass-panel-strong" aria-label="靜心專注鐘與呼吸引導">
      <div className="focus-head">
        <span>{mode === 'timer' ? '靜心專注' : '調息呼吸（4-4-6）'}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={() => {
              setRunning(false);
              setMode((m) => (m === 'timer' ? 'breath' : 'timer'));
            }}
            title={mode === 'timer' ? '切換至正念呼吸引導' : '切換回專注計時'}
          >
            <Wind size={14} />
          </button>
          <button type="button" className="icon-ghost-btn" onClick={onClose} aria-label="收起">
            <X size={14} />
          </button>
        </div>
      </div>

      {mode === 'timer' ? (
        <>
          <div className="chip-grid cols-3">
            {PRESETS.map((p, idx) => (
              <button
                key={p.label}
                type="button"
                className={`chip-btn ${presetIdx === idx ? 'active' : ''}`}
                onClick={() => {
                  setRunning(false);
                  setPresetIdx(idx);
                  setRemainingSec(p.minutes * 60);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="focus-clock">
            {mins}:{secs}
          </div>
          <div className="focus-bar">
            <div className="focus-bar-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>

          <div className="focus-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => setRunning((r) => !r)}
              style={{ flex: 1 }}
            >
              {running ? (
                <>
                  <Pause size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                  暫停
                </>
              ) : (
                <>
                  <Play size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
                  點香開始
                </>
              )}
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                setRunning(false);
                setRemainingSec(preset.minutes * 60);
              }}
              title="重設"
            >
              <RotateCcw size={13} />
            </button>
          </div>

          <div className="focus-foot">
            完成後鳴鐘放飛天燈（+{preset.reward} 燭火）· 累計 {totalFocusMinutes} 分
          </div>
        </>
      ) : (
        <div className="breath-box">
          <div
            className="breath-orb"
            style={{ transform: `scale(${breathPhase.scale})` }}
          >
            <strong>{breathPhase.sec}</strong>
          </div>
          <div className="breath-label">{breathPhase.label}</div>
          <div className="focus-foot">跟著光環起伏，放下肩頸緊繃</div>
        </div>
      )}
    </aside>
  );
}
