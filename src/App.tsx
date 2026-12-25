import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CalendarDays, Compass, Target, Wind, CloudRain, Sun } from 'lucide-react';
import {
  CourseId,
  ExamCourse,
  formatStudyTime,
  getCourseCountdown,
  getTodayKey,
  normalizeCourses,
} from './data/exams';
import { SOOTHE_SCRIPTS, WAKE_SCRIPTS, fillTemplate } from './data/quotes';
import { AmbientMode, soundEngine } from './utils/audio';
import {
  UserProfile,
  UserRegistry,
  UserStudyData,
  createEmptyUserData,
  deleteUserAllData,
  getUserGameKey,
  importUserBackup,
  loadUserRegistry,
  loadUserStudyData,
  saveUserRegistry,
  saveUserStudyData,
} from './utils/userStore';
import { JiangnanWorld, WeatherMode } from './components/JiangnanWorld';
import { RealCalendarView } from './components/RealCalendarView';
import { DivinationView } from './components/DivinationView';
import { GamesHub } from './components/GamesHub';
import { DumpItem, MusicAndDumpView } from './components/MusicAndDumpView';
import { IcebreakerDrawer } from './components/IcebreakerDrawer';
import { FocusSanctuary } from './components/FocusSanctuary';
import { PaperLetterData, PaperLetterModal } from './components/PaperLetterModal';
import { PaperPlaneModal } from './components/PaperPlaneModal';
import { StartStudyModal } from './components/StartStudyModal';
import { CourseManagerModal } from './components/CourseManagerModal';
import { UserModal } from './components/UserModal';

type NavTab = 'desk' | 'calendar' | 'divination' | 'pitchpot' | 'wind';

