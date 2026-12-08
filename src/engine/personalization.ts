import { POPULAR_TR_LOCATIONS } from '../services/liveDiscovery';
import {
  buildFullDaySchedule,
  getDefaultFixedBlocks,
  minutesToTime,
  timeToMinutes,
} from './scheduleBuilder';
import type {
  AppState,
  DailyTask,
  DailyTimeBudget,
  HabitTarget,
  InterestArea,
  NeuroMetrics,
  RecoveryPhaseInfo,
  RewardItem,
  UserProfile,
} from '../types';

export const DEFAULT_TIME_BUDGET: DailyTimeBudget = {
  mediaHours: 1,
  socialMediaHours: 0.5,
  focusStudyHours: 1.5,
  outdoorSportHours: 1,
};

export const RECOVERY_PHASES: RecoveryPhaseInfo[] = [
  {
    phase: 1,
    title: 'Akut Uyum ve Farkındalık',
    dayRange: '1 – 7. Günler',
    focus: 'Eski yüksek uyaran kesildiğinde oluşan huzursuzluk ve can sıkıntısı dalgalarını yönetmek.',
    neuroExplanation: 'Beyin hızlı dopamin beklentisini azaltmaya başlar; kısa süreli dürtü dalgaları normaldir.',
    minDay: 1,
    maxDay: 7,
  },
  {
    phase: 2,
    title: 'Ödül Hassasiyetinin Dengelenmesi',
    dayRange: '8 – 21. Günler',
    focus: 'Doğal ve yavaş ödül veren günlük aktivitelerden yeniden tatmin almaya başlamak.',
    neuroExplanation: 'Dopamin reseptörleri bazal seviyeye yaklaşır; yürüyüş, sohbet ve okuma daha keyifli hale gelir.',
    minDay: 8,
    maxDay: 21,
  },
  {
    phase: 3,
    title: 'Prefrontal Kontrolün Güçlenmesi',
    dayRange: '22 – 45. Günler',
    focus: 'Otomatikleşmiş eski tepkiler yerine bilinçli karar verme (özdenetim) mekanizmasının hızlanması.',
    neuroExplanation: 'Dürtü anında duraklama ve alternatif seçme hızınız belirgin şekilde artar.',
    minDay: 22,
    maxDay: 45,
  },
  {
    phase: 4,
    title: 'Yeni Sinaptik Yolların Kalıcılaşması',
    dayRange: '46 – 66+ Günler',
    focus: 'Araştırmalardaki (~66 gün) otomatikleşme eşiğine ulaşarak yeni rutini kalıcı hale getirmek.',
    neuroExplanation: 'Yeni davranış kalıpları artık yüksek efor gerektirmeden otomatik olarak devreye girer.',
    minDay: 46,
    maxDay: 999,
  },
];

export function getPhaseForDay(dayCount: number): 1 | 2 | 3 | 4 {
  if (dayCount <= 7) return 1;
  if (dayCount <= 21) return 2;
  if (dayCount <= 45) return 3;
  return 4;
}

export function getPhaseInfo(phase: 1 | 2 | 3 | 4): RecoveryPhaseInfo {
  return RECOVERY_PHASES.find((p) => p.phase === phase) ?? RECOVERY_PHASES[0];
}

function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr) || 8;
  const m = Number(mStr) || 0;
  const total = ((h * 60 + m + minutesToAdd) % 1440 + 1440) % 1440;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

const INTEREST_TASKS: Record<
  InterestArea,
  { medium: { title: string; desc: string; cat: DailyTask['category'] }; deep: { title: string; desc: string; cat: DailyTask['category'] } }
