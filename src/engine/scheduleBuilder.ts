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
  const m = minuteOfDay % 1440;
  if (m < 11 * 60 + 30) return 'morning';
  if (m < 17 * 60 + 30) return 'midday';
  if (m < 21 * 60 + 30) return 'evening';
  return 'night';
}

function pickFromArray<T>(arr: T[], seed: number): T {
  return arr[((seed % arr.length) + arr.length) % arr.length];
}

export interface ScheduleBuildParams {
  profile: UserProfile;
  habitTarget: HabitTarget;
  weather: WeatherSnapshot | null;
  nearbyPlaces: NearbyPlace[];
  wikiTopics: WikiTopic[];
  liveShows: LiveShow[];
  seedOffset?: number;
}

function splitFreeSlots(windows: TimeWindow[]): TimeWindow[] {
  const slots: TimeWindow[] = [];
  for (const win of windows) {
    let cursor = win.start;
    let remaining = win.duration;
    while (remaining >= 10) {
      if (remaining <= 75) {
        slots.push({ start: cursor, end: cursor + remaining, duration: remaining });
        break;
      }
      // Büyük boşlukları çeşitli ritimlerde böl (45 dk, 60 dk, 90 dk vb.)
      const chunk = remaining > 160 ? 60 : remaining > 110 ? 55 : 45;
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
  } = params;

  const { windows, normalizedFixed } = computeFreeWindows(
    profile.wakeTime,
    profile.sleepTime,
    profile.fixedBlocks
  );

  let remainingWindows = [...windows];
  const blocks: ScheduleBlock[] = [];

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
    // Kahvaltı: ilk uygun pencerenin başında (25 dk)
    const firstWin = remainingWindows[0];
    if (firstWin && firstWin.duration >= 20) {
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
      remainingWindows = subtractRange(remainingWindows, bStart, bEnd);
    }

    // Öğle Yemeği: 11:30 - 14:30 arası boşluk ara
    const lunchWin = remainingWindows.find(
      (w) => w.start < 14 * 60 + 30 && w.end > 11 * 60 + 30 && w.duration >= 20
    );
    if (lunchWin) {
      const lStart = Math.max(lunchWin.start, 12 * 60);
      const maxEnd = Math.min(lunchWin.end, lStart + 40);
      const lEnd = maxEnd > lStart + 15 ? maxEnd : Math.min(lunchWin.end, lunchWin.start + 30);
      const actualStart = maxEnd > lStart + 15 ? lStart : lunchWin.start;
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
      remainingWindows = subtractRange(remainingWindows, actualStart, lEnd);
    }

    // Akşam Yemeği: 17:45 - 21:00 arası boşluk ara
    const dinnerWin = remainingWindows.find(
      (w) => w.start < 21 * 60 && w.end > 17 * 60 + 45 && w.duration >= 25
    );
    if (dinnerWin) {
      const dStart = Math.max(dinnerWin.start, 18 * 60 + 30);
      const candidateStart = dStart + 25 <= dinnerWin.end ? dStart : dinnerWin.start;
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
      remainingWindows = subtractRange(remainingWindows, candidateStart, dEnd);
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

  // 3. Kalan TÜM boş zaman pencerelerini 0 boşluk kalacak şekilde planla
  const slots = splitFreeSlots(remainingWindows);
  const usedTitles = new Set<string>();
  const usedPlaceIds = new Set<string>();
  let wikiCursor = 0;
  let showCursor = 0;

  slots.forEach((slot, idx) => {
    const bucket = getTimeBucket(slot.start);
    const badWeather = weather?.isRainyOrBad ?? false;
    const isNight = bucket === 'night';

    // Çeşitli kaynaklardan döngüsel ve akıllı seçim yap:
    // Her ~3. uygun gündüz/akşam bloğunda yakındaki gerçek mekan öner (hava uygunsa veya kapalı mekansa)
    const radiusKm = profile.location.searchRadiusKm || 15;
    const eligiblePlaces = nearbyPlaces.filter((p) => {
      if (usedPlaceIds.has(p.id)) return false;
      if (isNight) return false;
      if (badWeather && !p.isIndoor) return false;
      return isPlaceAllowedForSlot(p, slot.duration, radiusKm);
    });

    const wantLocalPlace =
      eligiblePlaces.length > 0 &&
      slot.duration >= 25 &&
      !isNight &&
      (idx % 3 === 1 || (slot.duration >= 50 && idx % 2 === 1));

    if (wantLocalPlace) {
      const chosen = pickFromArray(eligiblePlaces, idx + seedOffset);
      usedPlaceIds.add(chosen.id);
      blocks.push(makePlaceBlock(slot, chosen, idx));
      return;
    }

    // Kısa bloklarda (<= 30 dk) bazen canlı Wikipedia konusu öner
    if (
      slot.duration <= 35 &&
      wikiTopics.length > 0 &&
      wikiCursor < wikiTopics.length &&
      idx % 4 === 2
    ) {
      const topic = wikiTopics[wikiCursor++];
      usedTitles.add(topic.title);
      blocks.push(makeWikiBlock(slot, topic, idx));
      return;
    }

    // Akşam/gece 35-65 dk bloklarda bazen TVMaze canlı dizi öner
    if (
      (bucket === 'evening' || bucket === 'night') &&
      slot.duration >= 32 &&
      slot.duration <= 65 &&
      liveShows.length > 0 &&
      showCursor < liveShows.length &&
      idx % 5 === 3
    ) {
      const show = liveShows[showCursor++];
      usedTitles.add(show.title);
      blocks.push(makeLiveShowBlock(slot, show, idx));
      return;
    }

    // Katalogdan süre, zaman dilimi ve tekrarsızlık filtreli en iyi aktiviteyi seç
    const candidates = ALL_CATALOG_ACTIVITIES.filter((act) => {
      if (usedTitles.has(act.title)) return false;
      if (slot.duration < act.minMinutes - 5) return false;
      if (slot.duration > act.maxMinutes + 25 && act.maxMinutes < 45) return false;
      if (act.timePreference && !act.timePreference.includes(bucket)) return false;
      return true;
    });

    const fallbackCandidates =
      candidates.length > 0
        ? candidates
        : ALL_CATALOG_ACTIVITIES.filter((act) => !usedTitles.has(act.title));

    const pool = fallbackCandidates.length > 0 ? fallbackCandidates : ALL_CATALOG_ACTIVITIES;

    // Çeşitliliği artırmak için bir önceki blokla aynı domain olmamasını tercih et
    const prevDomain = blocks[blocks.length - 1]?.domain;
    const diversePool = pool.filter((a) => a.domain !== prevDomain);
    const finalPool = diversePool.length > 0 ? diversePool : pool;

    const chosen = pickFromArray(finalPool, idx * 7 + seedOffset + Math.floor(slot.start / 15));
    usedTitles.add(chosen.title);
    blocks.push(makeCatalogBlock(slot, chosen, idx));
  });

  // Tüm blokları saate göre sırala
  blocks.sort((a, b) => {
    const am = timeToMinutes(a.startTime);
    const bm = timeToMinutes(b.startTime);
    return am - bm;
  });

  return blocks;
}

export function getAlternativeForBlock(
  block: ScheduleBlock,
  params: ScheduleBuildParams,
  attemptOffset: number
): ScheduleBlock {
  // Öğün / öz-bakım bloğuysa yeni yemek fikri getir
  if (block.kind === 'essential') {
    if (block.id.includes('breakfast')) {
      const idea = pickFromArray(MEAL_IDEAS.breakfast, attemptOffset + 2);
      return {
        ...block,
        description: `Alternatif öneri: ${idea}`,
      };
    }
    if (block.id.includes('lunch')) {
      const idea = pickFromArray(MEAL_IDEAS.lunch, attemptOffset + 2);
      return {
        ...block,
        description: `Alternatif öneri: ${idea}`,
      };
    }
    if (block.id.includes('dinner')) {
      const idea = pickFromArray(MEAL_IDEAS.dinner, attemptOffset + 2);
      return {
        ...block,
        description: `Alternatif öneri: ${idea}`,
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
    if (bucket === 'night') continue;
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
    if (slot.duration < act.minMinutes - 5) continue;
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