export function App() {
  const [registry, setRegistry] = useState<UserRegistry>(loadUserRegistry);
  const [data, setData] = useState<UserStudyData>(() =>
    loadUserStudyData(loadUserRegistry().activeUserId)
  );
  const [tab, setTab] = useState<NavTab>('desk');
  const [now, setNow] = useState<Date>(() => new Date());

  const activeUser = useMemo(
    () => registry.users.find((u) => u.id === registry.activeUserId) || registry.users[0],
    [registry]
  );

  const normalizedCourses = useMemo(
    () => normalizeCourses(data.courses, now),
    [data.courses, now]
  );

  const [selectedCourseId, setSelectedCourseId] = useState<CourseId>(
    () => data.activeFocus?.courseId || normalizedCourses[0]?.id || 'syssec'
  );
  const [showStartModal, setShowStartModal] = useState(false);
  const [showCourseManager, setShowCourseManager] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showIcebreaker, setShowIcebreaker] = useState(false);
  const [showTreehole, setShowTreehole] = useState(false);
  const [activeLetter, setActiveLetter] = useState<PaperLetterData | null>(null);
  const [planeLaunchId, setPlaneLaunchId] = useState(0);
  const [screenShake, setScreenShake] = useState(false);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [ambient, setAmbient] = useState<AmbientMode>('off');
  const [focusElapsed, setFocusElapsed] = useState<number>(() =>
    data.activeFocus
      ? Math.max(0, Math.floor((Date.now() - data.activeFocus.startTs) / 1000))
      : 0
  );

  const lastWakeIdx = useRef(-1);
  const lastSootheIdx = useRef(-1);
  const letterCounter = useRef(1);

  const firstExam = useMemo(
    () =>
      normalizedCourses.find((c) => !getCourseCountdown(c, now).isPast) || normalizedCourses[0],
    [normalizedCourses, now]
  );
  const firstCountdown = useMemo(() => getCourseCountdown(firstExam, now), [firstExam, now]);

  // Persist active user's study data strictly under their own namespaced key
  useEffect(() => {
    saveUserStudyData(registry.activeUserId, data);
  }, [registry.activeUserId, data]);

  // Persist user registry
  useEffect(() => {
    saveUserRegistry(registry);
  }, [registry]);

  // Keep selectedCourseId valid when courses change
  useEffect(() => {
    if (!normalizedCourses.some((c) => c.id === selectedCourseId) && normalizedCourses[0]) {
      setSelectedCourseId(normalizedCourses[0].id);
    }
  }, [normalizedCourses, selectedCourseId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Timestamp-based accurate timer for Android lock screen & backgrounding
  useEffect(() => {
    if (!data.activeFocus) {
      setFocusElapsed(0);
      return;
    }
    const startTs = data.activeFocus.startTs;
    const syncElapsed = () => {
      setFocusElapsed(Math.max(0, Math.floor((Date.now() - startTs) / 1000)));
    };
    syncElapsed();
    const id = window.setInterval(syncElapsed, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncElapsed();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [data.activeFocus]);

  useEffect(() => {
    return () => {
      soundEngine.stopAmbient();
      soundEngine.stopPurr();
    };
  }, []);

  // --- Multi-user isolation handlers ---
  const activateUser = (nextRegistry: UserRegistry, nextData: UserStudyData) => {
    soundEngine.stopAmbient();
    soundEngine.stopPurr();
    setAmbient('off');
    setActiveLetter(null);
    setShowIcebreaker(false);
    setShowTreehole(false);
    setShowStartModal(false);
    setIdleSeconds(0);
    setRegistry(nextRegistry);
    setData(nextData);
    const norm = normalizeCourses(nextData.courses, now);
    setSelectedCourseId(nextData.activeFocus?.courseId || norm[0]?.id || 'syssec');
  };

  const handleSwitchUser = (userId: string) => {
    const nextReg: UserRegistry = { ...registry, activeUserId: userId };
    const nextData = loadUserStudyData(userId);
    activateUser(nextReg, nextData);
  };

  const handleCreateUser = (
    profileInput: Omit<UserProfile, 'id' | 'createdAt'>,
    withDefaultCourses: boolean
  ) => {
    const newProfile: UserProfile = {
      ...profileInput,
      id: `scholar_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      createdAt: Date.now(),
    };
    const freshData = createEmptyUserData(withDefaultCourses);
    saveUserStudyData(newProfile.id, freshData);
    const nextReg: UserRegistry = {
      users: [...registry.users, newProfile],
      activeUserId: newProfile.id,
    };
    activateUser(nextReg, freshData);
  };

  const handleDeleteUser = (userId: string) => {
    if (registry.users.length <= 1 || userId === registry.activeUserId) return;
    deleteUserAllData(userId);
    setRegistry((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
  };

  const handleImportUser = (
    imported: NonNullable<ReturnType<typeof importUserBackup>>
  ) => {
    saveUserStudyData(imported.profile.id, imported.data);
    Object.entries(imported.games).forEach(([g, val]) => {
      if (val !== null) {
        try {
          localStorage.setItem(getUserGameKey(imported.profile.id, g), val);
        } catch {
          // ignore
        }
      }
    });
    const nextReg: UserRegistry = {
      users: [...registry.users, imported.profile],
      activeUserId: imported.profile.id,
    };
    activateUser(nextReg, imported.data);
  };

  const handleSaveCourses = (nextCourses: ExamCourse[]) => {
    setData((prev) => ({
      ...prev,
      courses: nextCourses,
    }));
  };

  const pickIndex = (len: number, ref: React.MutableRefObject<number>) => {
    let idx = Math.floor(Math.random() * len);
    if (len > 1 && idx === ref.current) idx = (idx + 1) % len;
    ref.current = idx;
    return idx;
  };

  const openPaperBall = useCallback(
    (kind: 'wake' | 'soothe', autoTriggered = false) => {
      const pool = kind === 'wake' ? WAKE_SCRIPTS : SOOTHE_SCRIPTS;
      const ref = kind === 'wake' ? lastWakeIdx : lastSootheIdx;
      const idx = pickIndex(pool.length, ref);
      const text = fillTemplate(pool[idx], firstCountdown.daysLeft, firstCountdown.effectiveHours);

      soundEngine.playPaperUnfold();
      if (kind === 'wake') {
        soundEngine.playRulerTap();
        if (navigator.vibrate) {
          navigator.vibrate(autoTriggered ? [120, 60, 180] : [70, 40, 90]);
        }
        setScreenShake(true);
        window.setTimeout(() => setScreenShake(false), 480);
      } else {
        soundEngine.playGuqinChime();
      }

      letterCounter.current += 1;
      setActiveLetter({
        id: letterCounter.current,
        kind,
        text,
        autoTriggered,
      });
    },
    [firstCountdown.daysLeft, firstCountdown.effectiveHours]
  );

  // Idle detection: if sitting on Desk without studying for 45s, auto-unfold wake-up paper + vibrate!
  useEffect(() => {
    if (
      data.activeFocus ||
      tab !== 'desk' ||
      activeLetter ||
      showStartModal ||
      showCourseManager ||
      showUserModal ||
      showIcebreaker ||
      showTreehole
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setIdleSeconds((prev) => {
        const next = prev + 1;
        if (next === 45 || (next > 45 && (next - 45) % 90 === 0)) {
          openPaperBall('wake', true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    data.activeFocus,
    tab,
    activeLetter,
    showStartModal,
    showCourseManager,
    showUserModal,
    showIcebreaker,
    showTreehole,
    openPaperBall,
  ]);

  const selectedCourse = useMemo(
    () => normalizedCourses.find((c) => c.id === selectedCourseId) || normalizedCourses[0],
    [normalizedCourses, selectedCourseId]
  );

  const todaySeconds = data.dailySeconds[getTodayKey(now)] || 0;

  const handleStartFocus = (courseId: CourseId = selectedCourseId) => {
    setSelectedCourseId(courseId);
    setShowIcebreaker(false);
    setActiveLetter(null);
    setIdleSeconds(0);
    setData((prev) => ({
      ...prev,
      activeFocus: {
        courseId,
        startTs: Date.now(),
      },
    }));
  };

  const handleFinishFocus = () => {
    if (!data.activeFocus) return;
    const duration = Math.max(0, Math.floor((Date.now() - data.activeFocus.startTs) / 1000));
    const finishedCourse =
      normalizedCourses.find((c) => c.id === data.activeFocus?.courseId) || selectedCourse;
    const key = getTodayKey(new Date());

    setData((prev) => ({
      ...prev,
      activeFocus: null,
      courseSeconds:
        duration >= 10
          ? {
              ...prev.courseSeconds,
              [finishedCourse.id]: (prev.courseSeconds[finishedCourse.id] || 0) + duration,
            }
          : prev.courseSeconds,
      dailySeconds:
        duration >= 10
          ? {
              ...prev.dailySeconds,
              [key]: (prev.dailySeconds[key] || 0) + duration,
            }
          : prev.dailySeconds,
    }));

    setIdleSeconds(0);
    setTab('desk');
    if (duration >= 10) {
      soundEngine.playGuqinChime();
      const mins = Math.max(1, Math.round(duration / 60));
      letterCounter.current += 1;
      setActiveLetter({
        id: letterCounter.current,
        kind: 'soothe',
        text: `刚刚静心伏案 ${mins} 分钟，读了《${finishedCourse.name}》。已记入「${activeUser.name}」的岁时薄中。歇口茶，摸摸小狸猫吧。`,
      });
    }
  };

  const handleAmbient = (mode: AmbientMode) => {
    setAmbient(mode);
    soundEngine.setAmbient(mode);
  };

  const toggleWeather = () => {
    const next: WeatherMode = data.weather === 'rain' ? 'clear' : 'rain';
    setData((prev) => ({ ...prev, weather: next }));
    if (ambient === 'rain' && next === 'clear') {
      handleAmbient('stream');
    } else if (ambient === 'stream' && next === 'rain') {
      handleAmbient('rain');
    }
  };

  const handleFlyPlane = (text: string) => {
    const t = new Date();
    const createdAt = `${String(t.getHours()).padStart(2, '0')}:${String(
      t.getMinutes()
    ).padStart(2, '0')}`;
    const item: DumpItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      createdAt,
    };
    setData((prev) => ({ ...prev, dumpItems: [item, ...prev.dumpItems] }));
    setShowTreehole(false);
    setTab('desk');
    setPlaneLaunchId((n) => n + 1);
  };

  const handleRemoveDump = (id: string) => {
    setData((prev) => ({
      ...prev,
      dumpItems: prev.dumpItems.filter((item) => item.id !== id),
    }));
  };

  const handleClearDump = () => {
    soundEngine.playPaperUnfold();
    setData((prev) => ({ ...prev, dumpItems: [] }));
  };

  // Focus Sanctuary
  if (data.activeFocus) {
    const activeCourse =
      normalizedCourses.find((c) => c.id === data.activeFocus?.courseId) || selectedCourse;
    return (
      <>
        <FocusSanctuary
          course={activeCourse}
          elapsedSeconds={focusElapsed}
          weather={data.weather}
          ambient={ambient}
          planeLaunchId={planeLaunchId}
          onChangeAmbient={handleAmbient}
          onOpenTreehole={() => setShowTreehole(true)}
          onFinish={handleFinishFocus}
        />
        {showTreehole && (
          <PaperPlaneModal onClose={() => setShowTreehole(false)} onFlyAway={handleFlyPlane} />
        )}
      </>
    );
  }

  return (
    <div className={`ink-app ${screenShake ? 'is-shaking-screen' : ''}`}>
      {/* Pure White Minimal Header */}
      <header className="ink-header">
        <div className="ink-brand">
          <span className="brand-seal">砚</span>
          <span className="brand-title">期末周之古风小女子体验服</span>
        </div>

        <nav className="desktop-nav" aria-label="书房导航">
          <button
            type="button"
            className={tab === 'desk' ? 'is-active' : ''}
            onClick={() => setTab('desk')}
          >
            书案
          </button>
          <button
            type="button"
            className={tab === 'calendar' ? 'is-active' : ''}
            onClick={() => setTab('calendar')}
          >
            岁时
          </button>
          <button
            type="button"
            className={tab === 'divination' ? 'is-active' : ''}
            onClick={() => setTab('divination')}
          >
            求签
          </button>
          <button
            type="button"
            className={tab === 'pitchpot' ? 'is-active' : ''}
            onClick={() => setTab('pitchpot')}
          >
            雅戏
          </button>
          <button
            type="button"
            className={tab === 'wind' ? 'is-active' : ''}
            onClick={() => setTab('wind')}
          >
            听风
          </button>
        </nav>

        <div className="header-right-group">
          <button
            type="button"
            className="header-countdown-pill"
            onClick={() => setTab('calendar')}
          >
            <span className="countdown-dot" />
            <span>
              {firstExam.shortName} ·{' '}
              {firstCountdown.daysLeft > 0 ? (
                <>
                  余 <strong>{firstCountdown.daysLeft}</strong> 日
                </>
              ) : firstCountdown.daysLeft === 0 ? (
                <strong>今日开考</strong>
              ) : (
                '考期已过'
              )}
            </span>
          </button>

          <button
            type="button"
            className="header-user-pill"
            onClick={() => {
              soundEngine.playBambooClack();
              setShowUserModal(true);
            }}
            title="切换 / 新建独立书生账号"
          >
            <span className="header-user-seal" style={{ backgroundColor: activeUser.inkColor }}>
              {activeUser.sealChar}
            </span>
            <span className="header-user-name">{activeUser.name}</span>
          </button>
        </div>
      </header>

      {/* Main Tabbed Stage */}
      <main className={`ink-main ${tab === 'desk' ? 'is-desk-stage' : ''}`}>
        {tab === 'desk' && (
          <div className="drama-desk-layout">
            {/* Portrait 9:16 2nd-Floor Jiangnan Scene Frame */}
            <div className="drama-frame-outer">
              <JiangnanWorld
                weather={data.weather}
                focusMode={false}
                planeLaunchId={planeLaunchId}
                idleAlertPulse={idleSeconds >= 28}
                onClickCalendar={() => {
                  soundEngine.playBambooClack();
                  setTab('calendar');
                }}
                onClickLots={() => {
                  soundEngine.playBambooClack();
                  setTab('divination');
                }}
                onClickPitchPot={() => {
                  soundEngine.playBambooClack();
                  setTab('pitchpot');
                }}
                onClickIncense={() => {
                  soundEngine.playBambooClack();
                  setTab('wind');
                }}
                onClickWakePaper={() => {
                  setIdleSeconds(0);
                  openPaperBall('wake', false);
                }}
                onClickSoothePaper={() => {
                  setIdleSeconds(0);
                  openPaperBall('soothe', false);
                }}
                onClickTreehole={() => {
                  setIdleSeconds(0);
                  setShowTreehole(true);
                }}
                onClickBook={() => {
                  setIdleSeconds(0);
                  soundEngine.playBambooClack();
                  setShowStartModal(true);
                }}
              />

              {/* Subtle floating weather & today pills inside top corners */}
              <button
                type="button"
                className="window-weather-btn"
                onClick={toggleWeather}
                title="切换窗外天气"
              >
                {data.weather === 'rain' ? (
                  <>
                    <CloudRain size={13} />
                    <span>烟雨</span>
                  </>
                ) : (
                  <>
                    <Sun size={13} />
                    <span>晴风</span>
                  </>
                )}
              </button>

              <div className="window-today-pill">今日 · {formatStudyTime(todaySeconds)}</div>

              {/* Clean single primary floating button */}
              <div className="desk-single-cta-wrap">
                <button
                  type="button"
                  className="btn-start-elegant"
                  onClick={() => {
                    setIdleSeconds(0);
                    soundEngine.playBambooClack();
                    setShowStartModal(true);
                  }}
                >
                  <span className="cta-seal-dot">启</span>
                  <span>这就开始学</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'calendar' && (
          <RealCalendarView
            now={now}
            courses={normalizedCourses}
            dailySeconds={data.dailySeconds}
            courseSeconds={data.courseSeconds}
            onSelectCourseToStudy={(courseId) => {
              setSelectedCourseId(courseId);
              setTab('desk');
            }}
            onOpenCourseManager={() => {
              soundEngine.playBambooClack();
              setShowCourseManager(true);
            }}
          />
        )}

        {tab === 'divination' && (
          <DivinationView
            now={now}
            courses={normalizedCourses}
            courseSeconds={data.courseSeconds}
            onAcceptCourse={(courseId) => {
              setSelectedCourseId(courseId);
              setShowIcebreaker(true);
            }}
          />
        )}

        {tab === 'pitchpot' && <GamesHub key={activeUser.id} userId={activeUser.id} />}

        {tab === 'wind' && (
          <MusicAndDumpView
            ambient={ambient}
            onChangeAmbient={handleAmbient}
            dumpItems={data.dumpItems}
            onRemoveDump={handleRemoveDump}
            onClearDump={handleClearDump}
            onOpenTreehole={() => setShowTreehole(true)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="底部菜单">
        <button
          type="button"
          className={tab === 'desk' ? 'is-active' : ''}
          onClick={() => setTab('desk')}
        >
          <BookOpen size={19} strokeWidth={1.7} />
          <span>书案</span>
        </button>
        <button
          type="button"
          className={tab === 'calendar' ? 'is-active' : ''}
          onClick={() => setTab('calendar')}
        >
          <CalendarDays size={19} strokeWidth={1.7} />
          <span>岁时</span>
        </button>
        <button
          type="button"
          className={tab === 'divination' ? 'is-active' : ''}
          onClick={() => setTab('divination')}
        >
          <Compass size={19} strokeWidth={1.7} />
          <span>求签</span>
        </button>
        <button
          type="button"
          className={tab === 'pitchpot' ? 'is-active' : ''}
          onClick={() => setTab('pitchpot')}
        >
          <Target size={19} strokeWidth={1.7} />
          <span>雅戏</span>
        </button>
        <button
          type="button"
          className={tab === 'wind' ? 'is-active' : ''}
          onClick={() => setTab('wind')}
        >
          <Wind size={19} strokeWidth={1.7} />
          <span>听风</span>
        </button>
      </nav>

      {/* Unfolding Paper-Ball Letter Modal */}
      {activeLetter && (
        <PaperLetterModal
          letter={activeLetter}
          onClose={() => setActiveLetter(null)}
          onAnother={(kind) => openPaperBall(kind, false)}
          onOpenBook={() => {
            setActiveLetter(null);
            setShowStartModal(true);
          }}
        />
      )}

      {/* Refined Start Study Course & Divination Modal */}
      {showStartModal && (
        <StartStudyModal
          now={now}
          courses={normalizedCourses}
          courseSeconds={data.courseSeconds}
          onClose={() => setShowStartModal(false)}
          onPickCourse={(courseId) => {
            setSelectedCourseId(courseId);
            setShowStartModal(false);
            setShowIcebreaker(true);
          }}
          onGoDivination={() => {
            setShowStartModal(false);
            setTab('divination');
          }}
          onManageCourses={() => {
            setShowStartModal(false);
            setShowCourseManager(true);
          }}
        />
      )}

      {/* Custom Exam Subjects & Dates Manager Modal */}
      {showCourseManager && (
        <CourseManagerModal
          now={now}
          courses={normalizedCourses}
          onSave={handleSaveCourses}
          onClose={() => setShowCourseManager(false)}
        />
      )}

      {/* Multi-User Profile & Data Isolation Modal */}
      {showUserModal && (
        <UserModal
          users={registry.users}
          activeUserId={registry.activeUserId}
          onSwitchUser={handleSwitchUser}
          onCreateUser={handleCreateUser}
          onDeleteUser={handleDeleteUser}
          onImportUser={handleImportUser}
          onClose={() => setShowUserModal(false)}
        />
      )}

      {/* Emotion Treehole -> Origami Paper Plane Modal */}
      {showTreehole && (
        <PaperPlaneModal onClose={() => setShowTreehole(false)} onFlyAway={handleFlyPlane} />
      )}

      {/* 3-step Calm Desk-Sitting Drawer */}
      {showIcebreaker && (
        <IcebreakerDrawer
          course={selectedCourse}
          onClose={() => setShowIcebreaker(false)}
          onStartFocus={() => handleStartFocus(selectedCourseId)}
        />
      )}
    </div>
  );
}

export default App;
