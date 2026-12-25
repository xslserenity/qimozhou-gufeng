import { CourseId, DEFAULT_EXAM_COURSES, ExamCourse } from '../data/exams';
import type { DumpItem } from '../components/MusicAndDumpView';
import type { WeatherMode } from '../components/JiangnanWorld';

export interface UserProfile {
  id: string;
  name: string;
  sealChar: string;
  inkColor: string;
  pin?: string;
  createdAt: number;
}

export interface UserRegistry {
  users: UserProfile[];
  activeUserId: string;
}

export interface UserStudyData {
  courses: ExamCourse[];
  courseSeconds: Record<CourseId, number>;
  dailySeconds: Record<string, number>;
  dumpItems: DumpItem[];
  weather: WeatherMode;
  activeFocus: {
    courseId: CourseId;
    startTs: number;
  } | null;
}

const REGISTRY_KEY = 'jiangnan_users_registry_v1';
const LEGACY_DATA_KEY = 'jiangnan_study_desk_v4';

export function getUserDataKey(userId: string): string {
  return `jiangnan_user_data_${userId}`;
}

export function getUserGameKey(userId: string, gameKey: string): string {
  return `jiangnan_u_${userId}_game_${gameKey}`;
}

export function createEmptyUserData(withDefaultCourses = true): UserStudyData {
  return {
    courses: withDefaultCourses
      ? DEFAULT_EXAM_COURSES.map((c) => ({ ...c }))
      : [
          {
            id: `c_${Date.now()}`,
            name: '我的第一门考试',
            shortName: '首场考试',
            sealChar: '卷',
            month: new Date().getMonth() + 1,
            day: Math.min(28, new Date().getDate() + 7),
            dateLabel: '',
            gapNote: '首场大考',
            lotVerse: '先固其本，首战得稳，余者自明。',
            inkColor: '#3d6f62',
          },
        ],
    courseSeconds: {},
    dailySeconds: {},
    dumpItems: [],
    weather: 'rain',
    activeFocus: null,
  };
}

export function loadUserRegistry(): UserRegistry {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserRegistry>;
      if (Array.isArray(parsed.users) && parsed.users.length > 0) {
        const activeId = parsed.users.some((u) => u.id === parsed.activeUserId)
          ? (parsed.activeUserId as string)
          : parsed.users[0].id;
        return { users: parsed.users, activeUserId: activeId };
      }
    }
  } catch {
    // ignore
  }

  // First-time init: create default profile and migrate any legacy v4 study data seamlessly!
  const defaultUser: UserProfile = {
    id: 'scholar_default',
    name: '临窗书生',
    sealChar: '砚',
    inkColor: '#b9444c',
    createdAt: Date.now(),
  };

  try {
    const legacyRaw = localStorage.getItem(LEGACY_DATA_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<UserStudyData>;
      const migrated: UserStudyData = {
        ...createEmptyUserData(true),
        courseSeconds: legacy.courseSeconds || {},
        dailySeconds: legacy.dailySeconds || {},
        dumpItems: Array.isArray(legacy.dumpItems) ? legacy.dumpItems : [],
        weather: legacy.weather === 'clear' ? 'clear' : 'rain',
        activeFocus: legacy.activeFocus || null,
      };
      localStorage.setItem(getUserDataKey(defaultUser.id), JSON.stringify(migrated));
    }
  } catch {
    // ignore
  }

  const reg: UserRegistry = { users: [defaultUser], activeUserId: defaultUser.id };
  saveUserRegistry(reg);
  return reg;
}

export function saveUserRegistry(reg: UserRegistry) {
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(reg));
  } catch {
    // ignore
  }
}

export function loadUserStudyData(userId: string): UserStudyData {
  try {
    const raw = localStorage.getItem(getUserDataKey(userId));
    if (!raw) return createEmptyUserData(true);
    const parsed = JSON.parse(raw) as Partial<UserStudyData>;
    return {
      courses:
        Array.isArray(parsed.courses) && parsed.courses.length > 0
          ? parsed.courses
          : DEFAULT_EXAM_COURSES.map((c) => ({ ...c })),
      courseSeconds: parsed.courseSeconds || {},
      dailySeconds: parsed.dailySeconds || {},
      dumpItems: Array.isArray(parsed.dumpItems) ? parsed.dumpItems : [],
      weather: parsed.weather === 'clear' ? 'clear' : 'rain',
      activeFocus: parsed.activeFocus || null,
    };
  } catch {
    return createEmptyUserData(true);
  }
}

export function saveUserStudyData(userId: string, data: UserStudyData) {
  try {
    localStorage.setItem(getUserDataKey(userId), JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function deleteUserAllData(userId: string) {
  try {
    localStorage.removeItem(getUserDataKey(userId));
    ['pitchpot', 'chuiwan', 'cuju', 'polo', 'guanpu'].forEach((g) => {
      localStorage.removeItem(getUserGameKey(userId, g));
    });
  } catch {
    // ignore
  }
}

export function getUserSummaryStats(userId: string): {
  courseCount: number;
  totalSeconds: number;
  planeCount: number;
} {
  const d = loadUserStudyData(userId);
  const totalSeconds = Object.values(d.dailySeconds).reduce((acc, v) => acc + (v || 0), 0);
  return {
    courseCount: d.courses.length,
    totalSeconds,
    planeCount: d.dumpItems.length,
  };
}

export function exportUserBackup(profile: UserProfile): string {
  const data = loadUserStudyData(profile.id);
  const games: Record<string, string | null> = {};
  ['pitchpot', 'chuiwan', 'cuju', 'polo', 'guanpu'].forEach((g) => {
    games[g] = localStorage.getItem(getUserGameKey(profile.id, g));
  });
  const payload = { version: 1, profile, data, games };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function importUserBackup(
  code: string
): { profile: UserProfile; data: UserStudyData; games: Record<string, string | null> } | null {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    const parsed = JSON.parse(json) as {
      profile?: UserProfile;
      data?: UserStudyData;
      games?: Record<string, string | null>;
    };
    if (!parsed.profile || !parsed.data || !parsed.profile.name) return null;
    const newId = `scholar_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    return {
      profile: {
        ...parsed.profile,
        id: newId,
        createdAt: Date.now(),
      },
      data: parsed.data,
      games: parsed.games || {},
    };
  } catch {
    return null;
  }
}
