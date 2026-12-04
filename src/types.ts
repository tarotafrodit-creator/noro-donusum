export type ThemeMode = 'dark' | 'light';

export type WorkStatus =
  | 'full_time'
  | 'student'
  | 'remote'
  | 'flexible';

export type PrimaryLocation =
  | 'home_alone'
  | 'office_school'
  | 'outside'
  | 'mixed';

export type RiskWindow =
  | 'morning'
  | 'afternoon_return'
  | 'late_evening'
  | 'night_bed'
  | 'weekends';

export type TriggerEmotion =
  | 'Can Sıkıntısı'
  | 'Stres / Kaygı'
  | 'Yalnızlık'
  | 'Aşırı Yorgunluk';

export type TriggerEnvironment =
  | 'Yatakta telefon'
  | 'Gece bilgisayar başı'
  | 'Evde yalnızken'
  | 'İş/okul molası';

export type InterestArea =
  | 'Spor / Yürüyüş'
  | 'Müzik'
  | 'Okuma'
  | 'Üretim / Kodlama'
  | 'Yemek Yapma'
  | 'Sosyalleşme';

export type EnergyProfile = 'physical' | 'mental' | 'balanced';

export type TaskCategory = 'Fiziksel' | 'Zihinsel' | 'Sosyal' | 'Çevresel';
export type TimeBlock = 'Sabah Rutini' | 'Gün İçi Geçiş' | 'Yüksek Risk / Akşam';

export interface UserProfile {
  workStatus: WorkStatus;
  wakeTime: string;
  sleepTime: string;
  primaryLocation: PrimaryLocation;
  highRiskWindows: RiskWindow[];
  interests: InterestArea[];
  energyProfile: EnergyProfile;
}

export interface HabitTarget {
  habitName: string;
  triggerEmotions: TriggerEmotion[];
  triggerEnvironments: TriggerEnvironment[];
}

export interface DailyTask {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  timeBlock: TimeBlock;
  suggestedTime: string;
  points: 1 | 2 | 3;
  completed: boolean;
}

export interface RewardItem {
  id: string;
  title: string;
  type: 'Ara Ödül' | 'Ana Ödül';
  requiredPoints: number;
  requiredCompletionRate: number; // örn: 55 (%)
  unlocked: boolean;
  redeemed: boolean;
}

export interface CravingLog {
  id: string;
  timestamp: string;
  triggerEmotion: TriggerEmotion;
  outcome: 'survived' | 'lapse';
  actionTaken: string;
}

export interface NeuroMetrics {
  startDate: string;
  cleanDays: number;
  totalCompletedTasks: number;
  totalTasksAssigned: number;
  crisesSurvived: number;
  lapsesCount: number;
  currentPhase: 1 | 2 | 3 | 4;
  totalPointsEarned: number;
}

export interface AppState {
  onboarded: boolean;
  theme: ThemeMode;
  profile: UserProfile;
  habitTarget: HabitTarget;
  dailyTasks: DailyTask[];
  rewards: RewardItem[];
  cravingLogs: CravingLog[];
  metrics: NeuroMetrics;
  lastTaskDate: string;
}

export interface RecoveryPhaseInfo {
  phase: 1 | 2 | 3 | 4;
  title: string;
  dayRange: string;
  focus: string;
  neuroExplanation: string;
  minDay: number;
  maxDay: number;
}
