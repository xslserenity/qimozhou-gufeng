import React, { useEffect, useState } from 'react';
import { X, RefreshCw, Sparkles } from 'lucide-react';

export interface PaperLetterData {
  id: number;
  kind: 'wake' | 'soothe';
  text: string;
  autoTriggered?: boolean;
  fromAi?: boolean;
}

interface PaperLetterModalProps {
  letter: PaperLetterData;
  isGeneratingAi: boolean;
  onClose: () => void;
  onAnother: (kind: 'wake' | 'soothe') => void;
  onOpenBook: () => void;
}

export const PaperLetterModal: React.FC<PaperLetterModalProps> = ({
  letter,
  isGeneratingAi,
  onClose,
  onAnother,
  onOpenBook,
}) => {
  const isWake = letter.kind === 'wake';
  const [stage, setStage] = useState<'ball' | 'unfolding' | 'open'>('ball');

  useEffect(() => {
    setStage('ball');
    const t1 = window.setTimeout(() => setStage('unfolding'), 80);
    const t2 = window.setTimeout(() => setStage('open'), 920);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [letter.id]);

  return (
    <div className="ink-modal-backdrop" onClick={onClose}>
      <div
        key={letter.id}
        className={`crumpled-letter-stage stage-${stage} ${isWake ? 'is-wake' : 'is-soothe'} ${
          letter.autoTriggered ? 'is-auto-vibe' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* SVG physical paper-wrinkle displacement & relief filter */}
        <svg className="svg-filter-defs" aria-hidden="true">
          <defs>
            <filter id="xuanPaperWrinkle" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.032"
                numOctaves="4"
                seed="7"
                result="noise"
              />
              <feDiffuseLighting
                in="noise"
                lightingColor="#fffdf7"
                surfaceScale="2.6"
                result="lit"
              >
                <feDistantLight azimuth="48" elevation="58" />
              </feDiffuseLighting>
              <feBlend in="SourceGraphic" in2="lit" mode="multiply" />
            </filter>
          </defs>
        </svg>

        <div className="paper-flap flap-left" aria-hidden="true" />
        <div className="paper-flap flap-right" aria-hidden="true" />

        <div className="wrinkled-paper-sheet">
          <div className="wrinkle-mesh" aria-hidden="true" />
          <div className="wrinkle-texture" aria-hidden="true" />

          <button
            type="button"
            className="ink-modal-close"
            onClick={onClose}
            aria-label="收起纸团"
          >
            <X size={18} />
          </button>

          <div className="paper-slip-top">
            <span className={`paper-seal ${isWake ? 'seal-red' : 'seal-celadon'}`}>
              {isWake ? '戒' : '安'}
            </span>
            <span className="paper-slip-title">
              {isWake
                ? letter.autoTriggered
                  ? '久坐未开卷 · 纸团自展'
                  : '求骂我'
                : '我不得劲'}
            </span>
            {letter.fromAi && (
              <span className="paper-ai-badge">
                <Sparkles size={11} />
                AI 现写
              </span>
            )}
          </div>

          <p className={`brush-handwriting ${isWake ? 'brush-wake' : 'brush-soothe'}`}>
            {isGeneratingAi ? '研墨落笔中……' : letter.text}
          </p>

          <div className="paper-slip-actions">
            <button
              type="button"
              className="btn-ink-ghost"
              disabled={isGeneratingAi}
              onClick={() => onAnother(letter.kind)}
            >
              <RefreshCw size={14} className={isGeneratingAi ? 'is-spinning' : ''} />
              再展一团
            </button>
            <button
              type="button"
              className={isWake ? 'btn-vermilion-solid' : 'btn-ink-primary'}
              onClick={onOpenBook}
            >
              这就开卷
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
