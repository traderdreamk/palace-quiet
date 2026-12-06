import { useState } from 'react';
import { BookOpen, RefreshCw, Sparkles, X } from 'lucide-react';
import { type EventChoice, PALACE_EVENTS, type PalaceEvent, pickNextEvent } from '../data/events';
import type { PalaceSaveState } from '../types/palace';

interface EventModalProps {
  state: PalaceSaveState;
  initialEvent: PalaceEvent | null;
  onClose: () => void;
  onResolveEvent: (
    eventId: string,
    choiceIndex: number,
    candleGain: number,
    warmthGain: number
  ) => void;
}

export function EventModal({
  state,
  initialEvent,
  onClose,
  onResolveEvent,
}: EventModalProps) {
  const [tab, setTab] = useState<'event' | 'journal'>('event');
  const [event, setEvent] = useState<PalaceEvent>(() => initialEvent ?? pickNextEvent(state));
  const [picked, setPicked] = useState<{ index: number; choice: EventChoice } | null>(null);

  const handleChoose = (index: number, choice: EventChoice) => {
    if (picked) return;
    setPicked({ index, choice });
    onResolveEvent(event.id, index, choice.candleGain, choice.warmthGain);
  };

  const handleDrawAnother = () => {
    setPicked(null);
    let next = pickNextEvent(state);
    if (next.id === event.id && PALACE_EVENTS.length > 1) {
      const alt = PALACE_EVENTS.filter((e) => e.id !== event.id);
      next = alt[Math.floor(Math.random() * alt.length)];
    }
    setEvent(next);
  };

  const collectedIds = new Set(state.journal.map((j) => j.eventId));

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card glass-panel-strong modal-wide" role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>入夢 · 尋幽手札</h2>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="關閉">
            <X size={14} />
          </button>
        </div>

        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${tab === 'event' ? 'active' : ''}`}
            onClick={() => setTab('event')}
          >
            冬夜微事
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'journal' ? 'active' : ''}`}
            onClick={() => setTab('journal')}
          >
            <BookOpen size={12} style={{ marginRight: 5, verticalAlign: -1 }} />
            典藏手札（{collectedIds.size}/{PALACE_EVENTS.length}）
          </button>
        </div>

        {tab === 'event' ? (
          <div className="dialogue-body">
            <div className="story-card">
              <div className="story-tag">
                <span>{event.seasonTag}</span>
                <span>{collectedIds.has(event.id) ? '已收錄於手札' : '新奇聞'}</span>
              </div>
              <h3 className="story-heading">{event.title}</h3>
              <p className="story-text">{event.body}</p>
            </div>

            {!picked ? (
              <div className="choice-list">
                {event.choices.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="choice-btn"
                    onClick={() => handleChoose(idx, c)}
                  >
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="story-card reply-card">
                <div className="story-tag">
                  <span>已收錄 · {picked.choice.label}</span>
                  <span style={{ color: '#f0cc82' }}>
                    <Sparkles size={11} style={{ marginRight: 3, verticalAlign: -1 }} />
                    +{picked.choice.candleGain} 燭火 · +{picked.choice.warmthGain} 暖意
                  </span>
                </div>
                <p className="story-text">{picked.choice.outcome}</p>
                <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="mini-btn" onClick={handleDrawAnother}>
                    <RefreshCw size={12} />
                    <span>再尋一樁</span>
                  </button>
                  <button type="button" className="primary-btn" onClick={onClose}>
                    收進手札
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="journal-list">
            {PALACE_EVENTS.map((ev) => {
              const entry = state.journal.find((j) => j.eventId === ev.id);
              if (!entry) {
                return (
                  <div className="journal-item locked" key={ev.id}>
                    <div className="story-tag">
                      <span>{ev.seasonTag}</span>
                      <span>尚未遇見</span>
                    </div>
                    <strong>？？？？</strong>
                  </div>
                );
              }
              const ch = ev.choices[entry.choiceIndex] ?? ev.choices[0];
              return (
                <div className="journal-item" key={ev.id}>
                  <div className="story-tag">
                    <span>
                      {ev.seasonTag} · {ev.title}
                    </span>
                    <span>{entry.dateLabel}</span>
                  </div>
                  <p className="journal-desc">{ev.body}</p>
                  <p className="journal-choice">「{ch.label}」—— {ch.outcome}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
