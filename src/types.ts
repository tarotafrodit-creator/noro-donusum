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

export interface FixedBlock {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  type: 'work' | 'commute' | 'class' | 'other';
}

export interface LocationProfile {
  cityLabel: string;
  lat: number;
  lon: number;
  searchRadiusKm: number;
}

export interface WeatherSnapshot {
  temperature: number;
  weatherCode: number;
  description: string;
  isRainyOrBad: boolean;
  isDay: boolean;
  fetchedAt: string;
}

export type PlaceCategory =
  | 'Park & Doğa'
  | 'Göl & Su Kıyısı'
  | 'Tarih & Doğa Kaçamağı'
  | 'Market & Fırın'
  | 'Restoran & Yemek'
  | 'Kitapçı & Kültür'
  | 'Kütüphane'
  | 'Müze & Sanat'
  | 'Kafe & Mola'
  | 'Spor & Hareket'
  | 'Manzara';

export interface NearbyPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  lat: number;
  lon: number;
  distanceMeters: number;
  isIndoor: boolean;
  address?: string;
  rating?: number;
  userRatingsTotal?: number;
  score?: number;
  source: 'google' | 'tomtom' | 'osm';
  mapUrl?: string;
  isDayTrip?: boolean;
}

export type ActivityDomain =
  | 'essential'
  | 'outdoor_local'
  | 'media'
  | 'unexpected_home'
  | 'kitchen'
  | 'creative'
  | 'body_mind'
  | 'social'
  | 'learn_read';

export interface CatalogActivity {
  id: string;
  title: string;
  description: string;
  domain: ActivityDomain;
  minMinutes: number;
  maxMinutes: number;
  points: 1 | 2 | 3;
  timePreference?: ('morning' | 'midday' | 'evening' | 'night')[];
  energyMatch?: ('low' | 'medium' | 'high')[];
  meta?: string;
  externalUrl?: string;
}

export interface ScheduleBlock {
  id: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  kind: 'fixed' | 'essential' | 'planned';
  domain: ActivityDomain;
  title: string;
  description: string;
  meta?: string;
  externalUrl?: string;
  points: 0 | 1 | 2 | 3;
  completed: boolean;
  sourceTag: string;
}

export interface WikiTopic {
  title: string;
  extract: string;
  url: string;
}

export interface LiveShow {
  title: string;
  genres: string[];
  runtime: number;
  rating: number | null;
  url: string;
}

export interface DailyTimeBudget {
  mediaHours: number;        // Dizi / Film / Belgesel
  socialMediaHours: number;  // Bilinçli Telefon / Sosyal Medya
  focusStudyHours: number;   // Bir konu üzerinde çalışma / odak
  outdoorSportHours: number; // Yürüyüş / Spor / Dış mekan
}

export interface UserProfile {
  workStatus: WorkStatus;
  wakeTime: string;
  sleepTime: string;
  primaryLocation: PrimaryLocation;
  highRiskWindows: RiskWindow[];
  interests: InterestArea[];
  energyProfile: EnergyProfile;
  fixedBlocks: FixedBlock[];
  location: LocationProfile;
  includeMealsAndBasics: boolean;
  timeBudget?: DailyTimeBudget;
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
  requiredCompletionRate: number;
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
  journeyStartedAt?: string | null;
  cleanDays: number;
  totalCompletedTasks: number;
  totalTasksAssigned: number;
  crisesSurvived: number;
  lapsesCount: number;
  currentPhase: 1 | 2 | 3 | 4;
  totalPointsEarned: number;
}

export interface AppState {
  storageVersion: number;
  onboarded: boolean;
  theme: ThemeMode;
  profile: UserProfile;
  habitTarget: HabitTarget;
  dailyTasks: DailyTask[];
  schedule: ScheduleBlock[];
  weather: WeatherSnapshot | null;
  nearbyPlaces: NearbyPlace[];
  wikiTopics: WikiTopic[];
  liveShows: LiveShow[];
  rewards: RewardItem[];
  cravingLogs: CravingLog[];
  metrics: NeuroMetrics;
  lastTaskDate: string;
  scheduleStartTime?: string | null;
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
