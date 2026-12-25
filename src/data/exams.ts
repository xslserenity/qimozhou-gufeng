export type CourseId = string;

export interface ExamCourse {
  id: CourseId;
  name: string;
  shortName: string;
  sealChar: string;
  year?: number;
  month: number;
  day: number;
  dateLabel: string;
  gapNote: string;
  lotVerse: string;
  inkColor: string;
}

export const INK_PALETTE = [
  { name: '朱砂', color: '#b9444c' },
  { name: '黛蓝', color: '#3a5d73' },
  { name: '苍青', color: '#3d6f62' },
  { name: '紫檀', color: '#665378' },
  { name: '赭石', color: '#9e6734' },
  { name: '松墨', color: '#2f574c' },
];

const LOT_VERSES = [
  '先固其本，首战得稳，余者自明。',
  '理顺脉络，调度有度，不惧繁杂。',
  '明辨要隘，逐章推进，一笔成章。',
  '静水流深，寸进亦喜，自有回响。',
  '拨云见日，专攻一隅，破竹可期。',
  '不必求全，翻开首卷，胜过空想。',
];

// Initial state is strictly empty — every user sets their own courses & dates!
export const DEFAULT_EXAM_COURSES: ExamCourse[] = [];

export function resolveExamYear(now: Date): number {
  return now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
}

export function resolveExamDate(course: ExamCourse, now: Date): Date {
  const year = course.year ?? resolveExamYear(now);
  return new Date(year, course.month - 1, course.day, 9, 0, 0, 0);
}

export function formatInputDate(course: ExamCourse, now: Date): string {
  const y = course.year ?? resolveExamYear(now);
  return `${y}-${String(course.month).padStart(2, '0')}-${String(course.day).padStart(2, '0')}`;
}

export function normalizeCourses(rawCourses: ExamCourse[], now: Date): ExamCourse[] {
  if (!rawCourses || rawCourses.length === 0) return [];
  const sorted = [...rawCourses].sort(
    (a, b) => resolveExamDate(a, now).getTime() - resolveExamDate(b, now).getTime()
  );

  return sorted.map((c, idx) => {
    const curDate = resolveExamDate(c, now);
    let gapNote = '首场考试';
    if (idx > 0) {
      const prevDate = resolveExamDate(sorted[idx - 1], now);
      const diff = Math.round((curDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diff <= 0) gapNote = '与上场同日';
      else if (diff === 1) gapNote = '紧接次日';
      else gapNote = `距上场隔 ${diff - 1} 日`;
    }
    const cleanName = c.name.trim() || '未命名科目';
    return {
      ...c,
      name: cleanName,
      shortName: c.shortName?.trim() || cleanName.slice(0, 4),
      sealChar: (c.sealChar?.trim() || cleanName[0] || '卷').slice(0, 1),
      dateLabel: `${c.month}月${c.day}日`,
      gapNote,
      lotVerse: c.lotVerse || LOT_VERSES[idx % LOT_VERSES.length],
      inkColor: c.inkColor || INK_PALETTE[idx % INK_PALETTE.length].color,
    };
  });
}

export function getCourseCountdown(course: ExamCourse, now: Date) {
  const target = resolveExamDate(course, now);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const daysLeft = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  );
  return {
    target,
    daysLeft,
    effectiveHours: Math.max(0, daysLeft * 8),
    isPast: daysLeft < 0,
    isToday: daysLeft === 0,
  };
}

export interface MonthDayCell {
  key: string;
  year: number;
  month: number;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  exam?: ExamCourse;
  exams: ExamCourse[];
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  now: Date,
  courses: ExamCourse[]
): MonthDayCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const todayKey = getTodayKey(now);
  const cells: MonthDayCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const d = new Date(year, monthIndex, 1 - startOffset + i);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const dayNum = d.getDate();
    const key = `${y}-${String(m).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const matchingExams = courses.filter((c) => {
      const cy = c.year ?? resolveExamYear(now);
      return cy === y && c.month === m && c.day === dayNum;
    });

    cells.push({
      key,
      year: y,
      month: m,
      day: dayNum,
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: key === todayKey,
      exam: matchingExams[0],
      exams: matchingExams,
    });
  }

  return cells;
}

export function pickWeightedCourse(
  now: Date,
  courseSeconds: Record<CourseId, number>,
  courses: ExamCourse[],
  excludeId?: CourseId
): ExamCourse | null {
  if (!courses || courses.length === 0) return null;
  const upcoming = courses.filter((c) => !getCourseCountdown(c, now).isPast);
  const pool = upcoming.length > 0 ? upcoming : courses;
  const filtered = pool.length > 1 && excludeId ? pool.filter((c) => c.id !== excludeId) : pool;

  const weights = filtered.map((c) => {
    const { daysLeft } = getCourseCountdown(c, now);
    const urgencyWeight = 1 / Math.max(1, daysLeft);
    const studiedHours = (courseSeconds[c.id] || 0) / 3600;
    const neglectBoost = 1 / (1 + studiedHours * 0.35);
    return urgencyWeight * 0.65 + neglectBoost * 0.35;
  });

  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < filtered.length; i++) {
    r -= weights[i];
    if (r <= 0) return filtered[i];
  }
  return filtered[0];
}

export function getTodayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatStudyTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  if (mins === 0) return '尚未落笔';
  if (mins < 60) return `${mins} 分钟`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} 小时` : `${h} 时 ${m} 分`;
}
