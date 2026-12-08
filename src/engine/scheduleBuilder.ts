import {
  ALL_CATALOG_ACTIVITIES,
  MEAL_IDEAS,
} from '../data/activityCatalog';
import { getPlaceMapUrl } from '../services/liveDiscovery';
import type {
  ActivityDomain,
  CatalogActivity,
  FixedBlock,
  HabitTarget,
  LiveShow,
  NearbyPlace,
  ScheduleBlock,
  UserProfile,
  WeatherSnapshot,
  WikiTopic,
  WorkStatus,
} from '../types';

export interface TimeWindow {
  start: number; // dakika (0-1440)
  end: number;
  duration: number;
}

export function timeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 480;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function toWakeRelativeMinutes(timeStr: string, wakeTime: string): number {
  const wakeMin = timeToMinutes(wakeTime);
  const m = timeToMinutes(timeStr);
  return m < wakeMin ? m + 1440 : m;
}

export function getDefaultFixedBlocks(workStatus: WorkStatus): FixedBlock[] {
  switch (workStatus) {
    case 'full_time':
      return [
        { id: 'fix-1', title: 'Sabah Yol / Hazırlık', startTime: '08:15', endTime: '09:00', type: 'commute' },
        { id: 'fix-2', title: 'İş / Mesai (Sabah)', startTime: '09:00', endTime: '12:30', type: 'work' },
        { id: 'fix-3', title: 'İş / Mesai (Öğleden Sonra)', startTime: '13:30', endTime: '18:00', type: 'work' },
        { id: 'fix-4', title: 'Akşam Eve Dönüş Yolu', startTime: '18:00', endTime: '18:40', type: 'commute' },
      ];
    case 'student':
      return [
        { id: 'fix-1', title: 'Ders / Okul (Sabah)', startTime: '09:30', endTime: '12:30', type: 'class' },
        { id: 'fix-2', title: 'Ders / Çalışma (Öğleden Sonra)', startTime: '13:30', endTime: '16:30', type: 'class' },
      ];
    case 'remote':
      return [
        { id: 'fix-1', title: 'Evden Odaklı Çalışma (Sabah)', startTime: '09:30', endTime: '12:30', type: 'work' },
        { id: 'fix-2', title: 'Evden Odaklı Çalışma (Öğleden Sonra)', startTime: '13:30', endTime: '17:30', type: 'work' },
      ];
    case 'flexible':
    default:
      return [];
  }
}

export function computeFreeWindows(
  wakeTime: string,
  sleepTime: string,
  fixedBlocks: FixedBlock[]
): { windows: TimeWindow[]; totalFreeMinutes: number; normalizedFixed: { block: FixedBlock; start: number; end: number }[] } {
  const wakeMin = timeToMinutes(wakeTime);
  let sleepMin = timeToMinutes(sleepTime);
  if (sleepMin <= wakeMin) sleepMin += 1440; // gece yarısı sonrası uyku

  const normalizedFixed = fixedBlocks
    .map((b) => {
      let s = timeToMinutes(b.startTime);
      let e = timeToMinutes(b.endTime);
      if (s < wakeMin && s + 1440 <= sleepMin) s += 1440;
      if (e <= s) e += 1440;
      return {
        block: b,
        start: Math.max(wakeMin, s),
        end: Math.min(sleepMin, e),
      };
    })
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start);

  // Çakışan sabit blokları birleştir
  const mergedBusy: { start: number; end: number }[] = [];
  for (const item of normalizedFixed) {
    const last = mergedBusy[mergedBusy.length - 1];
    if (last && item.start <= last.end) {
      last.end = Math.max(last.end, item.end);
    } else {
      mergedBusy.push({ start: item.start, end: item.end });
    }
  }

  const windows: TimeWindow[] = [];
  let cursor = wakeMin;

  for (const busy of mergedBusy) {
    if (busy.start > cursor) {
      windows.push({
        start: cursor,
        end: busy.start,
        duration: busy.start - cursor,
      });
    }
    cursor = Math.max(cursor, busy.end);
  }

  if (sleepMin > cursor) {
    windows.push({
      start: cursor,
      end: sleepMin,
      duration: sleepMin - cursor,
    });
  }

  const meaningful = windows.filter((w) => w.duration >= 10);
  const totalFreeMinutes = meaningful.reduce((sum, w) => sum + w.duration, 0);

  return { windows: meaningful, totalFreeMinutes, normalizedFixed };
}

function getTimeBucket(minuteOfDay: number): 'morning' | 'midday' | 'evening' | 'night' {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  if (m < 5 * 60 || m >= 21 * 60 + 30) return 'night';
  if (m < 11 * 60 + 30) return 'morning';
  if (m < 17 * 60 + 30) return 'midday';
  return 'evening';
}

