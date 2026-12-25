import React from 'react';
import { X, Compass, ArrowRight, Settings2 } from 'lucide-react';
import {
  CourseId,
  ExamCourse,
  formatStudyTime,
  getCourseCountdown,
} from '../data/exams';
import { soundEngine } from '../utils/audio';

interface StartStudyModalProps {
  now: Date;
  courses: ExamCourse[];
  courseSeconds: Record<CourseId, number>;
  onClose: () => void;
  onPickCourse: (courseId: CourseId) => void;
  onGoDivination: () => void;
  onManageCourses: () => void;
}

export const StartStudyModal: React.FC<StartStudyModalProps> = ({
  now,
  courses,
  courseSeconds,
  onClose,
  onPickCourse,
  onGoDivination,
  onManageCourses,
}) => {
  return (
    <div className="ink-modal-backdrop" onClick={onClose}>
      <div className="start-study-sheet" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ink-modal-close" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>

        <div className="start-sheet-head">
          <span className="start-head-seal">卷</span>
          <div>
            <h3>择一卷，这就开始学</h3>
            <p>不必等状态圆满，挑定一科，坐下来翻开第一页便是。</p>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="empty-courses-card">
            <p>你还没有添加任何考试科目，先填上自己的考试 ddl 吧！</p>
            <button
              type="button"
              className="btn-ink-primary"
              onClick={() => {
                soundEngine.playBambooClack();
                onManageCourses();
              }}
            >
              <Settings2 size={15} />
              去添加我的考试科目
            </button>
          </div>
        ) : (
          <div className="start-course-grid">
            {courses.map((course) => {
              const cd = getCourseCountdown(course, now);
              const studied = courseSeconds[course.id] || 0;
              return (
                <button
                  key={course.id}
                  type="button"
                  className="start-course-card"
                  onClick={() => {
                    soundEngine.playBambooClack();
                    onPickCourse(course.id);
                  }}
                >
                  <div className="start-card-top">
                    <span className="start-card-seal" style={{ backgroundColor: course.inkColor }}>
                      {course.sealChar}
                    </span>
                    <span className="start-card-days">
                      {cd.daysLeft > 0 ? `余 ${cd.daysLeft} 日` : '考期将至'}
                    </span>
                  </div>
                  <strong className="start-card-name">{course.name}</strong>
                  <div className="start-card-meta">
                    <span>{course.dateLabel}</span>
                    <span>·</span>
                    <span>{formatStudyTime(studied)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className="start-divination-banner"
          onClick={() => {
            soundEngine.playBambooClack();
            onGoDivination();
          }}
        >
          <div className="div-banner-left">
            <span className="div-banner-icon">
              <Compass size={18} />
            </span>
            <div>
              <strong>拿不定主意？去摇签筒</strong>
              <span>交与案头老竹签筒，摇出一科立刻开卷</span>
            </div>
          </div>
          <ArrowRight size={17} className="div-banner-arrow" />
        </button>

        <button
          type="button"
          className="start-manage-link"
          onClick={() => {
            soundEngine.playBambooClack();
            onManageCourses();
          }}
        >
          <Settings2 size={14} />
          <span>修改 / 新增考试科目与时间</span>
        </button>
      </div>
    </div>
  );
};