> = {
  'Spor / Yürüyüş': {
    medium: {
      title: '20 dk tempolu açık hava yürüyüşü',
      desc: 'Telefonu cebinde tutarak ritmik yürü; doğal dopamin ve kortizol dengesi sağlar.',
      cat: 'Fiziksel',
    },
    deep: {
      title: '40 dk direnç veya kardiyo antrenmanı',
      desc: 'Fiziksel gerilimi boşaltarak akşam saatlerindeki dürtü yoğunluğunu azaltır.',
      cat: 'Fiziksel',
    },
  },
  Müzik: {
    medium: {
      title: '20 dk enstrüman veya odaklı müzik dinleme',
      desc: 'Ekranlara bakmadan yalnızca sese odaklanarak zihinsel ritmi yavaşlat.',
      cat: 'Zihinsel',
    },
    deep: {
      title: '45 dk yeni bir parça / çalma listesi üretimi',
      desc: 'Pasif tüketim yerine aktif üretimle doğal tatmin sağlar.',
      cat: 'Zihinsel',
    },
  },
  Okuma: {
    medium: {
      title: '20 sayfa kurgu veya gelişim kitabı okuma',
      desc: 'Kısa kaydırma döngüleri yerine derin odaklanma kasını güçlendirir.',
      cat: 'Zihinsel',
    },
    deep: {
      title: '45 dk kesintisiz okuma + 3 cümle not',
      desc: 'Prefrontal korteksin sürdürülebilir dikkat kapasitesini artırır.',
      cat: 'Zihinsel',
    },
  },
  'Üretim / Kodlama': {
    medium: {
      title: '25 dk kişisel proje / mini üretim bloğu',
      desc: 'Tek bir küçük görevi tamamlayarak sağlıklı başarma hissi elde et.',
      cat: 'Zihinsel',
    },
    deep: {
      title: '50 dk derin odak çalışma seansı (Pomodoro x2)',
      desc: 'Bildirimler kapalı şekilde yeni bir beceri veya proje üzerinde çalış.',
      cat: 'Zihinsel',
    },
  },
  'Yemek Yapma': {
    medium: {
      title: '25 dk sıfırdan sağlıklı bir öğün hazırla',
      desc: 'Ellerini ve duyularını kullanarak zihni dürtü döngüsünden çıkar.',
      cat: 'Fiziksel',
    },
    deep: {
      title: '45 dk yeni bir tarif dene ve sofrayı kur',
      desc: 'Süreci acele etmeden deneyimleyerek yavaş ödül sistemini besle.',
      cat: 'Fiziksel',
    },
  },
  Sosyalleşme: {
    medium: {
      title: '15 dk bir arkadaşınla sesli görüşme veya kahve',
      desc: 'Yalnızlık tetikleyicisini gerçek sosyal bağ ile yer değiştir.',
      cat: 'Sosyal',
    },
    deep: {
      title: '1 saat yüz yüze buluşma veya grup aktivitesi',
      desc: 'Oksitosin ve doğal ödül yollarını aktive eden güçlü bir koruyucu.',
      cat: 'Sosyal',
    },
  },
};

