import { useEffect, useState } from 'react';
import { Brain, Calendar, Gift } from 'lucide-react';
import type {
  AppState,
  CravingLog,
  HabitTarget,
  RewardItem,
  TaskCategory,
  TimeBlock,
  TriggerEmotion,
  UserProfile,
} from './types';
import {
  createInitialAppState,
  generateDailyTasks,
  getPhaseForDay,
  getTodayKey,
} from './engine/personalization';
import { Header } from './components/Header';
import { OnboardingWizard } from './components/OnboardingWizard';
import { DailyPlanView } from './components/DailyPlanView';
import { RewardsPanel } from './components/RewardsPanel';
import { NeuroDashboard } from './components/NeuroDashboard';
import { CrisisModal } from './components/CrisisModal';

const STORAGE_KEY = 'noro_donusum_state_v1';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    return JSON.parse(raw) as AppState;
  } catch {
    return createInitialAppState();
  }
}

export function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [activeTab, setActiveTab] = useState<'plan' | 'neuro'>('plan');
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage doluysa sessizce devam et
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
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
    rewards: RewardItem[]
  ) => {
    const tasks = generateDailyTasks(profile, habitTarget);
    setState((prev) => ({
      ...prev,
      onboarded: true,
      profile,
      habitTarget,
      rewards,
      dailyTasks: tasks,
      metrics: {
        ...prev.metrics,
        totalTasksAssigned: Math.max(prev.metrics.totalTasksAssigned, tasks.length),
      },
      lastTaskDate: getTodayKey(),
    }));
    showToast('Kişiselleştirilmiş Nöro-Dönüşüm planın hazır!');
  };

  const handleToggleTask = (taskId: string) => {
    setState((prev) => {
      const target = prev.dailyTasks.find((t) => t.id === taskId);
      if (!target) return prev;
      const nowCompleted = !target.completed;
      const deltaPoints = nowCompleted ? target.points : -target.points;
      const deltaTasks = nowCompleted ? 1 : -1;

      const updatedTasks = prev.dailyTasks.map((t) =>
        t.id === taskId ? { ...t, completed: nowCompleted } : t
      );

      const newTotalPoints = Math.max(0, prev.metrics.totalPointsEarned + deltaPoints);

      return {
        ...prev,
        dailyTasks: updatedTasks,
        metrics: {
          ...prev.metrics,
          totalPointsEarned: newTotalPoints,
          totalCompletedTasks: Math.max(0, prev.metrics.totalCompletedTasks + deltaTasks),
        },
      };
    });
  };

  const handleAddTask = (
    title: string,
    points: 1 | 2 | 3,
    timeBlock: TimeBlock,
    category: TaskCategory
  ) => {
    setState((prev) => ({
      ...prev,
      dailyTasks: [
        ...prev.dailyTasks,
        {
          id: `custom-${Date.now()}`,
          title,
          description: 'Kullanıcı tarafından eklenen özel sağlıklı alternatif görev.',
          category,
          timeBlock,
          suggestedTime: 'Esnek',
          points,
          completed: false,
        },
      ],
      metrics: {
        ...prev.metrics,
        totalTasksAssigned: prev.metrics.totalTasksAssigned + 1,
      },
    }));
    showToast('Yeni görev gününe eklendi.');
  };

  const handleStartNewDay = () => {
    setState((prev) => {
      const nextCleanDay = prev.metrics.cleanDays + 1;
      const newTasks = generateDailyTasks(prev.profile, prev.habitTarget);
      return {
        ...prev,
        dailyTasks: newTasks,
        lastTaskDate: getTodayKey(),
        metrics: {
          ...prev.metrics,
          cleanDays: nextCleanDay,
          currentPhase: getPhaseForDay(nextCleanDay),
          totalTasksAssigned: prev.metrics.totalTasksAssigned + newTasks.length,
        },
      };
    });
    showToast('Yeni gün başlatıldı! Sinaptik adaptasyonun devam ediyor.');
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

  const totalPoints = state.dailyTasks.reduce((s, t) => s + t.points, 0);
  const earnedToday = state.dailyTasks
    .filter((t) => t.completed)
    .reduce((s, t) => s + t.points, 0);
  const dailyCompletionPct =
    totalPoints > 0 ? Math.round((earnedToday / totalPoints) * 100) : 0;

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
      />

      {!state.onboarded ? (
        <OnboardingWizard
          initialProfile={state.profile}
          initialHabit={state.habitTarget}
          initialRewards={state.rewards}
          onComplete={handleCompleteOnboarding}
        />
      ) : (
        <main className="container" style={{ paddingTop: 24, paddingBottom: 56, flex: 1 }}>
          {/* Sekme Navigasyonu */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginBottom: 22,
              flexWrap: 'wrap',
            }}
          >
            <button
              className={`btn ${activeTab === 'plan' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('plan')}
            >
              <Calendar size={17} />
              Günlük Plan & Ödüller
            </button>
            <button
              className={`btn ${activeTab === 'neuro' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('neuro')}
            >
              <Brain size={17} />
              Nöro-Adaptasyon & Fazlar
            </button>
          </div>

          {activeTab === 'plan' ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: 20,
                alignItems: 'start',
              }}
            >
              <div style={{ gridColumn: 'span 1' }}>
                <DailyPlanView
                  tasks={state.dailyTasks}
                  habitName={state.habitTarget.habitName}
                  onToggleTask={handleToggleTask}
                  onAddTask={handleAddTask}
                  onStartNewDay={handleStartNewDay}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <RewardsPanel
                  rewards={state.rewards}
                  totalPointsEarned={state.metrics.totalPointsEarned}
                  dailyCompletionPct={dailyCompletionPct}
                  onRedeemReward={handleRedeemReward}
                  onAddReward={handleAddReward}
                />

                <div className="card" style={{ padding: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Gift size={17} color="var(--accent-primary)" />
                    <h4 style={{ fontSize: '0.95rem' }}>Tetikleyici Özeti</h4>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Odaklandığın duygular:{' '}
                    <strong>{state.habitTarget.triggerEmotions.join(', ') || 'Belirtilmedi'}</strong>
                  </p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Riskli ortamlar:{' '}
                    <strong>{state.habitTarget.triggerEnvironments.join(', ') || 'Belirtilmedi'}</strong>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <NeuroDashboard
              metrics={state.metrics}
              cravingLogs={state.cravingLogs}
              todayCompletionPct={dailyCompletionPct}
              onRecordLapse={handleRecordLapse}
            />
          )}
        </main>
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
            bottom: 22,
            right: 22,
            zIndex: 60,
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--accent-primary)',
            color: 'var(--text-primary)',
            padding: '12px 18px',
            borderRadius: 12,
            boxShadow: 'var(--shadow-md)',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
