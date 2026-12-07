import { useState } from 'react';
import { Check, Pencil, RefreshCw, Sparkles, X } from 'lucide-react';
import { CAT_PROFILES, COMPANION_DEFS } from '../data/companions';
import { type DialogueChoice, type DialogueNode, pickContextualDialogue } from '../data/dialogues';
import { getUnlockedCount } from '../state/palaceState';
import type { CompanionId, PalaceSaveState } from '../types/palace';

interface DialogueModalProps {
  state: PalaceSaveState;
  onClose: () => void;
  onCompleteDialogue: (dialogueId: string, candleGain: number, warmthGain: number) => void;
  onRenameMaid: (name: string) => void;
  onToggleCats: (enabled: boolean) => void;
  onToggleCompanion: (id: CompanionId) => void;
}

export function DialogueModal({
  state,
  onClose,
  onCompleteDialogue,
  onRenameMaid,
  onToggleCats,
  onToggleCompanion,
}: DialogueModalProps) {
  const [tab, setTab] = useState<'chat' | 'guests'>('chat');
  const [node, setNode] = useState<DialogueNode>(() => pickContextualDialogue(state));
  const [chosen, setChosen] = useState<DialogueChoice | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(state.maidName);

  const unlockedCount = getUnlockedCount(state);

  const handlePickChoice = (c: DialogueChoice) => {
    if (chosen) return;
    setChosen(c);
    onCompleteDialogue(node.id, c.candleGain, c.warmthGain);
  };

  const handleNextTopic = () => {
    setChosen(null);
    setNode(pickContextualDialogue(state, node.id));
  };

  const handleSaveName = () => {
    if (nameDraft.trim()) {
      onRenameMaid(nameDraft.trim());
    }
    setEditingName(false);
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2>{tab === 'chat' ? `${state.maidName} · 茶話` : '迎客名錄'}</h2>
            {tab === 'chat' && !editingName && (
              <button
                type="button"
                className="icon-ghost-btn"
                onClick={() => {
                  setNameDraft(state.maidName);
                  setEditingName(true);
                }}
                title="替小宮女改名"
              >
                <Pencil size={13} />
              </button>
            )}
            {tab === 'chat' && editingName && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input
                  className="inline-input"
                  value={nameDraft}
                  maxLength={8}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                  }}
                  autoFocus
                />
                <button type="button" className="mini-btn" onClick={handleSaveName}>
                  <Check size={12} />
                </button>
              </div>
            )}
          </div>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="關閉">
            <X size={14} />
          </button>
        </div>

        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${tab === 'chat' ? 'active' : ''}`}
            onClick={() => setTab('chat')}
          >
            爐邊茶話（暖意 {state.warmth}）
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'guests' ? 'active' : ''}`}
            onClick={() => setTab('guests')}
          >
            生靈與迎客（已邀 {state.activeCompanions.length}/{COMPANION_DEFS.length}）
          </button>
        </div>

        {tab === 'chat' ? (
          <div className="dialogue-body">
            <div className="story-card">
              <div className="story-tag">
                <span>{node.tag}</span>
                <span>第 {state.daysVisited} 日 · 暖意 {state.warmth}</span>
              </div>
              <p className="story-text">「{node.opening}」</p>
            </div>

            {!chosen ? (
              <div className="choice-list">
                {node.choices.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="choice-btn"
                    onClick={() => handlePickChoice(c)}
                  >
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="story-card reply-card">
                <div className="story-tag">
                  <span>{state.maidName} 回應</span>
                  <span style={{ color: '#f0cc82' }}>
                    <Sparkles size={11} style={{ marginRight: 3, verticalAlign: -1 }} />
                    +{chosen.candleGain} 燭火 · +{chosen.warmthGain} 暖意
                  </span>
                </div>
                <p className="story-text">「{chosen.reply}」</p>
                <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="mini-btn" onClick={handleNextTopic}>
                    <RefreshCw size={12} />
                    <span>再聊一句</span>
                  </button>
                  <button type="button" className="primary-btn" onClick={onClose}>
                    繼續看雪
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="guest-list">
            <p className="guest-hint">
              《入夢》預設維持安靜獨處。你可以依自己的心情，隨時決定是否讓御貓或訪客入園漫步，也能隨時請回。
            </p>

            <div className="guest-card">
              <div>
                <div className="guest-title">
                  <strong>宮貓 · {CAT_PROFILES[0].name}</strong>
                  {unlockedCount >= 12 ? (
                    <span className="pill-tag">橘圓 · 雪團 · 墨玉（三貓同行）</span>
                  ) : unlockedCount >= 6 ? (
                    <span className="pill-tag">橘圓 · 雪團（12 境迎墨玉）</span>
                  ) : (
                    <span className="pill-tag muted">6 境迎雪團 · 12 境迎墨玉</span>
                  )}
                </div>
                <p className="guest-desc">會在雪地踩出小梅花印、蜷在暖閣打盹。點擊小貓可撸貓聽呼嚕。</p>
              </div>
              <button
                type="button"
                className={state.settings.catsEnabled ? 'primary-btn' : 'mini-btn'}
                onClick={() => onToggleCats(!state.settings.catsEnabled)}
              >
                {state.settings.catsEnabled ? '在園中' : '請回歇息'}
              </button>
            </div>

            {COMPANION_DEFS.map((comp) => {
              const active = state.activeCompanions.includes(comp.id);
              return (
                <div className="guest-card" key={comp.id}>
                  <div>
                    <div className="guest-title">
                      <span
                        className="module-swatch"
                        style={{ background: comp.cloakColor, border: '1px solid rgba(255,255,255,0.28)' }}
                      />
                      <strong>{comp.name}</strong>
                      <span className="pill-tag muted">{comp.role}</span>
                    </div>
                    <p className="guest-desc">{comp.description}</p>
                  </div>
                  <button
                    type="button"
                    className={active ? 'primary-btn' : 'mini-btn'}
                    onClick={() => onToggleCompanion(comp.id)}
                  >
                    {active ? '請回歇息' : '邀請入園'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
