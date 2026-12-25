import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { soundEngine } from '../utils/audio';

interface PaperPlaneModalProps {
  onClose: () => void;
  onFlyAway: (text: string) => void;
}

export const PaperPlaneModal: React.FC<PaperPlaneModalProps> = ({ onClose, onFlyAway }) => {
  const [text, setText] = useState('');
  const [folding, setFolding] = useState(false);

  const handleFoldAndFly = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || folding) return;

    setFolding(true);
    soundEngine.playPlaneLaunch();
    if (navigator.vibrate) navigator.vibrate([25, 35, 30]);

    window.setTimeout(() => {
      onFlyAway(trimmed);
    }, 560);
  };

  return (
    <div className="ink-modal-backdrop" onClick={folding ? undefined : onClose}>
      <div
        className={`treehole-sheet ${folding ? 'is-folding' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {!folding && (
          <button type="button" className="ink-modal-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        )}

        <div className="treehole-head">
          <span className="paper-seal seal-celadon">风</span>
          <div>
            <h3>窗前情绪树洞</h3>
            <p>委屈、焦躁、想放弃的话，写在这里，折成纸飞机放飞到江南风里。</p>
          </div>
        </div>

        {folding ? (
          <div className="folding-stage">
            <div className="origami-plane-anim">
              <svg viewBox="0 0 120 80" width="96" height="64" fill="none">
                <path
                  d="M10 46 L110 14 L52 66 L44 46 Z"
                  fill="#FFFFFF"
                  stroke="#3F6F62"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M110 14 L44 46 L48 64" stroke="#89A99F" strokeWidth="1.6" />
              </svg>
            </div>
            <span>折好了，顺着江风飞走吧…</span>
          </div>
        ) : (
          <form className="treehole-form" onSubmit={handleFoldAndFly}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="不必故作坚强，把此刻压在心头的任何话写给这方院子听…"
              rows={5}
              maxLength={400}
              autoFocus
            />

            <div className="treehole-foot">
              <span className="char-hint">放飞后将穿过雕花窗飞过小桥流水</span>
              <button type="submit" className="btn-ink-primary" disabled={!text.trim()}>
                <Send size={15} />
                折成纸飞机放飞
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
