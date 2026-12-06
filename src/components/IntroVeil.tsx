interface IntroVeilProps {
  leaving: boolean;
  isFirstVisit: boolean;
  offlineBonusText: string | null;
  onEnter: () => void;
}

export function IntroVeil({ leaving, isFirstVisit, offlineBonusText, onEnter }: IntroVeilProps) {
  return (
    <div
      className={`intro-veil ${leaving ? 'leaving' : ''}`}
      onClick={onEnter}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onEnter();
      }}
      aria-label="點擊進入入夢皇城"
    >
      <div className="intro-seal">冬</div>
      <h1 className="intro-title">入夢</h1>
      <p className="intro-subtitle">
        {isFirstVisit ? '深宮落雪 · 提燈獨行 · 靜闢一方天地' : '雪仍未歇 · 暖燈依舊'}
      </p>
      {offlineBonusText && (
        <p className="intro-subtitle" style={{ color: '#f0cc82', fontSize: 13 }}>
          {offlineBonusText}
        </p>
      )}
      <div className="intro-hint">點擊任意處 · 啟聲入園</div>
    </div>
  );
}
