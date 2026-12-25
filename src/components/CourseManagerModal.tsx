import React, { useState } from 'react';
import { X, Plus, Trash2, RotateCcw, Check } from 'lucide-react';
import {
  DEFAULT_EXAM_COURSES,
  ExamCourse,
  INK_PALETTE,
  formatInputDate,
  normalizeCourses,
} from '../data/exams';
import { soundEngine } from '../utils/audio';

interface CourseManagerModalProps {
  now: Date;
  courses: ExamCourse[];
  onSave: (nextCourses: ExamCourse[]) => void;
  onClose: () => void;
}

export const CourseManagerModal: React.FC<CourseManagerModalProps> = ({
  now,
  courses,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<ExamCourse[]>(() => courses.map((c) => ({ ...c })));
  const [newName, setNewName] = useState('');
  const [newDate, setNewDate] = useState(() => {
    const future = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14);
    return `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(
      future.getDate()
    ).padStart(2, '0')}`;
  });
  const [newSeal, setNewSeal] = useState('');
  const [newColor, setNewColor] = useState(INK_PALETTE[2].color);

  const parseDateStr = (str: string) => {
    const parts = str.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return { year: parts[0], month: parts[1], day: parts[2] };
  };

  const handleUpdateCourse = (id: string, patch: Partial<ExamCourse>) => {
    setDraft((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleDateChange = (id: string, value: string) => {
    const parsed = parseDateStr(value);
    if (!parsed) return;
    handleUpdateCourse(id, {
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
      dateLabel: `${parsed.month}月${parsed.day}日`,
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    const parsed = parseDateStr(newDate);
    if (!clean || !parsed) return;

    const item: ExamCourse = {
      id: `course_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      shortName: clean.slice(0, 4),
      sealChar: (newSeal.trim() || clean[0] || '卷').slice(0, 1),
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
      dateLabel: `${parsed.month}月${parsed.day}日`,
      gapNote: '',
      lotVerse: '',
      inkColor: newColor,
    };

    soundEngine.playBambooClack();
    setDraft((prev) => [...prev, item]);
    setNewName('');
    setNewSeal('');
    setNewColor(INK_PALETTE[(draft.length + 1) % INK_PALETTE.length].color);
  };

  const handleDelete = (id: string) => {
    if (draft.length <= 1) return;
    soundEngine.playBambooClack();
    setDraft((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetDefaults = () => {
    soundEngine.playBambooClack();
    setDraft(DEFAULT_EXAM_COURSES.map((c) => ({ ...c })));
  };

  const handleConfirm = () => {
    soundEngine.playGuqinChime();
    onSave(normalizeCourses(draft, now));
    onClose();
  };

  return (
    <div className="ink-modal-backdrop" onClick={onClose}>
      <div className="ink-manager-sheet" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ink-modal-close" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>

        <div className="start-sheet-head">
          <span className="start-head-seal">科</span>
          <div>
            <h3>自定考期与科目</h3>
            <p>增删或修改你的考试科目与日期，岁时日历、倒计时与求签将同步更新。</p>
          </div>
        </div>

        {/* Existing courses editable list */}
        <div className="manager-course-list">
          {draft.map((c) => (
            <div key={c.id} className="manager-course-row">
              <div className="manager-row-top">
                <input
                  type="text"
                  maxLength={1}
                  className="manager-seal-input"
                  style={{ backgroundColor: c.inkColor }}
                  value={c.sealChar}
                  onChange={(e) => handleUpdateCourse(c.id, { sealChar: e.target.value })}
                  title="印章单字"
                />
                <input
                  type="text"
                  className="manager-name-input"
                  value={c.name}
                  placeholder="科目名称"
                  onChange={(e) =>
                    handleUpdateCourse(c.id, {
                      name: e.target.value,
                      shortName: e.target.value.trim().slice(0, 4),
                    })
                  }
                />
                <input
                  type="date"
                  className="manager-date-input"
                  value={formatInputDate(c, now)}
                  onChange={(e) => handleDateChange(c.id, e.target.value)}
                />
                <button
                  type="button"
                  className="manager-del-btn"
                  disabled={draft.length <= 1}
                  onClick={() => handleDelete(c.id)}
                  title={draft.length <= 1 ? '至少保留一门科目' : '删除此科'}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="manager-color-row">
                {INK_PALETTE.map((swatch) => (
                  <button
                    key={swatch.color}
                    type="button"
                    className={`color-swatch-dot ${c.inkColor === swatch.color ? 'is-active' : ''}`}
                    style={{ backgroundColor: swatch.color }}
                    onClick={() => handleUpdateCourse(c.id, { inkColor: swatch.color })}
                    title={swatch.name}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Add new course form */}
        <form className="manager-add-box" onSubmit={handleAdd}>
          <div className="manager-add-title">新增考试科目</div>
          <div className="manager-add-fields">
            <input
              type="text"
              className="manager-name-input"
              placeholder="如：高等数学 / 英语六级"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <input
              type="date"
              className="manager-date-input"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
            />
            <input
              type="text"
              maxLength={1}
              className="manager-seal-input is-light"
              placeholder="印"
              value={newSeal}
              onChange={(e) => setNewSeal(e.target.value)}
              title="印章单字（留空自动取首字）"
            />
            <button type="submit" className="ink-chip-btn" disabled={!newName.trim()}>
              <Plus size={14} />
              添加
            </button>
          </div>
          <div className="manager-color-row">
            {INK_PALETTE.map((swatch) => (
              <button
                key={swatch.color}
                type="button"
                className={`color-swatch-dot ${newColor === swatch.color ? 'is-active' : ''}`}
                style={{ backgroundColor: swatch.color }}
                onClick={() => setNewColor(swatch.color)}
                title={swatch.name}
              />
            ))}
          </div>
        </form>

        {/* Footer actions */}
        <div className="manager-footer">
          <button type="button" className="ink-chip-btn" onClick={handleResetDefaults}>
            <RotateCcw size={14} />
            恢复默认四科
          </button>
          <button type="button" className="btn-ink-primary" onClick={handleConfirm}>
            <Check size={15} />
            保存考期
          </button>
        </div>
      </div>
    </div>
  );
};
