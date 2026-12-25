import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { ExamCourse } from '../data/exams';
import { CALM_STEPS } from '../data/quotes';
import { soundEngine } from '../utils/audio';

interface IcebreakerDrawerProps {
  course: ExamCourse;
  onClose: () => void;
  onStartFocus: () => void;
}

export const IcebreakerDrawer: React.FC<IcebreakerDrawerProps> = ({
  course,
  onClose,
  onStartFocus,
}) => {
  const [doneIds, setDoneIds] = useState<string[]>([]);

  const handleCheck = (id: string) => {
    if (doneIds.includes(id)) return;
    soundEngine.playBambooClack();
    const next = [...doneIds, id];
    setDoneIds(next);

    if (next.length === CALM_STEPS.length) {
      soundEngine.playGuqinChime();
      window.setTimeout(() => {
        onStartFocus();
      }, 360);
    }
  };

  return (
    <div className="ink-modal-backdrop" onClick={onClose}>
      <div className="ink-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ink-modal-close" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>

        <div className="ice-ink-head">
          <span className="ice-seal" style={{ backgroundColor: course.inkColor }}>
            {course.sealChar}
          </span>
          <h3>收心入卷 · {course.name}</h3>
        </div>

        <div className="ice-ink-list">
          {CALM_STEPS.map((step, idx) => {
            const done = doneIds.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                className={`ice-ink-step ${done ? 'is-done' : ''}`}
                onClick={() => handleCheck(step.id)}
              >
                <span className="ice-step-circle">
                  {done ? <Check size={15} /> : idx + 1}
                </span>
                <div className="ice-step-copy">
                  <strong>{step.label}</strong>
                  <span>{step.hint}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="ice-ink-foot">
          <button type="button" className="ink-skip-btn" onClick={onStartFocus}>
            已展卷，径直开始
          </button>
        </div>
      </div>
    </div>
  );
};
