import { CourseId, ExamCourse } from '../data/exams';
import type { DumpItem } from '../components/MusicAndDumpView';
import type { WeatherMode } from '../components/JiangnanWorld';

export interface UserProfile {
  id: string;
  username: string;
  name: string;
  sealChar: string;
  inkColor: string;
  passwordHash: string;
  createdAt: number;
}

export interface UserRegistry {
  users: UserProfile[];
  activeUserId: string | null;
}

export interface UserStudyData {
  courses: ExamCourse[];
  courseSeconds: Record<CourseId, number>;
  dailySeconds: Record<string, number>;
  dumpItems: DumpItem[];
  weather: WeatherMode;
  deepseekKey?: string;
  activeFocus: {
    courseId: CourseId;
    startTs: number;
  } | null;
}

const REGISTRY_KEY = 'gufeng_study_users_v2';

export function getUserDataKey(userId: string): string {
  return `gufeng_study_data_${userId}`;
}

export function getUserGameKey(userId: string, gameKey: string): string {
  return `gufeng_study_u_${userId}_game_${gameKey}`;
}

/** Hash passwords locally using Web Crypto SHA-256 (with deterministic fallback) */
export async function hashPassword(raw: string): Promise<string> {
  const clean = raw.trim();
  if (!clean) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const buf = new TextEncoder().encode(`gufeng_salt_v2:${clean}`);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fall through
    }
  }
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

/** Always starts with ZERO personal exam courses! */
export function createEmptyUserData(): UserStudyData {
  return {
    courses: [],
    courseSeconds: {},
    dailySeconds: {},
    dumpItems: [],
    weather: 'rain',
    deepseekKey: '',
    activeFocus: null,
  };
}

export function loadUserRegistry(): UserRegistry {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserRegistry>;
      const users = Array.isArray(parsed.users) ? parsed.users : [];
      const activeUserId =
        parsed.activeUserId && users.some((u) => u.id === parsed.activeUserId)
          ? parsed.activeUserId
          : null;
      return { users, activeUserId };
    }
  } catch {
    // ignore
  }
  return { users: [], activeUserId: null };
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
    if (!raw) return createEmptyUserData();
    const parsed = JSON.parse(raw) as Partial<UserStudyData>;
    return {
      courses: Array.isArray(parsed.courses) ? parsed.courses : [],
      courseSeconds: parsed.courseSeconds || {},
      dailySeconds: parsed.dailySeconds || {},
      dumpItems: Array.isArray(parsed.dumpItems) ? parsed.dumpItems : [],
      weather: parsed.weather === 'clear' ? 'clear' : 'rain',
      deepseekKey: typeof parsed.deepseekKey === 'string' ? parsed.deepseekKey : '',
      activeFocus: parsed.activeFocus || null,
    };
  } catch {
    return createEmptyUserData();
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
  const safeData: UserStudyData = { ...data, deepseekKey: '' }; // Never export secret API keys inside shareable backup codes!
  const games: Record<string, string | null> = {};
  ['pitchpot', 'chuiwan', 'cuju', 'polo', 'guanpu'].forEach((g) => {
    games[g] = localStorage.getItem(getUserGameKey(profile.id, g));
  });
  const payload = { version: 2, profile, data: safeData, games };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function importUserBackup(
  code: string
): { profile: UserProfile; data: UserStudyData; games: Record<string, string | null> } | null {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    const parsed = JSON.parse(json) as {
      profile?: Partial<UserProfile>;
      data?: UserStudyData;
      games?: Record<string, string | null>;
    };
    if (!parsed.profile || !parsed.data || !parsed.profile.name) return null;
    const newId = `scholar_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    return {
      profile: {
        id: newId,
        username: parsed.profile.username || parsed.profile.name,
        name: parsed.profile.name,
        sealChar: (parsed.profile.sealChar || parsed.profile.name[0] || '砚').slice(0, 1),
        inkColor: parsed.profile.inkColor || '#3d6f62',
        passwordHash: parsed.profile.passwordHash || '',
        createdAt: Date.now(),
      },
      data: {
        ...createEmptyUserData(),
        ...parsed.data,
      },
      games: parsed.games || {},
    };
  } catch {
    return null;
  }
}
