import React from 'react';
import { CloudRain, Waves, PenTool, VolumeX, Send } from 'lucide-react';
import { ExamCourse, formatClock } from '../data/exams';
import { AmbientMode } from '../utils/audio';
import { JiangnanWorld, WeatherMode } from './JiangnanWorld';

interface FocusSanctuaryProps {
  course: ExamCourse;
  elapsedSeconds: number;
  weather: WeatherMode;
  ambient: AmbientMode;
  planeLaunchId: number;
  onChangeAmbient: (mode: AmbientMode) => void;
  onOpenTreehole: () => void;
  onFinish: () => void;
}

export const FocusSanctuary: React.FC<FocusSanctuaryProps> = ({
  course,
  elapsedSeconds,
  weather,
  ambient,
  planeLaunchId,
  onChangeAmbient,
  onOpenTreehole,
  onFinish,
}) => {
  return (
    <main className="focus-world-page">
      <div className="focus-drama-wrap">
        <JiangnanWorld
          weather={weather}
          focusMode={true}
          planeLaunchId={planeLaunchId}
          idleAlertPulse={false}
          onClickCalendar={() => {}}
          onClickLots={() => {}}
          onClickPitchPot={() => {}}
          onClickIncense={() => {}}
          onClickWakePaper={() => {}}
          onClickSoothePaper={() => {}}
          onClickTreehole={onOpenTreehole}
          onClickBook={() => {}}
        />

        <div className="focus-floating-plaque">
          <div className="focus-plaque-course">
            <span className="focus-seal" style={{ backgroundColor: course.inkColor }}>
              {course.sealChar}
            </span>
            <span>奋笔疾书 · {course.name}</span>
          </div>
          <div className="focus-plaque-clock">{formatClock(elapsedSeconds)}</div>
        </div>
      </div>

      <div className="focus-bottom-strip">
        <div className="focus-ambient-group">
          <button
            type="button"
            className={ambient === 'off' ? 'is-active' : ''}
            onClick={() => onChangeAmbient('off')}
          >
            <VolumeX size={14} />
            静
          </button>
          <button
            type="button"
            className={ambient === 'stream' ? 'is-active' : ''}
            onClick={() => onChangeAmbient('stream')}
          >
            <Waves size={14} />
            流水
          </button>
          <button
            type="button"
            className={ambient === 'rain' ? 'is-active' : ''}
            onClick={() => onChangeAmbient('rain')}
          >
            <CloudRain size={14} />
            下雨
          </button>
          <button
            type="button"
            className={ambient === 'writing' ? 'is-active' : ''}
            onClick={() => onChangeAmbient('writing')}
          >
            <PenTool size={14} />
            写字
          </button>
        </div>

        <div className="focus-action-row">
          <button type="button" className="btn-ink-ghost" onClick={onOpenTreehole}>
            <Send size={14} />
            放纸飞机
          </button>
          <button type="button" className="btn-finish-ink" onClick={onFinish}>
            掩卷收工
          </button>
        </div>
      </div>
    </main>
  );
};