function pickFromArray<T>(arr: T[], seed: number): T {
  return arr[((seed % arr.length) + arr.length) % arr.length];
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let state = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface ScheduleBuildParams {
  profile: UserProfile;
  habitTarget: HabitTarget;
  weather: WeatherSnapshot | null;
  nearbyPlaces: NearbyPlace[];
  wikiTopics: WikiTopic[];
  liveShows: LiveShow[];
  seedOffset?: number;
  startFromTime?: string | null;
  recentTitles?: string[];
}

function fitsSlotDuration(act: CatalogActivity, slotDuration: number): boolean {
  return slotDuration >= act.minMinutes - 5 && slotDuration <= act.maxMinutes + 10;
}

function splitFreeSlots(windows: TimeWindow[], seed = 0): TimeWindow[] {
  const slots: TimeWindow[] = [];
  const pattern = [45, 20, 55, 25, 45, 20, 50, 25];
  let step = 0;

  for (const win of windows) {
    let cursor = win.start;
    let remaining = win.duration;
    while (remaining >= 10) {
      if (remaining <= 60) {
        slots.push({ start: cursor, end: cursor + remaining, duration: remaining });
        break;
      }
      if (remaining <= 75) {
        const first = 45;
        const second = remaining - first;
        slots.push({ start: cursor, end: cursor + first, duration: first });
        slots.push({ start: cursor + first, end: cursor + remaining, duration: second });
        break;
      }
      let chunk = pattern[(step + Math.abs(seed)) % pattern.length];
      step += 1;
      if (remaining - chunk < 15) {
        chunk = Math.max(20, remaining - 20);
      }
      slots.push({ start: cursor, end: cursor + chunk, duration: chunk });
      cursor += chunk;
      remaining -= chunk;
    }
  }
  return slots;
}

function subtractRange(windows: TimeWindow[], cutStart: number, cutEnd: number): TimeWindow[] {
  const out: TimeWindow[] = [];
  for (const w of windows) {
    if (cutEnd <= w.start || cutStart >= w.end) {
      out.push(w);
      continue;
    }
    if (cutStart > w.start) {
      const d = cutStart - w.start;
      if (d >= 10) out.push({ start: w.start, end: cutStart, duration: d });
    }
    if (cutEnd < w.end) {
      const d = w.end - cutEnd;
      if (d >= 10) out.push({ start: cutEnd, end: w.end, duration: d });
    }
  }
  return out;
}

function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

function isPlaceAllowedForSlot(
  place: NearbyPlace,
  durationMinutes: number,
  searchRadiusKm: number
): boolean {
  const maxAllowed = Math.max(500, searchRadiusKm * 1000);
  if (place.distanceMeters > maxAllowed) return false;
  if (durationMinutes <= 30) return place.distanceMeters <= 1200;
  if (durationMinutes <= 75) return searchRadiusKm <= 8 ? true : place.distanceMeters <= 8000;
  return true;
}

function minGapFromRanges(
  start: number,
  end: number,
  ranges: { start: number; end: number }[]
): number {
  if (ranges.length === 0) return Infinity;
  let minGap = Infinity;
  for (const r of ranges) {
    if (end > r.start && start < r.end) return 0;
    const gap = end <= r.start ? r.start - end : start - r.end;
    if (gap < minGap) minGap = gap;
  }
  return minGap;
}

function makePlaceBlock(
  slot: TimeWindow,
  place: NearbyPlace,
  index: number
): ScheduleBlock {
  const distText = formatDistance(place.distanceMeters);

  const actionByCat: Record<NearbyPlace['category'], string> = {
    'Park & Doğa': `${distText} ötedeki ${place.name} alanında yürüyüş ve temiz hava molası`,
    'Göl & Su Kıyısı': `${distText} ötede ${place.name} var — doğa ve su kıyısı kaçamağı yapmak istemez misin?`,
    'Tarih & Doğa Kaçamağı': `${distText} ötedeki ${place.name} keşfine çık`,
    'Market & Fırın': `${distText} ötedeki ${place.name} noktasına yürüyüp taze bir şeyler al ve kısa hava al`,
    'Restoran & Yemek': `${distText} ötedeki ${place.name} mekanında keyifli bir yemek molası`,
    'Kitapçı & Kültür': `${distText} ötedeki ${place.name} raflarında yeni kitaplar keşfet`,
    Kütüphane: `${distText} ötedeki ${place.name} içinde sessiz okuma veya odaklanma seansı`,
    'Müze & Sanat': `${distText} ötedeki ${place.name} ziyareti ve kültür keşfi`,
    'Kafe & Mola': `${distText} ötedeki ${place.name} mekanında telefonsuz çay/kahve ve kitap molası`,
    'Spor & Hareket': `${distText} ötedeki ${place.name} alanında aktif hareket seansı`,
    Manzara: `${distText} ötedeki ${place.name} noktasında yürüyüş ve manzara molası`,
  };

  const ratingPart = place.rating
    ? ` • ★ ${place.rating.toFixed(1)}${place.userRatingsTotal ? ` (${place.userRatingsTotal})` : ''}`
    : '';
  const sourceTag =
    place.source === 'google'
      ? 'Google Places'
      : place.source === 'tomtom'
      ? 'TomTom Canlı'
      : place.isDayTrip
      ? 'Çevre Kaçamağı'
      : 'Yakın Çevre';

  return {
    id: `plan-${slot.start}-${index}`,
    startTime: minutesToTime(slot.start),
    endTime: minutesToTime(slot.end),
    durationMinutes: slot.duration,
    kind: 'planned',
    domain: 'outdoor_local',
    title: actionByCat[place.category],
    description: `Konumuna yaklaşık ${distText} mesafede gerçek bir ${place.category.toLowerCase()} noktası${place.address ? ` (${place.address})` : ''}. Evdeki tetikleyici ortamdan uzaklaşıp çevreni keşfetmek için harika bir fırsat.`,
    meta: `${place.category} • ${distText}${ratingPart}`,
    externalUrl: getPlaceMapUrl(place),
    points: slot.duration >= 60 ? 3 : 2,
    completed: false,
    sourceTag,
  };
}

function makeWikiBlock(slot: TimeWindow, topic: WikiTopic, index: number): ScheduleBlock {
  return {
    id: `plan-${slot.start}-${index}`,
    startTime: minutesToTime(slot.start),
    endTime: minutesToTime(slot.end),
    durationMinutes: slot.duration,
    kind: 'planned',
    domain: 'learn_read',
    title: `Wikipedia Keşfi: ${topic.title}`,
    description: `${topic.extract} — Bu konuyu okuyup merak ettiğin bağlantılara dal.`,
    meta: 'Canlı Rastgele Bilgi • ~15 dk',
    externalUrl: topic.url,
    points: 1,
    completed: false,
    sourceTag: 'Canlı Wikipedia',
  };
}

function makeLiveShowBlock(slot: TimeWindow, show: LiveShow, index: number): ScheduleBlock {
  return {
    id: `plan-${slot.start}-${index}`,
    startTime: minutesToTime(slot.start),
    endTime: minutesToTime(slot.end),
    durationMinutes: slot.duration,
    kind: 'planned',
    domain: 'media',
    title: `Dizi Önerisi (1 Bölüm): ${show.title}`,
    description: `Tür: ${show.genres.join(', ') || 'Genel'}${show.rating ? ` • Puan: ${show.rating}/10` : ''}. Kısa video kaydırmak yerine tek bir kaliteli bölüm seç.`,
    meta: `Canlı Dizi Önerisi • ~${show.runtime} dk`,
    externalUrl: show.url,
    points: 2,
    completed: false,
    sourceTag: 'TVMaze Canlı Havuz',
  };
}

const DOMAIN_LABELS: Record<ActivityDomain, string> = {
  essential: 'Temel Öz-Bakım',
  outdoor_local: 'Çevrende Keşfet',
  media: 'Film / Dizi / Belgesel',
  unexpected_home: 'Sıra Dışı Ev',
  kitchen: 'Mutfak Keşfi',
  creative: 'Yaratıcılık & Üretim',
  body_mind: 'Beden & Zihin',
  social: 'Sosyal Bağ',
  learn_read: 'Kitap & Keşif',
};

function makeCatalogBlock(
  slot: TimeWindow,
  act: CatalogActivity,
  index: number
): ScheduleBlock {
  return {
    id: `plan-${slot.start}-${index}`,
    startTime: minutesToTime(slot.start),
    endTime: minutesToTime(slot.end),
    durationMinutes: slot.duration,
    kind: 'planned',
    domain: act.domain,
    title: act.title,
    description: act.description,
    meta: act.meta,
    externalUrl: act.externalUrl,
    points: slot.duration >= 60 ? Math.max(act.points, 2) as 1 | 2 | 3 : act.points,
    completed: false,
    sourceTag: DOMAIN_LABELS[act.domain],
  };
}

export function buildFullDaySchedule(params: ScheduleBuildParams): ScheduleBlock[] {
  const {
    profile,
    weather,
    nearbyPlaces,
    wikiTopics,
    liveShows,
    seedOffset = 0,
    startFromTime = null,
    recentTitles = [],
  } = params;

  const recentSet = new Set(recentTitles.map((t) => t.toLowerCase()));

  const {
    windows,
    totalFreeMinutes: fullDayFreeMin,
    normalizedFixed: rawNormalizedFixed,
  } = computeFreeWindows(
    profile.wakeTime,
    profile.sleepTime,
    profile.fixedBlocks
  );

  let remainingWindows = [...windows];
  let normalizedFixed = [...rawNormalizedFixed];
  let startFromMin: number | null = null;

  if (startFromTime) {
    startFromMin = toWakeRelativeMinutes(startFromTime, profile.wakeTime);
    remainingWindows = remainingWindows
      .filter((w) => w.end > startFromMin!)
      .map((w) => {
        const s = Math.max(w.start, startFromMin!);
        return { start: s, end: w.end, duration: w.end - s };
      })
      .filter((w) => w.duration >= 15);

    normalizedFixed = normalizedFixed
      .filter((item) => item.end > startFromMin!)
      .map((item) => ({
        ...item,
        start: Math.max(item.start, startFromMin!),
      }));
  }

  const remainingFreeMin = remainingWindows.reduce((s, w) => s + w.duration, 0);
  const shuffledCatalog = seededShuffle(ALL_CATALOG_ACTIVITIES, seedOffset + 17);
  const shuffledWiki = seededShuffle(wikiTopics, seedOffset + 31);
  const shuffledShows = seededShuffle(liveShows, seedOffset + 53);
  const shuffledPlaces = seededShuffle(nearbyPlaces, seedOffset + 79);

  const blocks: ScheduleBlock[] = [];
  const mealRanges: { start: number; end: number }[] = [];
  const usedPlaceIds = new Set<string>();
  const dayCycle = (((new Date().getDay() + seedOffset) % 7) + 7) % 7;
  const allowRestaurantToday = dayCycle === 1 || dayCycle === 4 || dayCycle === 6;
  const allowCafeToday = dayCycle === 0 || dayCycle === 2 || dayCycle === 5;
  let outdoorCountToday = 0;
  let cafeCountToday = 0;
  let restaurantCountToday = 0;
  let kitchenCountToday = 0;
  let lastOutdoorEnd = -999;

  // 1. Sabit blokları yerleştir
  for (const item of normalizedFixed) {
    blocks.push({
      id: `fixed-${item.block.id}`,
      startTime: minutesToTime(item.start),
      endTime: minutesToTime(item.end),
      durationMinutes: item.end - item.start,
      kind: 'fixed',
      domain: 'essential',
      title: item.block.title,
      description: 'Sabit günlük programın. Bu aralık boş zaman hesaplamasından otomatik düşüldü.',
      meta: 'Sabit Blok',
      points: 0,
      completed: false,
      sourceTag: 'Sabit Program',
    });
  }

  // 2. Temel Öz-Bakım Blokları (Kahvaltı, Öğle, Akşam Yemeği, Uyku Hazırlığı)
  if (profile.includeMealsAndBasics && remainingWindows.length > 0) {
    // Kahvaltı: sadece erken saatlerde (13:30 öncesi ve ilk gün geç başlatılmamışsa)
    const firstWin = remainingWindows[0];
    if (
      firstWin &&
      firstWin.duration >= 20 &&
      firstWin.start < 13 * 60 + 30 &&
      (!startFromTime || firstWin.start <= 12 * 60 + 30)
    ) {
      const dur = Math.min(30, firstWin.duration);
      const bStart = firstWin.start;
      const bEnd = bStart + dur;
      blocks.push({
        id: `ess-breakfast`,
        startTime: minutesToTime(bStart),
        endTime: minutesToTime(bEnd),
        durationMinutes: dur,
        kind: 'essential',
        domain: 'essential',
        title: 'Kahvaltı & Güne Beslenerek Başla',
        description: `Öneri: ${pickFromArray(MEAL_IDEAS.breakfast, seedOffset + 1)}. Güne su içip kahvaltıyla başlamak öğleden sonraki dürtü dalgalarını azaltır.`,
        meta: 'Temel Öz-Bakım • Öğün',
        points: 1,
        completed: false,
        sourceTag: 'Öğün & Öz-Bakım',
      });
      mealRanges.push({ start: bStart, end: bEnd });
      remainingWindows = subtractRange(remainingWindows, bStart, bEnd);
    }

    // Öğle Yemeği: kahvaltıdan en az 3.5 saat (210 dk) sonra ve 12:00 - 15:45 arasında başlasın
    const breakfastEnd = mealRanges[0]?.end ?? 0;
    const lunchEarliest = Math.max(12 * 60, breakfastEnd > 0 ? breakfastEnd + 210 : 12 * 60);
    const lunchLatestStart = 15 * 60 + 45;
    const lunchWin = remainingWindows.find((w) => {
      const candidateStart = Math.max(w.start, lunchEarliest);
      return (
        candidateStart <= lunchLatestStart &&
        candidateStart + 20 <= Math.min(w.end, lunchLatestStart + 40)
      );
    });
    if (lunchWin) {
      const actualStart = Math.max(lunchWin.start, lunchEarliest);
      const lEnd = Math.min(lunchWin.end, actualStart + 40);
      blocks.push({
        id: `ess-lunch`,
        startTime: minutesToTime(actualStart),
        endTime: minutesToTime(lEnd),
        durationMinutes: lEnd - actualStart,
        kind: 'essential',
        domain: 'essential',
        title: 'Öğle Yemeği & Kısa Ekran Molası',
        description: `Öneri: ${pickFromArray(MEAL_IDEAS.lunch, seedOffset + 3)}. İş/okul yoğunluğunda bile öğünü atlama.`,
        meta: 'Temel Öz-Bakım • Öğün',
        points: 1,
        completed: false,
        sourceTag: 'Öğün & Öz-Bakım',
      });
      mealRanges.push({ start: actualStart, end: lEnd });
      remainingWindows = subtractRange(remainingWindows, actualStart, lEnd);
    }

    // Akşam Yemeği: bir önceki öğünden en az 3.5 saat (210 dk) sonra ve 18:30 - 21:15 arasında başlasın
    const lastMealEnd = mealRanges[mealRanges.length - 1]?.end ?? 0;
    const dinnerEarliest = Math.max(
      18 * 60 + 30,
      lastMealEnd > 0 ? lastMealEnd + 210 : 18 * 60 + 30
    );
    const dinnerLatestStart = 21 * 60 + 15;
    const dinnerWin = remainingWindows.find((w) => {
      const candidateStart = Math.max(w.start, dinnerEarliest);
      return candidateStart <= dinnerLatestStart && candidateStart + 25 <= w.end;
    });
    if (dinnerWin) {
      const candidateStart = Math.max(dinnerWin.start, dinnerEarliest);
      const dEnd = Math.min(dinnerWin.end, candidateStart + 40);
      blocks.push({
        id: `ess-dinner`,
        startTime: minutesToTime(candidateStart),
        endTime: minutesToTime(dEnd),
        durationMinutes: dEnd - candidateStart,
        kind: 'essential',
        domain: 'essential',
        title: 'Akşam Yemeği (Ekransız Masa)',
        description: `Öneri: ${pickFromArray(MEAL_IDEAS.dinner, seedOffset + 5)}. Yemeği telefona bakmadan yemek tokluk ve tatmin hissini güçlendirir.`,
        meta: 'Temel Öz-Bakım • Öğün',
        points: 1,
        completed: false,
        sourceTag: 'Öğün & Öz-Bakım',
      });
      mealRanges.push({ start: candidateStart, end: dEnd });
      remainingWindows = subtractRange(remainingWindows, candidateStart, dEnd);
    }

    // Haftada 3 gün, ekstra yemek eklemek yerine mevcut öğle (veya akşam) öğününü dışarıda gerçek bir restorana çevir
    if (allowRestaurantToday && restaurantCountToday === 0) {
      const radiusKm = profile.location.searchRadiusKm || 15;
      const badWeather = weather?.isRainyOrBad ?? false;
      const mealTargetIdx = blocks.findIndex((b) => b.id === 'ess-lunch');
      const fallbackDinnerIdx =
        mealTargetIdx !== -1 ? mealTargetIdx : blocks.findIndex((b) => b.id === 'ess-dinner');

      if (fallbackDinnerIdx !== -1) {
        const targetMeal = blocks[fallbackDinnerIdx];
        const targetStart = timeToMinutes(targetMeal.startTime);
        const targetEnd = targetStart + targetMeal.durationMinutes;
        const restaurantPool = nearbyPlaces.filter(
          (p) =>
            p.category === 'Restoran & Yemek' &&
            (!badWeather || p.isIndoor) &&
            isPlaceAllowedForSlot(p, 55, radiusKm)
        );
        if (restaurantPool.length > 0) {
          const restPlace = pickFromArray(restaurantPool, seedOffset + dayCycle);
          const restSlot: TimeWindow = {
            start: targetStart,
            end: targetEnd,
            duration: targetMeal.durationMinutes,
          };
          const restBlock = makePlaceBlock(restSlot, restPlace, fallbackDinnerIdx);
          blocks[fallbackDinnerIdx] = {
            ...restBlock,
            id: targetMeal.id,
            kind: 'essential',
            points: targetMeal.points,
            completed: false,
          };
          usedPlaceIds.add(restPlace.id);
          restaurantCountToday = 1;
          outdoorCountToday = 1;
          lastOutdoorEnd = targetEnd;
        }
      }
    }

    // Gece Uyku Hazırlığı: son pencerenin son 25-30 dk'sı
    const lastWin = remainingWindows[remainingWindows.length - 1];
    if (lastWin && lastWin.duration >= 25) {
      const dur = Math.min(30, Math.floor(lastWin.duration / 2) >= 20 ? 30 : 25);
      const sStart = lastWin.end - dur;
      const sEnd = lastWin.end;
      blocks.push({
        id: `ess-sleep`,
        startTime: minutesToTime(sStart),
        endTime: minutesToTime(sEnd),
        durationMinutes: dur,
        kind: 'essential',
        domain: 'essential',
        title: 'Gece Kapanışı & Uyku Hazırlığı',
        description: 'Telefonu yatak dışına bırak, dişlerini fırçala, odayı 5 dk havalandır ve yarın için bir bardak su hazırla.',
        meta: 'Temel Öz-Bakım • Uyku Kalkanı',
        points: 1,
        completed: false,
        sourceTag: 'Öğün & Öz-Bakım',
      });
      remainingWindows = subtractRange(remainingWindows, sStart, sEnd);
    }
  }

  // 3. Kalan TÜM boş zaman pencerelerini 0 boşluk kalacak şekilde ve günlük zaman bütçelerine göre planla
  const slots = splitFreeSlots(remainingWindows, seedOffset);
  const usedTitles = new Set<string>();
  let wikiCursor = 0;
  let showCursor = 0;

  const budget = profile.timeBudget ?? {
    mediaHours: 1,
    socialMediaHours: 0.5,
    focusStudyHours: 1.5,
    outdoorSportHours: 1,
  };
  const budgetScale =
    startFromTime && fullDayFreeMin > 0
      ? Math.min(1, remainingFreeMin / fullDayFreeMin)
      : 1;
  const scaleBudgetMin = (hours: number): number => {
    const rawMin = Math.round(hours * 60);
    if (rawMin <= 0) return 0;
    const scaled = Math.round((rawMin * budgetScale) / 15) * 15;
    if (startFromTime && remainingFreeMin >= 45) {
      return Math.max(30, scaled);
    }
    return scaled;
  };

  const mediaBudgetMin = scaleBudgetMin(budget.mediaHours ?? 1);
  const socialMediaBudgetMin = scaleBudgetMin(budget.socialMediaHours ?? 0.5);
  const focusStudyBudgetMin = scaleBudgetMin(budget.focusStudyHours ?? 1.5);
  const outdoorBudgetMin = scaleBudgetMin(budget.outdoorSportHours ?? 1);

  let assignedMediaMin = 0;
  let assignedSocialMin = 0;
  let assignedFocusMin = 0;
  let assignedOutdoorMin = outdoorCountToday * 45;

  slots.forEach((slot, idx) => {
    const bucket = getTimeBucket(slot.start);
    const badWeather = weather?.isRainyOrBad ?? false;
    const isNight = bucket === 'night';

    // Bilinçli Telefon / Sosyal Medya Limiti (sadece en az 15 dk kalan bütçe varsa)
    if (
      socialMediaBudgetMin - assignedSocialMin >= 15 &&
      (bucket === 'midday' || bucket === 'evening') &&
      (idx % 3 === 0 || idx >= slots.length - 3)
    ) {
      const sliceMin = Math.min(slot.duration, socialMediaBudgetMin - assignedSocialMin);
      assignedSocialMin += sliceMin;
      blocks.push({
        id: `plan-${slot.start}-social-${idx}`,
        startTime: minutesToTime(slot.start),
        endTime: minutesToTime(slot.end),
        durationMinutes: slot.duration,
        kind: 'planned',
        domain: 'media',
        title: `Bilinçli Telefon & Sosyal Medya Molası (${sliceMin} dk Limit)`,
        description: `Günlük telefon hedefine uygun kontrollü mola. Zamanlayıcı kur; ${sliceMin} dakika dolduğunda ekranı bırakıp bir sonraki aktiviteye geç.`,
        meta: `Planlı Ekran Bütçesi • ${sliceMin} dk`,
        points: 2,
        completed: false,
        sourceTag: 'Ekran Limiti',
      });
      return;
    }

    // Dış mekan & kafe/restoran kısıtları: bütçe > 0 olmalı, günde en fazla 2 dışarı çıkış, en az 2.5 saat ara, saat 20:00 öncesi
    const radiusKm = profile.location.searchRadiusKm || 15;
    const canGoOutNow =
      outdoorBudgetMin > 0 &&
      assignedOutdoorMin < outdoorBudgetMin &&
      outdoorCountToday < 2 &&
      slot.start < 20 * 60 &&
      slot.start - lastOutdoorEnd >= 150;

    const eligiblePlaces = canGoOutNow
      ? shuffledPlaces.filter((p) => {
          if (usedPlaceIds.has(p.id)) return false;
          if (isNight) return false;
          if (badWeather && !p.isIndoor) return false;
          if (!isPlaceAllowedForSlot(p, slot.duration, radiusKm)) return false;

          if (p.category === 'Restoran & Yemek') {
            if (profile.includeMealsAndBasics) return false;
            const inMealHours =
              (slot.start >= 12 * 60 && slot.start <= 14 * 60 + 30) ||
              (slot.start >= 18 * 60 + 30 && slot.start <= 20 * 60);
            return (
              allowRestaurantToday &&
              restaurantCountToday === 0 &&
              inMealHours &&
              minGapFromRanges(slot.start, slot.end, mealRanges) >= 210
            );
          }

          if (p.category === 'Kafe & Mola') {
            return (
              allowCafeToday &&
              cafeCountToday === 0 &&
              slot.start >= 10 * 60 &&
              slot.start <= 19 * 60 + 30 &&
              minGapFromRanges(slot.start, slot.end, mealRanges) >= 90
            );
          }

          return true;
        })
      : [];

    const wantLocalPlace =
      eligiblePlaces.length > 0 &&
      slot.duration >= 25 &&
      !isNight &&
      (idx % 3 === 1 || (slot.duration >= 50 && idx % 2 === 1));

    if (wantLocalPlace) {
      const nonFoodPlaces = eligiblePlaces.filter(
        (p) => p.category !== 'Kafe & Mola' && p.category !== 'Restoran & Yemek'
      );
      const basePlacePool = nonFoodPlaces.length > 0 ? nonFoodPlaces : eligiblePlaces;
      const freshPlacePool = basePlacePool.filter(
        (p) => !recentTitles.some((rt) => rt.toLowerCase().includes(p.name.toLowerCase()))
      );
      const placePool = freshPlacePool.length > 0 ? freshPlacePool : basePlacePool;
      const chosen = pickFromArray(placePool, idx + seedOffset);
      usedPlaceIds.add(chosen.id);
      outdoorCountToday += 1;
      assignedOutdoorMin += slot.duration;
      lastOutdoorEnd = slot.end;
      if (chosen.category === 'Kafe & Mola') cafeCountToday += 1;
      if (chosen.category === 'Restoran & Yemek') {
        restaurantCountToday += 1;
        mealRanges.push({ start: slot.start, end: slot.end });
      }
      blocks.push(makePlaceBlock(slot, chosen, idx));
      return;
    }

    // Dizi / Film Bütçesi (kullanıcı > 0 saat seçtiyse akşam/gece uygun bloğa yerleştir)
    const canAddMediaToday = mediaBudgetMin > 0 && assignedMediaMin < mediaBudgetMin;
    if (
      canAddMediaToday &&
      (bucket === 'evening' || bucket === 'night') &&
      slot.duration >= 32 &&
      slot.duration <= 65 &&
      shuffledShows.length > 0 &&
      showCursor < shuffledShows.length &&
      (idx % 3 === 2 || mediaBudgetMin >= 90)
    ) {
      const show = shuffledShows[showCursor++];
      usedTitles.add(show.title);
      assignedMediaMin += slot.duration;
      blocks.push(makeLiveShowBlock(slot, show, idx));
      return;
    }

    // Odak / Bir Konu Üzerinde Çalışma Bütçesi (kullanıcı seçtiği saate göre gündüz/akşam önceliklendir)
    const needMoreFocus = focusStudyBudgetMin > 0 && assignedFocusMin < focusStudyBudgetMin;
    if (needMoreFocus && slot.duration >= 30 && bucket !== 'night' && idx % 2 === 0) {
      const focusCatalogAll = shuffledCatalog.filter(
        (act) =>
          !usedTitles.has(act.title) &&
          (act.domain === 'learn_read' || act.domain === 'creative') &&
          fitsSlotDuration(act, slot.duration)
      );
      const focusCatalogFresh = focusCatalogAll.filter(
        (act) => !recentSet.has(act.title.toLowerCase())
      );
      const focusCatalog = focusCatalogFresh.length > 0 ? focusCatalogFresh : focusCatalogAll;
      if (focusCatalog.length > 0) {
        const chosen = pickFromArray(focusCatalog, idx + seedOffset);
        usedTitles.add(chosen.title);
        assignedFocusMin += slot.duration;
        blocks.push(makeCatalogBlock(slot, chosen, idx));
        return;
      }
    }

    // Kısa bloklarda (<= 30 dk) bazen canlı Wikipedia konusu öner
    if (
      slot.duration <= 35 &&
      shuffledWiki.length > 0 &&
      wikiCursor < shuffledWiki.length &&
      idx % 4 === 2
    ) {
      const topic = shuffledWiki[wikiCursor++];
      usedTitles.add(topic.title);
      if (needMoreFocus) assignedFocusMin += slot.duration;
      blocks.push(makeWikiBlock(slot, topic, idx));
      return;
    }

    // Katalogdan süre, zaman dilimi, öğün boşluğu, medya bütçesi ve günlük yenilik filtreli aktivite seç
    const kitchenAllowed =
      kitchenCountToday < 1 && minGapFromRanges(slot.start, slot.end, mealRanges) >= 120;

    const candidates = shuffledCatalog.filter((act) => {
      if (usedTitles.has(act.title)) return false;
      if (act.domain === 'kitchen' && !kitchenAllowed) return false;
      if (act.domain === 'media' && !canAddMediaToday) return false;
      if (!fitsSlotDuration(act, slot.duration)) return false;
      if (act.timePreference && !act.timePreference.includes(bucket)) return false;
      return true;
    });

    const freshCandidates = candidates.filter((act) => !recentSet.has(act.title.toLowerCase()));
    const durationMatchedAll = shuffledCatalog.filter(
      (act) =>
        !usedTitles.has(act.title) &&
        fitsSlotDuration(act, slot.duration) &&
        (act.domain !== 'kitchen' || kitchenAllowed) &&
        (act.domain !== 'media' || canAddMediaToday)
    );
    const fallbackCandidates =
      freshCandidates.length > 0
        ? freshCandidates
        : candidates.length > 0
        ? candidates
        : durationMatchedAll;

    const pool =
      fallbackCandidates.length > 0
        ? fallbackCandidates
        : shuffledCatalog.filter(
            (act) =>
              fitsSlotDuration(act, slot.duration) &&
              act.domain !== 'kitchen' &&
              act.domain !== 'media'
          );
    const safePool =
      pool.length > 0
        ? pool
        : shuffledCatalog.filter((act) => act.domain !== 'kitchen' && act.domain !== 'media');

    // Çeşitliliği artırmak için bir önceki blokla aynı domain olmamasını tercih et
    const prevDomain = blocks[blocks.length - 1]?.domain;
    const diversePool = safePool.filter((a) => a.domain !== prevDomain);
    const finalPool = diversePool.length > 0 ? diversePool : safePool;

    const chosen = pickFromArray(finalPool, idx * 7 + seedOffset + Math.floor(slot.start / 15));
    usedTitles.add(chosen.title);
    if (chosen.domain === 'kitchen') kitchenCountToday += 1;
    if (chosen.domain === 'media') assignedMediaMin += slot.duration;
    if (chosen.domain === 'learn_read' || chosen.domain === 'creative') {
      assignedFocusMin += slot.duration;
    }
    blocks.push(makeCatalogBlock(slot, chosen, idx));
  });

  if (blocks.length === 0 && startFromMin !== null) {
    blocks.push({
      id: 'ess-sleep',
      startTime: minutesToTime(startFromMin),
      endTime: minutesToTime(startFromMin + 25),
      durationMinutes: 25,
      kind: 'essential',
      domain: 'essential',
      title: 'Gece Kapanışı & Uyku Hazırlığı',
      description:
        'Telefonu yatak dışına bırak, dişlerini fırçala, odayı 5 dk havalandır ve yarın için bir bardak su hazırla.',
      meta: 'Temel Öz-Bakım • Uyku Kalkanı',
      points: 1,
      completed: false,
      sourceTag: 'Öğün & Öz-Bakım',
    });
  }

  // Tüm blokları uyanış saatinden uyku saatine göre (gece 12 sonrası en alta gelecek şekilde) sırala
  blocks.sort(
    (a, b) =>
      toWakeRelativeMinutes(a.startTime, profile.wakeTime) -
      toWakeRelativeMinutes(b.startTime, profile.wakeTime)
  );

  return blocks;
}

export function getAlternativeForBlock(
  block: ScheduleBlock,
  params: ScheduleBuildParams,
  attemptOffset: number
): ScheduleBlock {
  // Öğün / öz-bakım bloğuysa yeni ev yemeği fikri getir (dışarı restorandan eve dönüş dahil)
  if (block.kind === 'essential') {
    if (block.id.includes('breakfast')) {
      const idea = pickFromArray(MEAL_IDEAS.breakfast, attemptOffset + 2);
      return {
        ...block,
        domain: 'essential',
        title: 'Kahvaltı & Güne Beslenerek Başla',
        description: `Alternatif öneri: ${idea}`,
        meta: 'Temel Öz-Bakım • Öğün',
        externalUrl: undefined,
        sourceTag: 'Öğün & Öz-Bakım',
      };
    }
    if (block.id.includes('lunch')) {
      const idea = pickFromArray(MEAL_IDEAS.lunch, attemptOffset + 2);
      return {
        ...block,
        domain: 'essential',
        title: 'Öğle Yemeği & Kısa Ekran Molası',
        description: `Alternatif öneri: ${idea}`,
        meta: 'Temel Öz-Bakım • Öğün',
        externalUrl: undefined,
        sourceTag: 'Öğün & Öz-Bakım',
      };
    }
    if (block.id.includes('dinner')) {
      const idea = pickFromArray(MEAL_IDEAS.dinner, attemptOffset + 2);
      return {
        ...block,
        domain: 'essential',
        title: 'Akşam Yemeği (Ekransız Masa)',
        description: `Alternatif öneri: ${idea}`,
        meta: 'Temel Öz-Bakım • Öğün',
        externalUrl: undefined,
        sourceTag: 'Öğün & Öz-Bakım',
      };
    }
  }

  const slot: TimeWindow = {
    start: timeToMinutes(block.startTime),
    end: timeToMinutes(block.startTime) + block.durationMinutes,
    duration: block.durationMinutes,
  };
  const bucket = getTimeBucket(slot.start);
  const badWeather = params.weather?.isRainyOrBad ?? false;

  // Alternatif havuzu: yakındaki mekanlar + wiki + canlı diziler + katalog
  const options: ScheduleBlock[] = [];

  const radiusKm = params.profile.location.searchRadiusKm || 15;
  for (const p of params.nearbyPlaces) {
    if (bucket === 'night' || slot.start >= 20 * 60) continue;
    if (
      (p.category === 'Restoran & Yemek' || p.category === 'Kafe & Mola') &&
      slot.start >= 19 * 60 + 30
    ) {
      continue;
    }
    if (badWeather && !p.isIndoor) continue;
    if (!isPlaceAllowedForSlot(p, slot.duration, radiusKm)) continue;
    const b = makePlaceBlock(slot, p, attemptOffset);
    if (b.title !== block.title) options.push(b);
  }

  if (slot.duration <= 40) {
    for (const w of params.wikiTopics) {
      const b = makeWikiBlock(slot, w, attemptOffset);
      if (b.title !== block.title) options.push(b);
    }
  }

  if (slot.duration >= 30 && slot.duration <= 70) {
    for (const s of params.liveShows) {
      const b = makeLiveShowBlock(slot, s, attemptOffset);
      if (b.title !== block.title) options.push(b);
    }
  }

  for (const act of ALL_CATALOG_ACTIVITIES) {
    if (act.title === block.title) continue;
    if (!fitsSlotDuration(act, slot.duration)) continue;
    options.push(makeCatalogBlock(slot, act, attemptOffset));
  }

  if (options.length === 0) return block;
  const picked = pickFromArray(options, attemptOffset * 5 + Math.floor(Math.random() * options.length));
  return {
    ...picked,
    id: block.id,
    startTime: block.startTime,
    endTime: block.endTime,
    durationMinutes: block.durationMinutes,
    completed: block.completed,
  };
}

/**
 * Sürükle-bırak sıralaması sonrası sabit (fixed) blokları yerinde tutarak
 * diğer tüm aktivitelerin saatlerini yeni sıralamaya göre akışkan biçimde yeniden hesaplar.
 */
export function recalculateScheduleOrder(
  orderedBlocks: ScheduleBlock[],
  wakeTime: string
): ScheduleBlock[] {
  if (orderedBlocks.length === 0) return orderedBlocks;

  const fixedIntervals = orderedBlocks
    .filter((b) => b.kind === 'fixed')
    .map((b) => {
      const start = toWakeRelativeMinutes(b.startTime, wakeTime);
      let end = toWakeRelativeMinutes(b.endTime, wakeTime);
      if (end <= start) end = start + Math.max(15, b.durationMinutes || 30);
      return { id: b.id, start, end };
    })
    .sort((a, b) => a.start - b.start);

  const movableStarts = orderedBlocks
    .filter((b) => b.kind !== 'fixed')
    .map((b) => toWakeRelativeMinutes(b.startTime, wakeTime));

  let cursor =
    movableStarts.length > 0
      ? Math.min(...movableStarts)
      : timeToMinutes(wakeTime);

  const result: ScheduleBlock[] = [];

  for (const block of orderedBlocks) {
    if (block.kind === 'fixed') {
      const f = fixedIntervals.find((item) => item.id === block.id);
      if (f && cursor < f.end) {
        cursor = f.end;
      }
      result.push(block);
      continue;
    }

    const dur = Math.max(10, block.durationMinutes || 30);

    // Sabit bloklarla çakışmayı önle
    let placed = false;
    let safety = 0;
    while (!placed && safety < 20) {
      safety++;
      const overlapping = fixedIntervals.find(
        (f) => cursor < f.end && cursor + dur > f.start
      );
      if (overlapping) {
        cursor = overlapping.end;
      } else {
        placed = true;
      }
    }

    const startMin = cursor;
    const endMin = cursor + dur;
    cursor = endMin;

    result.push({
      ...block,
      startTime: minutesToTime(startMin),
      endTime: minutesToTime(endMin),
      durationMinutes: dur,
    });
  }

  return result.sort(
    (a, b) =>
      toWakeRelativeMinutes(a.startTime, wakeTime) -
      toWakeRelativeMinutes(b.startTime, wakeTime)
  );
}
