import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Gift } from 'lucide-react';
import type {
  AppState,
  CravingLog,
  FixedBlock,
  HabitTarget,
  LocationProfile,
  NearbyPlace,
  RewardItem,
  ScheduleBlock,
  TriggerEmotion,
  UserProfile,
} from './types';
import {
  createInitialAppState,
  DEFAULT_TIME_BUDGET,
  getCurrentStartTimeForProfile,
  getDateSeed,
  getPhaseForDay,
  getTodayKey,
} from './engine/personalization';
import {
  buildFullDaySchedule,
  getAlternativeForBlock,
  minutesToTime,
  timeToMinutes,
  toWakeRelativeMinutes,
} from './engine/scheduleBuilder';
import {
  fetchLiveTVShows,
  fetchNearbyPlaces,
  fetchWeather,
  fetchWikipediaTopics,
} from './services/liveDiscovery';
import {
  isSupabaseConfigured,
  loadUserCloudState,
  saveUserCloudState,
  signInWithEmail,
  signInWithGoogle,
  signOutFromCloud,
  signUpWithEmail,
  supabase,
} from './services/supabaseClient';
import { loadPushSettings } from './services/pushService';
import { Header } from './components/Header';
import { BottomNav, type AppTab } from './components/BottomNav';
import { AuthGate } from './components/AuthGate';
import { OnboardingWizard } from './components/OnboardingWizard';
import { DailyScheduleView } from './components/DailyScheduleView';
import { PlacesExplorer } from './components/PlacesExplorer';
import {
  DiscoveryExplorer,
  type ExplorerAddPayload,
} from './components/DiscoveryExplorer';
import { RewardsPanel } from './components/RewardsPanel';
import { NeuroDashboard } from './components/NeuroDashboard';
import { CrisisModal } from './components/CrisisModal';
import { AccountSyncCard } from './components/AccountSyncCard';
import { NotificationSettingsCard } from './components/NotificationSettingsCard';
import { SettingsModal } from './components/SettingsModal';

const STORAGE_KEY = 'noro_donusum_state_v2';
const WARM_UI_FLAG = 'noro_theme_v3_warm';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = createInitialAppState();
    if (!parsed || parsed.storageVersion !== 2) return base;

    let theme = parsed.theme ?? base.theme;
    if (!localStorage.getItem(WARM_UI_FLAG)) {
      theme = 'light';
      localStorage.setItem(WARM_UI_FLAG, '1');
    }

    return {
      ...base,
      ...parsed,
      theme,
      profile: {
        ...base.profile,
        ...(parsed.profile ?? {}),
        location: {
          ...base.profile.location,
          ...(parsed.profile?.location ?? {}),
          searchRadiusKm: parsed.profile?.location?.searchRadiusKm ?? 15,
        },
        timeBudget: {
          ...DEFAULT_TIME_BUDGET,
          ...(parsed.profile?.timeBudget ?? {}),
        },
      },
    };
  } catch {
    return createInitialAppState();
  }
}

