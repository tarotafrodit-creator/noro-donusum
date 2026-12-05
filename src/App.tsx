import { useCallback, useEffect, useRef, useState } from 'react';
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
import { Header } from './components/Header';
import { BottomNav, type AppTab } from './components/BottomNav';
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
  const [loadingLive, setLoadingLive] = useState(false);
  const [providerLabel, setProviderLabel] = useState('Çevre Keşfi');
  const [toast, setToast] = useState<string | null>(null);
  const swapCountRef = useRef(1);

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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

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
                seedOffset: prev.metrics.cleanDays,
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

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleCompleteOnboarding = (
    profile: UserProfile,
    habitTarget: HabitTarget,
    rewards: RewardItem[]
  ) => {
    const initialSchedule = buildFullDaySchedule({
      profile,
      habitTarget,
      weather: state.weather,
      nearbyPlaces: state.nearbyPlaces,
      wikiTopics: state.wikiTopics,
      liveShows: state.liveShows,
      seedOffset: state.metrics.cleanDays,
    });

    const actionableCount = initialSchedule.filter((b) => b.points > 0).length;

    setState((prev) => ({
      ...prev,
      onboarded: true,
      profile,
      habitTarget,
      rewards,
      schedule: initialSchedule,
      metrics: {
        ...prev.metrics,
        totalTasksAssigned: Math.max(prev.metrics.totalTasksAssigned, actionableCount),
      },
      lastTaskDate: getTodayKey(),
    }));

    showToast('Boş zamanların hesaplandı ve tam gün planın kuruldu! Çevre mekanları çekiliyor...');
    void refreshLiveSources(profile, habitTarget, true, false);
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
    const seed = swapCountRef.current;

    setState((prev) => {
      const nextSchedule = buildFullDaySchedule({
        profile: prev.profile,
        habitTarget: prev.habitTarget,
        weather: prev.weather,
        nearbyPlaces: prev.nearbyPlaces,
        wikiTopics: prev.wikiTopics,
        liveShows: prev.liveShows,
        seedOffset: seed,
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
      const nextSchedule = buildFullDaySchedule({
        profile: updatedProfile,
        habitTarget: prev.habitTarget,
        weather: prev.weather,
        nearbyPlaces: prev.nearbyPlaces,
        wikiTopics: prev.wikiTopics,
        liveShows: prev.liveShows,
        seedOffset: prev.metrics.cleanDays,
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
    setState((prev) => {
      const nextCleanDay = prev.metrics.cleanDays + 1;
      const nextSchedule = buildFullDaySchedule({
        profile: prev.profile,
        habitTarget: prev.habitTarget,
        weather: prev.weather,
        nearbyPlaces: prev.nearbyPlaces,
        wikiTopics: prev.wikiTopics,
        liveShows: prev.liveShows,
        seedOffset: nextCleanDay + swapCountRef.current,
      });
      const actionableCount = nextSchedule.filter((b) => b.points > 0).length;

      return {
        ...prev,
        schedule: nextSchedule,
        lastTaskDate: getTodayKey(),
        metrics: {
          ...prev.metrics,
          cleanDays: nextCleanDay,
          currentPhase: getPhaseForDay(nextCleanDay),
          totalTasksAssigned: prev.metrics.totalTasksAssigned + actionableCount,
        },
      };
    });
    showToast('Yeni gün başlatıldı! Boş zamanların taze fikirlerle dolduruldu.');
  };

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

  return (
    <div className="app-shell">
      <Header
        theme={state.theme}
        onToggleTheme={toggleTheme}
        onOpenCrisis={() => setCrisisOpen(true)}
        onResetOnboarding={() => setState((prev) => ({ ...prev, onboarded: false }))}
        currentPhase={state.metrics.currentPhase}
        cleanDays={state.metrics.cleanDays}
        showActions={state.onboarded}
        screenTitle={state.onboarded ? tabTitles[activeTab] : 'Nöro-Dönüşüm'}
      />

      {!state.onboarded ? (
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
                <RewardsPanel
                  rewards={state.rewards}
                  totalPointsEarned={state.metrics.totalPointsEarned}
                  dailyCompletionPct={dailyCompletionPct}
                  onRedeemReward={handleRedeemReward}
                  onAddReward={handleAddReward}
                />

                <NeuroDashboard
                  metrics={state.metrics}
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