export function generateDailyTasks(
  profile: UserProfile,
  habitTarget: HabitTarget
): DailyTask[] {
  const tasks: DailyTask[] = [];
  const wake = profile.wakeTime || '07:30';
  const sleep = profile.sleepTime || '23:30';
  const interests = profile.interests.length > 0 ? profile.interests : (['Spor / Yürüyüş', 'Okuma'] as InterestArea[]);

  // 1. Sabah Rutini (Kolay + Çevresel/Fiziksel)
  tasks.push({
    id: `task-morning-1`,
    title: 'Uyanınca ilk 15 dk telefonsuz güne başla',
    description: 'Sabah kortizol zirvesinde yüksek dopamin uyaranını geciktirir.',
    category: 'Çevresel',
    timeBlock: 'Sabah Rutini',
    suggestedTime: wake,
    points: 1,
    completed: false,
  });

  tasks.push({
    id: `task-morning-2`,
    title: '5 dk esneme ve soğuk suyla yüz yıkama',
    description: 'Sinir sistemini nazikçe uyandırır ve güne bedensel farkındalıkla başlatır.',
    category: 'Fiziksel',
    timeBlock: 'Sabah Rutini',
    suggestedTime: addMinutesToTime(wake, 20),
    points: 1,
    completed: false,
  });

  // 2. Gün İçi Geçiş (İlgi alanına ve enerji profiline göre Orta + Derin)
  const firstInterest = interests[0];
  const secondInterest = interests[1] ?? interests[0];

  const transitionTime =
    profile.workStatus === 'full_time' || profile.workStatus === 'student'
      ? '18:00'
      : addMinutesToTime(wake, 300);

  // Eğer zihinsel yorgunluk baskınsa gün içi için fiziksel görev önceliklendir
  const mediumPick =
    profile.energyProfile === 'mental' && interests.includes('Spor / Yürüyüş')
      ? INTEREST_TASKS['Spor / Yürüyüş'].medium
      : INTEREST_TASKS[firstInterest].medium;

  tasks.push({
    id: `task-mid-1`,
    title: mediumPick.title,
    description: mediumPick.desc,
    category: mediumPick.cat,
    timeBlock: 'Gün İçi Geçiş',
    suggestedTime: transitionTime,
    points: 2,
    completed: false,
  });

  const deepPick = INTEREST_TASKS[secondInterest].deep;
  tasks.push({
    id: `task-mid-2`,
    title: deepPick.title,
    description: deepPick.desc,
    category: deepPick.cat,
    timeBlock: 'Gün İçi Geçiş',
    suggestedTime: addMinutesToTime(transitionTime, 75),
    points: 3,
    completed: false,
  });

  // 3. Yüksek Risk / Akşam Bloğu (Tetikleyici ortama göre koruyucu görevler)
  const preSleepTime = addMinutesToTime(sleep, -45);
  const hasBedPhone = habitTarget.triggerEnvironments.includes('Yatakta telefon');

  tasks.push({
    id: `task-risk-1`,
    title: hasBedPhone
      ? 'Telefonu yatak odası dışına veya uzak köşeye bırak'
      : 'Yüksek risk saatinde çalışma/ekran alanını fiziksel olarak değiştir',
    description: 'Tetikleyici ortamla arana fiziksel sürtünme (20 saniye kuralı) koyar.',
    category: 'Çevresel',
    timeBlock: 'Yüksek Risk / Akşam',
    suggestedTime: preSleepTime,
    points: 1,
    completed: false,
  });

  const eveningSupport =
    profile.energyProfile === 'physical'
      ? {
          title: '10 dk nefes, gün sonu kısa günlük veya hafif okuma',
          desc: 'Fiziksel yorgunluk anında zihni sakinleştirip uyku kalitesini korur.',
          cat: 'Zihinsel' as const,
        }
      : {
          title: '15 dk düşük uyaranlı akşam yürüyüşü veya sıcak bitki çayı',
          desc: 'Zihinsel yorgunluğun dürtüye dönüşmesini engelleyen yumuşak kapanış.',
          cat: 'Fiziksel' as const,
        };

  tasks.push({
    id: `task-risk-2`,
    title: eveningSupport.title,
    description: eveningSupport.desc,
    category: eveningSupport.cat,
    timeBlock: 'Yüksek Risk / Akşam',
    suggestedTime: addMinutesToTime(sleep, -25),
    points: 2,
    completed: false,
  });

  return tasks;
}

export function getCrisisMicroActions(
  profile: UserProfile,
  habitTarget: HabitTarget
): { title: string; duration: string; reason: string }[] {
  const actions: { title: string; duration: string; reason: string }[] = [
    {
      title: 'Odanı terk et, mutfağa gidip büyük bir bardak soğuk su iç ve 10 şınav/squat yap',
      duration: '3 dk',
      reason: 'Fiziksel ortam değişimi ve ani kas aktivasyonu dürtü döngüsünü keser.',
    },
  ];

  if (habitTarget.triggerEnvironments.includes('Yatakta telefon')) {
    actions.push({
      title: 'Telefonu başka bir odaya bırak ve 2 dakika balkondan/pencereden dışarı bak',
      duration: '2 dk',
      reason: 'Görsel tetikleyiciyi uzaklaştırıp uzak mesafe odaklanmasıyla sinir sistemini sakinleştirir.',
    });
  } else {
    actions.push({
      title: 'Kulaklığını tak, hareketli/enerjik bir şarkı aç ve ayakta tempo tut',
      duration: '3 dk',
      reason: 'Duyusal kanalı değiştirerek can sıkıntısı veya stres kaynaklı isteği dağıtır.',
    });
  }

  if (profile.interests.includes('Sosyalleşme')) {
    actions.push({
      title: 'Güvendiğin bir arkadaşına kısa bir sesli mesaj at veya hal hatır sor',
      duration: '3 dk',
      reason: 'Yalnızlık tetikleyicisini anında gerçek insani temasla dengeler.',
    });
  } else {
    actions.push({
      title: 'Elini yüzünü soğuk suyla yıka ve aklındaki duyguyu tek cümleyle not et',
      duration: '2 dk',
      reason: 'Dalış refleksi (mammalian dive reflex) kalp hızını düşürüp dürtüyü yatıştırır.',
    });
  }

  return actions;
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateSeed(dateKey: string, extraOffset = 0): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash + extraOffset * 977);
}