export function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [activeTab, setActiveTab] = useState<AppTab>('plan');
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadingLive, setLoadingLive] = useState(false);
  const [providerLabel, setProviderLabel] = useState('Çevre Keşfi');
  const [toast, setToast] = useState<string | null>(null);
  const swapCountRef = useRef(1);

  // Bulut & Zorunlu Kimlik Doğrulama State'leri
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(Boolean(supabase));
  const [cloudLoading, setCloudLoading] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [taskRemindersEnabled, setTaskRemindersEnabled] = useState(false);
  const cloudReadyRef = useRef(false);
  const syncedUserIdRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'dark' ? '#151412' : '#F6F3EC');
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage doluysa sessizce devam et
    }
  }, [state]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  }, []);

  const refreshLiveSources = useCallback(
    async (
      targetProfile?: UserProfile,
      targetHabit?: HabitTarget,
      rebuildSchedule = true,
      forceRefresh = false
    ) => {
      const activeProfile = targetProfile ?? state.profile;
      const activeHabit = targetHabit ?? state.habitTarget;
      const { lat, lon, searchRadiusKm } = activeProfile.location;

      setLoadingLive(true);
      try {
        const [weather, placeRes, wikiTopics, liveShows] = await Promise.all([
          fetchWeather(lat, lon),
          fetchNearbyPlaces(lat, lon, searchRadiusKm || 15, forceRefresh),
          fetchWikipediaTopics(6),
          fetchLiveTVShows(),
        ]);

        setProviderLabel(placeRes.providerLabel);

        setState((prev) => {
          const nextPlaces =
            placeRes.places.length > 0 ? placeRes.places : prev.nearbyPlaces;
          const nextWiki = wikiTopics.length > 0 ? wikiTopics : prev.wikiTopics;
          const nextShows = liveShows.length > 0 ? liveShows : prev.liveShows;
          const nextWeather = weather ?? prev.weather;

          const nextSchedule = rebuildSchedule
            ? buildFullDaySchedule({
                profile: activeProfile,
                habitTarget: activeHabit,
                weather: nextWeather,
                nearbyPlaces: nextPlaces,
                wikiTopics: nextWiki,
                liveShows: nextShows,
                seedOffset: getDateSeed(prev.lastTaskDate || getTodayKey(), prev.metrics.cleanDays),
                startFromTime:
                  prev.lastTaskDate === getTodayKey() ? (prev.scheduleStartTime ?? null) : null,
              })
            : prev.schedule;

          return {
            ...prev,
            weather: nextWeather,
            nearbyPlaces: nextPlaces,
            wikiTopics: nextWiki,
            liveShows: nextShows,
            schedule: nextSchedule,
          };
        });
      } finally {
        setLoadingLive(false);
      }
    },
    [state.profile, state.habitTarget]
  );

  useEffect(() => {
    if (state.onboarded && state.nearbyPlaces.length === 0 && !state.weather) {
      void refreshLiveSources(state.profile, state.habitTarget, true, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Supabase Oturum Dinleyicisi ve Bulut Senkronizasyonu
  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }
    let active = true;

    const handleSignedIn = async (user: User) => {
      if (!active) return;
      setAuthUser(user);
      setAuthChecking(false);
      if (syncedUserIdRef.current === user.id) return;
      syncedUserIdRef.current = user.id;
      cloudReadyRef.current = false;
      setCloudLoading(true);
      setSyncStatus('saving');

      const cloud = await loadUserCloudState(user.id);
      if (!active) return;

      if (cloud.error) {
        setSyncStatus('error');
        setCloudLoading(false);
        cloudReadyRef.current = true;
        return;
      }

      if (cloud.state && cloud.state.onboarded) {
        const mergedProfile: UserProfile = {
          ...stateRef.current.profile,
          ...(cloud.state.profile ?? {}),
          location: {
            ...stateRef.current.profile.location,
            ...(cloud.state.profile?.location ?? {}),
            searchRadiusKm: cloud.state.profile?.location?.searchRadiusKm ?? 15,
          },
          timeBudget: {
            ...DEFAULT_TIME_BUDGET,
            ...(cloud.state.profile?.timeBudget ?? {}),
          },
        };
        const mergedHabit: HabitTarget = {
          ...stateRef.current.habitTarget,
          ...(cloud.state.habitTarget ?? {}),
        };

        setState((prev) => ({
          ...prev,
          theme: cloud.state?.theme ?? prev.theme,
          onboarded: cloud.state?.onboarded ?? prev.onboarded,
          profile: mergedProfile,
          habitTarget: mergedHabit,
          schedule: cloud.state?.schedule ?? prev.schedule,
          rewards: cloud.state?.rewards ?? prev.rewards,
          metrics: cloud.state?.metrics ?? prev.metrics,
          cravingLogs: cloud.state?.cravingLogs ?? prev.cravingLogs,
          lastTaskDate: cloud.state?.lastTaskDate ?? prev.lastTaskDate,
        }));
        setLastSyncedAt(cloud.updatedAt);
        setSyncStatus('saved');

        if (stateRef.current.nearbyPlaces.length === 0 || !stateRef.current.weather) {
          void refreshLiveSources(mergedProfile, mergedHabit, false, false);
        }
      } else if (stateRef.current.onboarded) {
        const saved = await saveUserCloudState(user, stateRef.current);
        if (!active) return;
        if (saved.error) {
          setSyncStatus('error');
        } else {
          setLastSyncedAt(saved.updatedAt ?? new Date().toISOString());
          setSyncStatus('saved');
          showToast('Hesabın bağlandı ve mevcut planın buluta aktarıldı!');
        }
      } else {
        setSyncStatus('idle');
      }

      setCloudLoading(false);
      cloudReadyRef.current = true;
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session?.user) {
        void handleSignedIn(data.session.user);
      } else {
        setAuthChecking(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void handleSignedIn(session.user);
      } else {
        setAuthUser(null);
        setAuthChecking(false);
        setCloudLoading(false);
        syncedUserIdRef.current = null;
        cloudReadyRef.current = false;
        setSyncStatus('idle');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Değişiklikleri 1200ms debounce ile otomatik PostgreSQL'e kaydet
  useEffect(() => {
    if (!authUser || !cloudReadyRef.current) return;
    const timer = setTimeout(async () => {
      setSyncStatus('saving');
      const res = await saveUserCloudState(authUser, state);
      if (res.error) {
        setSyncStatus('error');
      } else {
        setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
        setSyncStatus('saved');
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [authUser, state]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setAuthBusy(false);
      showToast(`Google girişi başlatılamadı: ${res.error}`);
    }
  };

  const handleEmailSignUp = async (email: string, password: string, fullName?: string) => {
    return signUpWithEmail(email, password, fullName);
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    return signInWithEmail(email, password);
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    await signOutFromCloud();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setAuthBusy(false);
    setAuthUser(null);
    setCloudLoading(false);
    syncedUserIdRef.current = null;
    cloudReadyRef.current = false;
    setSyncStatus('idle');
    setLastSyncedAt(null);
    setState(createInitialAppState());
    showToast('Oturum kapatıldı.');
  };

  const handleManualSync = async () => {
    if (!authUser) return;
    setSyncStatus('saving');
    const res = await saveUserCloudState(authUser, state);
    if (res.error) {
      setSyncStatus('error');
      showToast(`Eşitleme hatası: ${res.error}`);
    } else {
      setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
      setSyncStatus('saved');
      showToast('Tüm verilerin bulutla eşitlendi!');
    }
  };

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleCompleteOnboarding = (
    profile: UserProfile,
    habitTarget: HabitTarget,
    rewards: RewardItem[],
    startJourneyNow = false
  ) => {
    const todayKey = getTodayKey();
    const startFromTime = getCurrentStartTimeForProfile(
      profile.wakeTime,
      profile.sleepTime
    );
    const seed = getDateSeed(todayKey, state.metrics.cleanDays);

    const initialSchedule = buildFullDaySchedule({
      profile,
      habitTarget,
      weather: state.weather,
      nearbyPlaces: state.nearbyPlaces,
      wikiTopics: state.wikiTopics,
      liveShows: state.liveShows,
      seedOffset: seed,
      startFromTime,
    });

    const actionableCount = initialSchedule.filter((b) => b.points > 0).length;
    const journeyStartedAt = startJourneyNow
      ? state.metrics.journeyStartedAt ?? new Date().toISOString()
      : state.metrics.journeyStartedAt;

    const nextState: AppState = {
      ...state,
      onboarded: true,
      profile,
      habitTarget,
      rewards,
      schedule: initialSchedule,
      scheduleStartTime: startFromTime,
      metrics: {
        ...state.metrics,
        startDate:
          !state.metrics.journeyStartedAt && startJourneyNow
            ? todayKey
            : state.metrics.startDate,
        journeyStartedAt,
        totalTasksAssigned: Math.max(state.metrics.totalTasksAssigned, actionableCount),
      },
      lastTaskDate: todayKey,
    };

    setState(nextState);
    if (authUser) {
      setSyncStatus('saving');
      void saveUserCloudState(authUser, nextState).then((res) => {
        if (res.error) {
          setSyncStatus('error');
        } else {
          setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
          setSyncStatus('saved');
        }
      });
    }

    showToast(
      startJourneyNow
        ? startFromTime
          ? `Nöro-Dönüşümün başladı! Planın ${startFromTime} itibarıyla kuruldu.`
          : 'Nöro-Dönüşüm sayacın başlatıldı! Planın senin için kuruldu.'
        : 'Tam gün planın güncellendi! Çevre mekanları çekiliyor...'
    );
    void refreshLiveSources(profile, habitTarget, true, false);
  };

  const handleSaveSettings = (nextProfile: UserProfile, nextHabit: HabitTarget) => {
    const todayKey = getTodayKey();
    const startFromTime =
      state.lastTaskDate === todayKey ? state.scheduleStartTime ?? undefined : undefined;
    const seed = getDateSeed(todayKey, state.metrics.cleanDays);

    const updatedSchedule = buildFullDaySchedule({
      profile: nextProfile,
      habitTarget: nextHabit,
      weather: state.weather,
      nearbyPlaces: state.nearbyPlaces,
      wikiTopics: state.wikiTopics,
      liveShows: state.liveShows,
      seedOffset: seed,
      startFromTime,
    });

    const locationChanged =
      nextProfile.location.cityLabel !== state.profile.location.cityLabel ||
      nextProfile.location.lat !== state.profile.location.lat ||
      nextProfile.location.lon !== state.profile.location.lon ||
      nextProfile.location.searchRadiusKm !== state.profile.location.searchRadiusKm;

    const nextState: AppState = {
      ...state,
      profile: nextProfile,
      habitTarget: nextHabit,
      schedule: updatedSchedule,
      lastTaskDate: todayKey,
    };

    setState(nextState);
    setSettingsOpen(false);

    if (authUser) {
      setSyncStatus('saving');
      void saveUserCloudState(authUser, nextState).then((res) => {
        if (res.error) {
          setSyncStatus('error');
        } else {
          setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
          setSyncStatus('saved');
        }
      });
    }

    showToast('Ayarların kaydedildi ve günlük planın sayacın korunarak güncellendi!');
    if (locationChanged) {
      void refreshLiveSources(nextProfile, nextHabit, true, false);
    }
  };

  const handleResetCounter = () => {
    const todayKey = getTodayKey();
    const nowIso = new Date().toISOString();
    const nextState: AppState = {
      ...state,
      metrics: {
        ...state.metrics,
        startDate: todayKey,
        journeyStartedAt: nowIso,
        cleanDays: 1,
        currentPhase: 1,
      },
    };
    setState(nextState);
    setSettingsOpen(false);
    if (authUser) {
      setSyncStatus('saving');
      void saveUserCloudState(authUser, nextState).then((res) => {
        if (res.error) {
          setSyncStatus('error');
        } else {
          setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
          setSyncStatus('saved');
        }
      });
    }
    showToast('Nöro-Dönüşüm sayacın 1. günden ve şu andan itibaren yeniden başlatıldı.');
  };

  const handleStartJourney = () => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const nextState: AppState = {
        ...prev,
        metrics: {
          ...prev.metrics,
          startDate: getTodayKey(),
          journeyStartedAt: nowIso,
          cleanDays: 1,
          currentPhase: 1,
        },
      };
      if (authUser) {
        setSyncStatus('saving');
        void saveUserCloudState(authUser, nextState).then((res) => {
          if (res.error) {
            setSyncStatus('error');
          } else {
            setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
            setSyncStatus('saved');
          }
        });
      }
      return nextState;
    });
    showToast('Nöro-Dönüşümün bugün başladı! 1. Gün sayacın aktif.');
  };

  const handleToggleBlock = (blockId: string) => {
    setState((prev) => {
      const target = prev.schedule.find((b) => b.id === blockId);
      if (!target || target.points === 0) return prev;
      const nowCompleted = !target.completed;
      const deltaPoints = nowCompleted ? target.points : -target.points;
      const deltaTasks = nowCompleted ? 1 : -1;

      return {
        ...prev,
        schedule: prev.schedule.map((b) =>
          b.id === blockId ? { ...b, completed: nowCompleted } : b
        ),
        metrics: {
          ...prev.metrics,
          totalPointsEarned: Math.max(0, prev.metrics.totalPointsEarned + deltaPoints),
          totalCompletedTasks: Math.max(0, prev.metrics.totalCompletedTasks + deltaTasks),
        },
      };
    });
  };

  const handleSwapBlock = (blockId: string) => {
    swapCountRef.current += 1;
    const attempt = swapCountRef.current;

    setState((prev) => {
      const updated = prev.schedule.map((b) => {
        if (b.id !== blockId) return b;
        return getAlternativeForBlock(
          b,
          {
            profile: prev.profile,
            habitTarget: prev.habitTarget,
            weather: prev.weather,
            nearbyPlaces: prev.nearbyPlaces,
            wikiTopics: prev.wikiTopics,
            liveShows: prev.liveShows,
          },
          attempt
        );
      });
      return { ...prev, schedule: updated };
    });
    showToast('Bu saat dilimi için yeni bir öneri getirildi.');
  };

  const handleRegenerateAll = () => {
    swapCountRef.current += 3;
    const todayKey = getTodayKey();
    const seed = getDateSeed(todayKey, swapCountRef.current);

    setState((prev) => {
      const recentTitles = prev.schedule.map((b) => b.title);
      const nextSchedule = buildFullDaySchedule({
        profile: prev.profile,
        habitTarget: prev.habitTarget,
        weather: prev.weather,
        nearbyPlaces: prev.nearbyPlaces,
        wikiTopics: prev.wikiTopics,
        liveShows: prev.liveShows,
        seedOffset: seed,
        startFromTime: prev.lastTaskDate === todayKey ? (prev.scheduleStartTime ?? null) : null,
        recentTitles,
      });
      return { ...prev, schedule: nextSchedule };
    });
    showToast('Boş saatlerin yeni fikirlerle baştan planlandı!');
  };

  const handleChangeRadiusKm = (km: number) => {
    const updatedProfile: UserProfile = {
      ...state.profile,
      location: {
        ...state.profile.location,
        searchRadiusKm: km,
      },
    };
    setState((prev) => ({
      ...prev,
      profile: updatedProfile,
    }));
    showToast(
      `Keşif mesafesi ${km < 1 ? `${km * 1000} m` : `${km} km`} olarak güncellendi; çevre taranıyor...`
    );
    void refreshLiveSources(updatedProfile, state.habitTarget, true, false);
  };

  const handleSetAsHomeLocation = (loc: LocationProfile) => {
    const updatedProfile: UserProfile = {
      ...state.profile,
      location: loc,
    };
    setState((prev) => ({
      ...prev,
      profile: updatedProfile,
    }));
    showToast(`Ev konumun "${loc.cityLabel}" olarak güncellendi!`);
    void refreshLiveSources(updatedProfile, state.habitTarget, true, false);
  };

  const handlePlacesUpdated = (
    places: NearbyPlace[],
    loc: LocationProfile,
    nextProviderLabel: string
  ) => {
    setProviderLabel(nextProviderLabel);
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, location: loc },
      nearbyPlaces: places,
    }));
  };

  const handleUpdateFixedBlocks = (blocks: FixedBlock[]) => {
    setState((prev) => {
      const updatedProfile: UserProfile = { ...prev.profile, fixedBlocks: blocks };
      const todayKey = getTodayKey();
      const nextSchedule = buildFullDaySchedule({
        profile: updatedProfile,
        habitTarget: prev.habitTarget,
        weather: prev.weather,
        nearbyPlaces: prev.nearbyPlaces,
        wikiTopics: prev.wikiTopics,
        liveShows: prev.liveShows,
        seedOffset: getDateSeed(todayKey, prev.metrics.cleanDays),
        startFromTime:
          prev.lastTaskDate === todayKey ? (prev.scheduleStartTime ?? null) : null,
      });
      return {
        ...prev,
        profile: updatedProfile,
        schedule: nextSchedule,
      };
    });
    showToast('Sabit saatlerin güncellendi ve boş zamanlar yeniden dağıtıldı.');
  };

  const handleAddCustomBlock = (
    title: string,
    startTime: string,
    endTime: string,
    points: 1 | 2 | 3
  ) => {
    const startMin = timeToMinutes(startTime);
    let endMin = timeToMinutes(endTime);
    if (endMin <= startMin) endMin += 30;

    const newBlock: ScheduleBlock = {
      id: `custom-${Date.now()}`,
      startTime,
      endTime: minutesToTime(endMin),
      durationMinutes: endMin - startMin,
      kind: 'planned',
      domain: 'creative',
      title,
      description: 'Senin tarafından eklenen özel aktivite bloğu.',
      points,
      completed: false,
      sourceTag: 'Özel Blok',
    };

    setState((prev) => ({
      ...prev,
      schedule: [...prev.schedule, newBlock].sort(
        (a, b) =>
          toWakeRelativeMinutes(a.startTime, prev.profile.wakeTime) -
          toWakeRelativeMinutes(b.startTime, prev.profile.wakeTime)
      ),
      metrics: {
        ...prev.metrics,
        totalTasksAssigned: prev.metrics.totalTasksAssigned + 1,
      },
    }));
    showToast('Özel blok zaman çizelgene eklendi.');
  };

  const handleReorderSchedule = (nextSchedule: ScheduleBlock[]) => {
    const nextState: AppState = {
      ...state,
      schedule: nextSchedule,
    };
    setState(nextState);
    if (authUser) {
      setSyncStatus('saving');
      void saveUserCloudState(authUser, nextState).then((res) => {
        if (res.error) {
          setSyncStatus('error');
        } else {
          setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
          setSyncStatus('saved');
        }
      });
    }
    showToast('Aktivite sırası ve saatleri güncellendi!');
  };

  const handleAddFromExplorer = (item: ExplorerAddPayload) => {
    setState((prev) => {
      const targetIdx = prev.schedule.findIndex(
        (b) => b.kind === 'planned' && !b.completed
      );

      if (targetIdx !== -1) {
        const target = prev.schedule[targetIdx];
        const nextSchedule = prev.schedule.map((b, idx) =>
          idx === targetIdx
            ? {
                ...b,
                domain: item.domain,
                title: item.title,
                description: item.description,
                meta: item.meta,
                externalUrl: item.externalUrl,
                points: item.points,
                sourceTag: item.sourceTag,
              }
            : b
        );
        showToast(`"${item.title}" → ${target.startTime}–${target.endTime} bloğuna yerleştirildi!`);
        return { ...prev, schedule: nextSchedule };
      }

      const lastBlock = prev.schedule[prev.schedule.length - 1];
      const startMin = lastBlock ? timeToMinutes(lastBlock.endTime) : 1200;
      const newBlock: ScheduleBlock = {
        id: `exp-${Date.now()}`,
        startTime: minutesToTime(startMin),
        endTime: minutesToTime(startMin + item.durationMinutes),
        durationMinutes: item.durationMinutes,
        kind: 'planned',
        domain: item.domain,
        title: item.title,
        description: item.description,
        meta: item.meta,
        externalUrl: item.externalUrl,
        points: item.points,
        completed: false,
        sourceTag: item.sourceTag,
      };
      showToast(`"${item.title}" bugünkü planına eklendi!`);
      return { ...prev, schedule: [...prev.schedule, newBlock] };
    });
    setActiveTab('plan');
  };

  const handleStartNewDay = () => {
    swapCountRef.current += 5;
    const todayKey = getTodayKey();
    setState((prev) => {
      const nextCleanDay = prev.metrics.cleanDays + 1;
      const recentTitles = prev.schedule.map((b) => b.title);
      const nextSchedule = buildFullDaySchedule({
        profile: prev.profile,
        habitTarget: prev.habitTarget,
        weather: prev.weather,
        nearbyPlaces: prev.nearbyPlaces,
        wikiTopics: prev.wikiTopics,
        liveShows: prev.liveShows,
        seedOffset: getDateSeed(todayKey, nextCleanDay + swapCountRef.current),
        startFromTime: null,
        recentTitles,
      });
      const actionableCount = nextSchedule.filter((b) => b.points > 0).length;

      return {
        ...prev,
        schedule: nextSchedule,
        scheduleStartTime: null,
        lastTaskDate: todayKey,
        metrics: {
          ...prev.metrics,
          cleanDays: nextCleanDay,
          currentPhase: getPhaseForDay(nextCleanDay),
          totalTasksAssigned: prev.metrics.totalTasksAssigned + actionableCount,
        },
      };
    });
    showToast('Yeni gün başlatıldı! Tüm gün için yepyeni tavsiyeler hazırlandı.');
  };

  // Takvim günü değiştiğinde otomatik olarak tam gün yeni ve farklı tavsiyelerle planı yenile
  useEffect(() => {
    if (!state.onboarded || cloudLoading) return;

    const checkNewDayRollover = () => {
      const todayKey = getTodayKey();
      const cur = stateRef.current;
      if (!cur.onboarded || !cur.lastTaskDate || cur.lastTaskDate === todayKey) {
        return;
      }

      const elapsedFromJourney = cur.metrics.journeyStartedAt
        ? Math.max(
            1,
            Math.floor(
              (Date.now() - new Date(cur.metrics.journeyStartedAt).getTime()) / 86400000
            ) + 1
          )
        : cur.metrics.cleanDays + 1;
      const nextCleanDay = Math.max(cur.metrics.cleanDays + 1, elapsedFromJourney);
      const recentTitles = cur.schedule.map((b) => b.title);
      const nextSchedule = buildFullDaySchedule({
        profile: cur.profile,
        habitTarget: cur.habitTarget,
        weather: cur.weather,
        nearbyPlaces: cur.nearbyPlaces,
        wikiTopics: cur.wikiTopics,
        liveShows: cur.liveShows,
        seedOffset: getDateSeed(todayKey, nextCleanDay),
        startFromTime: null,
        recentTitles,
      });
      const actionableCount = nextSchedule.filter((b) => b.points > 0).length;

      setState((prev) => ({
        ...prev,
        schedule: nextSchedule,
        scheduleStartTime: null,
        lastTaskDate: todayKey,
        metrics: {
          ...prev.metrics,
          cleanDays: nextCleanDay,
          currentPhase: getPhaseForDay(nextCleanDay),
          totalTasksAssigned: prev.metrics.totalTasksAssigned + actionableCount,
        },
      }));
      showToast('Yeni gün başladı! Bugün için yepyeni bir tam gün planı hazırlandı.');
      void refreshLiveSources(cur.profile, cur.habitTarget, false, true);
    };

    checkNewDayRollover();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkNewDayRollover();
      }
    };
    window.addEventListener('focus', checkNewDayRollover);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', checkNewDayRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [state.onboarded, state.lastTaskDate, cloudLoading, refreshLiveSources, showToast]);

  // Kullanıcı giriş yaptığında bildirim tercihini yükle
  useEffect(() => {
    if (!authUser) {
      setTaskRemindersEnabled(false);
      return;
    }
    void loadPushSettings(authUser.id).then((s) => {
      setTaskRemindersEnabled(s.taskRemindersEnabled);
    });
  }, [authUser]);

  // Uygulama açıkken saati gelen görevler için anında yerel bildirim gönder
  useEffect(() => {
    if (!authUser || !state.onboarded || !taskRemindersEnabled) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const checkDueTasks = async () => {
      if (Notification.permission !== 'granted') return;
      const todayKey = getTodayKey();
      const storageKey = `noro_notified_tasks_${todayKey}`;
      let notified: string[] = [];
      try {
        notified = JSON.parse(localStorage.getItem(storageKey) || '[]') as string[];
      } catch {
        notified = [];
      }

      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();

      const due = stateRef.current.schedule.filter((b) => {
        if (b.completed || b.kind === 'fixed') return false;
        if (notified.includes(b.id)) return false;
        const startMin = timeToMinutes(b.startTime);
        return nowMin >= startMin && nowMin <= startMin + 2;
      });

      if (due.length === 0) return;
      const registration = await navigator.serviceWorker?.ready.catch(() => undefined);
      if (!registration) return;

      for (const task of due) {
        try {
          await registration.showNotification(`⏰ ${task.startTime} • Sıradaki Görevin`, {
            body: task.title,
            icon: '/app-icon.png',
            badge: '/app-icon.png',
            data: { url: '/' },
          });
          notified.push(task.id);
        } catch {
          // ignore
        }
      }

      try {
        localStorage.setItem(storageKey, JSON.stringify(notified));
      } catch {
        // ignore
      }
    };

    void checkDueTasks();
    const id = window.setInterval(() => {
      void checkDueTasks();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [authUser, state.onboarded, taskRemindersEnabled]);

  const handleRedeemReward = (rewardId: string) => {
    setState((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) =>
        r.id === rewardId ? { ...r, unlocked: true, redeemed: true } : r
      ),
    }));
    showToast('Ödülünü keyifle kullan! Sağlıklı pekiştirme tamamlandı.');
  };

  const handleAddReward = (title: string, type: 'Ara Ödül' | 'Ana Ödül') => {
    setState((prev) => ({
      ...prev,
      rewards: [
        ...prev.rewards,
        {
          id: `rew-${Date.now()}`,
          title,
          type,
          requiredPoints: type === 'Ara Ödül' ? 6 : 30,
          requiredCompletionRate: 55,
          unlocked: false,
          redeemed: false,
        },
      ],
    }));
  };

  const handleLogCraving = (
    triggerEmotion: TriggerEmotion,
    outcome: 'survived' | 'lapse',
    actionTaken: string
  ) => {
    const log: CravingLog = {
      id: `crv-${Date.now()}`,
      timestamp: new Date().toISOString(),
      triggerEmotion,
      outcome,
      actionTaken,
    };

    setState((prev) => ({
      ...prev,
      cravingLogs: [log, ...prev.cravingLogs],
      metrics: {
        ...prev.metrics,
        crisesSurvived:
          outcome === 'survived'
            ? prev.metrics.crisesSurvived + 1
            : prev.metrics.crisesSurvived,
        lapsesCount:
          outcome === 'lapse' ? prev.metrics.lapsesCount + 1 : prev.metrics.lapsesCount,
        totalPointsEarned:
          outcome === 'survived'
            ? prev.metrics.totalPointsEarned + 2
            : prev.metrics.totalPointsEarned,
      },
    }));

    setCrisisOpen(false);
    if (outcome === 'survived') {
      showToast('Harika! Dürtü dalgasını atlattın (+2 Direnç Puanı).');
    } else {
      showToast('Sapma kaydedildi. İlerlemen sıfırlanmadı, kaldığın yerden devam!');
    }
  };

  const handleRecordLapse = (trigger: TriggerEmotion) => {
    handleLogCraving(trigger, 'lapse', 'Doğrudan sapma analizi');
  };

  const actionable = state.schedule.filter((b) => b.points > 0);
  const totalPoints = actionable.reduce((s, b) => s + b.points, 0);
  const earnedToday = actionable
    .filter((b) => b.completed)
    .reduce((s, b) => s + b.points, 0);
  const dailyCompletionPct =
    totalPoints > 0 ? Math.round((earnedToday / totalPoints) * 100) : 0;

  const unlockedRewardsCount = state.rewards.filter(
    (rew) =>
      !rew.redeemed &&
      (rew.unlocked ||
        (state.metrics.totalPointsEarned >= rew.requiredPoints &&
          dailyCompletionPct >= rew.requiredCompletionRate) ||
        state.metrics.totalPointsEarned >= rew.requiredPoints + 4)
  ).length;

  const tabTitles: Record<AppTab, string> = {
    plan: 'Planım',
    places: 'Mekan Keşfi',
    discover: 'Aktivite Keşfi',
    neuro: 'Gelişim & Ödüller',
  };

  const elapsedDaysFromStart = state.metrics.journeyStartedAt
    ? Math.max(
        1,
        Math.floor(
          (Date.now() - new Date(state.metrics.journeyStartedAt).getTime()) / 86400000
        ) + 1
      )
    : state.metrics.cleanDays;
  const effectiveCleanDays = Math.max(state.metrics.cleanDays, elapsedDaysFromStart);
  const effectivePhase = getPhaseForDay(effectiveCleanDays);

  const showShellHeader = Boolean(authUser && !cloudLoading);

  return (
    <div className="app-shell">
      {showShellHeader && (
        <Header
          theme={state.theme}
          onToggleTheme={toggleTheme}
          onOpenCrisis={() => setCrisisOpen(true)}
          onResetOnboarding={() => setSettingsOpen(true)}
          currentPhase={effectivePhase}
          cleanDays={effectiveCleanDays}
          showActions={state.onboarded}
          screenTitle={state.onboarded ? tabTitles[activeTab] : 'Nöro-Dönüşüm'}
        />
      )}

      {authChecking || (authUser && cloudLoading) ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            padding: 24,
          }}
        >
          <img
            src="/app-icon.png"
            alt="Nöro-Dönüşüm"
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              boxShadow: 'var(--shadow-sm)',
              border: '1px solid var(--border)',
            }}
          />
          <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Hesabın ve planın yükleniyor...
          </p>
        </div>
      ) : !authUser ? (
        <AuthGate
          isConfigured={isSupabaseConfigured}
          authBusy={authBusy}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onEmailSignUp={handleEmailSignUp}
          onEmailSignIn={handleEmailSignIn}
        />
      ) : !state.onboarded ? (
        <OnboardingWizard
          initialProfile={state.profile}
          initialHabit={state.habitTarget}
          initialRewards={state.rewards}
          onComplete={handleCompleteOnboarding}
        />
      ) : (
        <>
          <main className="main-content">
            {activeTab === 'plan' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {unlockedRewardsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('neuro')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '12px 16px',
                      borderRadius: 18,
                      backgroundColor: 'var(--emerald-soft)',
                      border: '1px solid var(--emerald)',
                      color: 'var(--emerald)',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <Gift size={16} />
                      {unlockedRewardsCount} ödülünün kilidi açıldı!
                    </span>
                    <span>Gelişim & Ödüller →</span>
                  </button>
                )}

                <DailyScheduleView
                  profile={state.profile}
                  schedule={state.schedule}
                  weather={state.weather}
                  nearbyPlaces={state.nearbyPlaces}
                  loadingLive={loadingLive}
                  journeyStartedAt={state.metrics.journeyStartedAt}
                  cleanDays={effectiveCleanDays}
                  currentPhase={effectivePhase}
                  onStartJourney={handleStartJourney}
                  onToggleBlock={handleToggleBlock}
                  onSwapBlock={handleSwapBlock}
                  onRegenerateAll={handleRegenerateAll}
                  onRefreshLive={() =>
                    void refreshLiveSources(state.profile, state.habitTarget, true, true)
                  }
                  onChangeRadiusKm={handleChangeRadiusKm}
                  onUpdateFixedBlocks={handleUpdateFixedBlocks}
                  onAddCustomBlock={handleAddCustomBlock}
                  onStartNewDay={handleStartNewDay}
                  onReorderSchedule={handleReorderSchedule}
                />
              </div>
            ) : activeTab === 'places' ? (
              <PlacesExplorer
                homeLocation={state.profile.location}
                initialPlaces={state.nearbyPlaces}
                providerLabel={providerLabel}
                onAddToPlan={handleAddFromExplorer}
                onSetAsHomeLocation={handleSetAsHomeLocation}
                onPlacesUpdated={handlePlacesUpdated}
              />
            ) : activeTab === 'discover' ? (
              <DiscoveryExplorer
                wikiTopics={state.wikiTopics}
                liveShows={state.liveShows}
                loadingLive={loadingLive}
                onRefreshLive={() =>
                  void refreshLiveSources(state.profile, state.habitTarget, false, true)
                }
                onAddToPlan={handleAddFromExplorer}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <AccountSyncCard
                  user={authUser}
                  syncStatus={syncStatus}
                  lastSyncedAt={lastSyncedAt}
                  authBusy={authBusy}
                  onSignOut={() => void handleSignOut()}
                  onManualSync={() => void handleManualSync()}
                />

                {authUser && (
                  <NotificationSettingsCard
                    userId={authUser.id}
                    journeyStartedAt={state.metrics.journeyStartedAt}
                    sampleTask={
                      state.schedule.find((b) => b.kind !== 'fixed' && !b.completed) ??
                      state.schedule[0] ??
                      null
                    }
                    onSettingsChanged={setTaskRemindersEnabled}
                  />
                )}

                <RewardsPanel
                  rewards={state.rewards}
                  totalPointsEarned={state.metrics.totalPointsEarned}
                  dailyCompletionPct={dailyCompletionPct}
                  onRedeemReward={handleRedeemReward}
                  onAddReward={handleAddReward}
                />

                <NeuroDashboard
                  metrics={{
                    ...state.metrics,
                    cleanDays: effectiveCleanDays,
                    currentPhase: effectivePhase,
                  }}
                  cravingLogs={state.cravingLogs}
                  todayCompletionPct={dailyCompletionPct}
                  onRecordLapse={handleRecordLapse}
                />

                <div className="card" style={{ padding: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Gift size={17} color="var(--accent-primary)" />
                    <h4 style={{ fontSize: '0.95rem' }}>Alışkanlık & Tetikleyici Profili</h4>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Hedef: <strong>{state.habitTarget.habitName}</strong>
                  </p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Duygular:{' '}
                    <strong>{state.habitTarget.triggerEmotions.join(', ') || 'Belirtilmedi'}</strong>
                  </p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Ortamlar:{' '}
                    <strong>
                      {state.habitTarget.triggerEnvironments.join(', ') || 'Belirtilmedi'}
                    </strong>
                  </p>
                </div>
              </div>
            )}
          </main>

          <BottomNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenCrisis={() => setCrisisOpen(true)}
            unlockedRewardsCount={unlockedRewardsCount}
          />
        </>
      )}

      {crisisOpen && (
        <CrisisModal
          profile={state.profile}
          habitTarget={state.habitTarget}
          onClose={() => setCrisisOpen(false)}
          onLogCraving={handleLogCraving}
        />
      )}

      {settingsOpen && state.onboarded && (
        <SettingsModal
          profile={state.profile}
          habitTarget={state.habitTarget}
          onClose={() => setSettingsOpen(false)}
          onSave={handleSaveSettings}
          onResetCounter={handleResetCounter}
        />
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: state.onboarded ? 94 : 22,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 60,
            backgroundColor: 'var(--dark-surface)',
            color: 'var(--dark-surface-ink)',
            padding: '11px 18px',
            borderRadius: 999,
            boxShadow: 'var(--shadow-md)',
            fontSize: '0.84rem',
            fontWeight: 600,
            maxWidth: 'calc(100% - 32px)',
            textAlign: 'center',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
