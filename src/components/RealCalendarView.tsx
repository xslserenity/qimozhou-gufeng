import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Settings2 } from 'lucide-react';
import {
  CourseId,
  ExamCourse,
  buildMonthGrid,
  formatStudyTime,
  getCourseCountdown,
  getTodayKey,
  resolveExamDate,
} from '../data/exams';

interface RealCalendarViewProps {
  now: Date;
  courses: ExamCourse[];
  dailySeconds: Record<string, number>;
  courseSeconds: Record<CourseId, number>;
  onSelectCourseToStudy: (courseId: CourseId) => void;
  onOpenCourseManager: () => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const CN_MONTHS = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
];

export const RealCalendarView: React.FC<RealCalendarViewProps> = ({
  now,
  courses,
  dailySeconds,
  courseSeconds,
  onSelectCourseToStudy,
  onOpenCourseManager,
}) => {
  const nearestExam = useMemo(
    () => courses.find((c) => !getCourseCountdown(c, now).isPast) || courses[0],
    [courses, now]
  );
  const nearestDate = useMemo(
    () => (nearestExam ? resolveExamDate(nearestExam, now) : now),
    [nearestExam, now]
  );
  const [viewYear, setViewYear] = useState<number>(() => now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => now.getMonth()); // 0-11
  const [selectedKey, setSelectedKey] = useState<string>(() => getTodayKey(now));

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, now, courses),
    [viewYear, viewMonth, now, courses]
  );

  const selectedCell = useMemo(
    () => cells.find((c) => c.key === selectedKey) || cells.find((c) => c.isToday) || cells[0],
    [cells, selectedKey]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToExamMonth = () => {
    const y = nearestDate.getFullYear();
    const m = nearestDate.getMonth();
    const d = nearestDate.getDate();
    setViewYear(y);
    setViewMonth(m);
    setSelectedKey(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  };

  const selectedStudied = selectedCell ? dailySeconds[selectedCell.key] || 0 : 0;

  return (
    <div className="page-container calendar-page">
      {/* Month header */}
      <div className="cal-top-bar">
        <div className="cal-month-title">
          <h2>
            {viewYear} 年 {CN_MONTHS[viewMonth]}
          </h2>
        </div>

        <div className="cal-nav-group">
          <button type="button" className="ink-chip-btn" onClick={onOpenCourseManager}>
            <Settings2 size={14} />
            设置考试ddl
          </button>
          {nearestExam &&
            !(viewYear === nearestDate.getFullYear() && viewMonth === nearestDate.getMonth()) && (
              <button type="button" className="ink-chip-btn" onClick={jumpToExamMonth}>
                看最近考期
              </button>
            )}
          <button
            type="button"
            className="cal-arrow-btn"
            onClick={() => shiftMonth(-1)}
            aria-label="上一月"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="cal-arrow-btn"
            onClick={() => shiftMonth(1)}
            aria-label="下一月"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Real 7-column calendar */}
      <div className="real-calendar">
        <div className="cal-weekdays">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-weekday">
              {w}
            </div>
          ))}
        </div>

        <div className="cal-days-grid">
          {cells.map((cell) => {
            const studied = dailySeconds[cell.key] || 0;
            const isSelected = selectedCell?.key === cell.key;
            return (
              <button
                key={cell.key}
                type="button"
                className={[
                  'real-day-cell',
                  !cell.inCurrentMonth ? 'is-outside' : '',
                  cell.isToday ? 'is-today' : '',
                  isSelected ? 'is-selected' : '',
                  cell.exam ? 'is-exam' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setSelectedKey(cell.key)}
              >
                <span className="day-number">{cell.day}</span>
                {cell.exam ? (
                  <span
                    className="exam-seal"
                    style={{ backgroundColor: cell.exam.inkColor }}
                    title={cell.exam.name}
                  >
                    {cell.exam.sealChar}
                  </span>
                ) : studied > 0 ? (
                  <span className="study-ink-dot" />
                ) : (
                  <span className="day-spacer" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected date concise detail */}
      {selectedCell && (
        <div className="cal-selected-bar">
          <div className="cal-selected-left">
            <span className="cal-selected-date">
              {selectedCell.month} 月 {selectedCell.day} 日
              {selectedCell.isToday ? ' · 今日' : ''}
            </span>
            {selectedCell.exams.length > 0 && (
              <span className="cal-selected-exam">
                {selectedCell.exams.map((ex) => `${ex.name}（${ex.gapNote}）`).join('、')}
              </span>
            )}
          </div>
          <span className="cal-selected-time">{formatStudyTime(selectedStudied)}</span>
        </div>
      )}

      {/* Custom exam schedule list */}
      <div className="exam-schedule-list">
        {courses.length === 0 ? (
          <div className="empty-courses-card">
            <p>还没有添加考试科目哦，添上你的考试科目与日期，日历和倒计时就会自动亮起。</p>
            <button type="button" className="btn-ink-primary" onClick={onOpenCourseManager}>
              <Settings2 size={15} />
              立即添加考试科目
            </button>
          </div>
        ) : (
          courses.map((course) => {
            const cd = getCourseCountdown(course, now);
            const sec = courseSeconds[course.id] || 0;
            return (
              <button
                key={course.id}
                type="button"
                className="exam-row-item"
                onClick={() => onSelectCourseToStudy(course.id)}
              >
                <div className="exam-row-left">
                  <span className="row-seal" style={{ backgroundColor: course.inkColor }}>
                    {course.sealChar}
                  </span>
                  <div className="exam-row-meta">
                    <strong>{course.name}</strong>
                    <span>
                      {course.dateLabel} · {course.gapNote}
                    </span>
                  </div>
                </div>
                <div className="exam-row-right">
                  <span className="days-left-num">
                    {cd.daysLeft > 0 ? `余 ${cd.daysLeft} 日` : cd.daysLeft === 0 ? '今日开考' : '已毕'}
                  </span>
                  <span className="studied-label">{formatStudyTime(sec)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