export function getCurrentStartTimeForProfile(
  wakeTime: string,
  sleepTime: string
): string | null {
  const now = new Date();
  const rawNowMin = now.getHours() * 60 + now.getMinutes();
  // En yakın 5 dakikanın katına yuvarla
  const roundedNowMin = Math.ceil(rawNowMin / 5) * 5;

  const wakeMin = timeToMinutes(wakeTime);
  let sleepMin = timeToMinutes(sleepTime);
  if (sleepMin <= wakeMin) sleepMin += 1440;

  let nowRel = roundedNowMin % 1440;
  if (nowRel < wakeMin && nowRel + 1440 <= sleepMin) {
    nowRel += 1440;
  }

  // Sabah uyanma saatine çok yakınsa veya henüz uyanma saatinden önceyse tam gün başlat
  if (nowRel <= wakeMin + 15) {
    return null;
  }

  // Uyku saatine 30 dk veya daha az kaldıysa sadece gece kapanışı için son 30 dk'yı ayır
  if (nowRel >= sleepMin - 30) {
    return minutesToTime(Math.max(wakeMin, sleepMin - 30));
  }

  return minutesToTime(nowRel);
}

export function createInitialAppState(): AppState {
  const defaultProfile: UserProfile = {
    workStatus: 'full_time',
    wakeTime: '07:30',
    sleepTime: '23:30',
    primaryLocation: 'home_alone',
    highRiskWindows: ['late_evening', 'night_bed'],
    interests: ['Spor / Yürüyüş', 'Okuma'],
    energyProfile: 'mental',
    fixedBlocks: getDefaultFixedBlocks('full_time'),
    location: POPULAR_TR_LOCATIONS[0],
    includeMealsAndBasics: true,
    timeBudget: { ...DEFAULT_TIME_BUDGET },
  };

  const defaultHabit: HabitTarget = {
    habitName: 'Gece aşırı sosyal medya / video kaydırma',
    triggerEmotions: ['Can Sıkıntısı', 'Stres / Kaygı'],
    triggerEnvironments: ['Yatakta telefon'],
  };

  const defaultRewards: RewardItem[] = [
    {
      id: 'rew-1',
      title: 'Sevdiğin özel bir kahve veya tatlı',
      type: 'Ara Ödül',
      requiredPoints: 5,
      requiredCompletionRate: 55,
      unlocked: false,
      redeemed: false,
    },
    {
      id: 'rew-2',
      title: 'Suçluluk duymadan 1 bölüm dizi veya oyun saati',
      type: 'Ara Ödül',
      requiredPoints: 10,
      requiredCompletionRate: 55,
      unlocked: false,
      redeemed: false,
    },
    {
      id: 'rew-3',
      title: 'Hafta sonu dışarıda özel bir yemek / etkinlik',
      type: 'Ana Ödül',
      requiredPoints: 35,
      requiredCompletionRate: 55,
      unlocked: false,
      redeemed: false,
    },
  ];

  const initialSchedule = buildFullDaySchedule({
    profile: defaultProfile,
    habitTarget: defaultHabit,
    weather: null,
    nearbyPlaces: [],
    wikiTopics: [],
    liveShows: [],
  });

  const actionBlocks = initialSchedule.filter((b) => b.points > 0);

  const metrics: NeuroMetrics = {
    startDate: getTodayKey(),
    journeyStartedAt: null,
    cleanDays: 1,
    totalCompletedTasks: 0,
    totalTasksAssigned: actionBlocks.length,
    crisesSurvived: 0,
    lapsesCount: 0,
    currentPhase: 1,
    totalPointsEarned: 0,
  };

  return {
    storageVersion: 2,
    onboarded: false,
    theme: 'light',
    profile: defaultProfile,
    habitTarget: defaultHabit,
    dailyTasks: generateDailyTasks(defaultProfile, defaultHabit),
    schedule: initialSchedule,
    weather: null,
    nearbyPlaces: [],
    wikiTopics: [],
    liveShows: [],
    rewards: defaultRewards,
    cravingLogs: [],
    metrics,
    lastTaskDate: getTodayKey(),
    scheduleStartTime: null,
  };
}
