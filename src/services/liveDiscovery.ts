import type {
  LiveShow,
  LocationProfile,
  NearbyPlace,
  PlaceCategory,
  WeatherSnapshot,
  WikiTopic,
} from '../types';

export const POPULAR_TR_LOCATIONS: LocationProfile[] = [
  { cityLabel: 'Kadıköy, İstanbul', lat: 40.9901, lon: 29.0291, searchRadiusKm: 15 },
  { cityLabel: 'Beşiktaş, İstanbul', lat: 41.043, lon: 29.0094, searchRadiusKm: 15 },
  { cityLabel: 'Sapanca, Sakarya', lat: 40.6915, lon: 30.2673, searchRadiusKm: 25 },
  { cityLabel: 'Çankaya, Ankara', lat: 39.9042, lon: 32.8597, searchRadiusKm: 15 },
  { cityLabel: 'Konak, İzmir', lat: 38.4192, lon: 27.1287, searchRadiusKm: 15 },
  { cityLabel: 'Fethiye, Muğla', lat: 36.6512, lon: 29.1231, searchRadiusKm: 30 },
  { cityLabel: 'Abant / Bolu', lat: 40.6056, lon: 31.2782, searchRadiusKm: 40 },
  { cityLabel: 'Muratpaşa, Antalya', lat: 36.8841, lon: 30.7056, searchRadiusKm: 20 },
];

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export async function searchLocation(query: string): Promise<LocationProfile[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  // 1. Hızlı & rate-limit dostu Photon API
  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=default`,
      {},
      6000
    );
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            city?: string;
            state?: string;
            country?: string;
          };
        }>;
      };
      const items = (data.features ?? [])
        .map((f) => {
          const coords = f.geometry?.coordinates;
          const p = f.properties;
          if (!coords || !p?.name) return null;
          const parts = [p.name, p.city || p.state, p.country]
            .filter(Boolean)
            .filter((val, idx, arr) => arr.indexOf(val) === idx);
          return {
            cityLabel: parts.slice(0, 3).join(', '),
            lat: coords[1], // Photon: [lon, lat]
            lon: coords[0],
            searchRadiusKm: 15,
          } satisfies LocationProfile;
        })
        .filter((x): x is LocationProfile => x !== null);
      if (items.length > 0) return items;
    }
  } catch {
    // Nominatim fallback
  }

  // 2. Yedek: Nominatim
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&accept-language=tr`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
    }>;
    return data.map((item) => ({
      cityLabel: item.display_name.split(',').slice(0, 2).join(', ').trim(),
      lat: Number(item.lat),
      lon: Number(item.lon),
      searchRadiusKm: 15,
    }));
  } catch {
    return [];
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=tr`
    );
    if (!res.ok) return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    const data = (await res.json()) as {
      address?: {
        suburb?: string;
        town?: string;
        city_district?: string;
        city?: string;
        province?: string;
        state?: string;
      };
    };
    const addr = data.address;
    if (!addr) return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    const part1 = addr.suburb || addr.town || addr.city_district || '';
    const part2 = addr.city || addr.province || addr.state || '';
    const combined = [part1, part2].filter(Boolean).join(', ');
    return combined || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
  } catch {
    return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
  }
}

function describeWmoCode(code: number): { description: string; isRainyOrBad: boolean } {
  if (code === 0) return { description: 'Açık ve güneşli', isRainyOrBad: false };
  if (code <= 3) return { description: 'Parçalı bulutlu', isRainyOrBad: false };
  if (code === 45 || code === 48) return { description: 'Sisli', isRainyOrBad: false };
  if (code >= 51 && code <= 67) return { description: 'Yağmurlu', isRainyOrBad: true };
  if (code >= 71 && code <= 77) return { description: 'Karlı', isRainyOrBad: true };
  if (code >= 80 && code <= 86) return { description: 'Sağanak yağışlı', isRainyOrBad: true };
  if (code >= 95) return { description: 'Fırtınalı', isRainyOrBad: true };
  return { description: 'Değişken hava', isRainyOrBad: false };
}

export async function fetchWeather(lat: number, lon: number): Promise<WeatherSnapshot | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&timezone=auto`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: { temperature_2m: number; weather_code: number; is_day: number };
    };
    if (!data.current) return null;
    const { description, isRainyOrBad } = describeWmoCode(data.current.weather_code);
    return {
      temperature: Math.round(data.current.temperature_2m),
      weatherCode: data.current.weather_code,
      description,
      isRainyOrBad,
      isDay: data.current.is_day === 1,
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function mapPhotonTermToCategory(
  term: string,
  osmValue?: string,
  osmKey?: string
): { category: PlaceCategory; isIndoor: boolean } {
  if (term === 'göl' || term === 'şelale' || term === 'plaj' || osmValue === 'water' || osmValue === 'beach') {
    return { category: 'Göl & Su Kıyısı', isIndoor: false };
  }
  if (term === 'tabiat parkı' || term === 'kale' || term === 'orman' || osmKey === 'historic') {
    return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
  }
  if (term === 'market' || term === 'fırın' || osmValue === 'supermarket' || osmValue === 'bakery') {
    return { category: 'Market & Fırın', isIndoor: true };
  }
  if (term === 'kafe' || osmValue === 'cafe') return { category: 'Kafe & Mola', isIndoor: true };
  if (term === 'kütüphane' || osmValue === 'library') return { category: 'Kütüphane', isIndoor: true };
  if (term === 'müze' || osmValue === 'museum') return { category: 'Müze & Sanat', isIndoor: true };
  return { category: 'Park & Doğa', isIndoor: false };
}

async function clientPhotonFallback(
  lat: number,
  lon: number,
  maxMeters: number
): Promise<NearbyPlace[]> {
  const nearTerms = ['park', 'market', 'fırın', 'kafe', 'kütüphane', 'müze'];
  const farTerms = maxMeters >= 4000 ? ['göl', 'tabiat parkı', 'şelale', 'plaj', 'kale'] : [];
  const terms = [...nearTerms, ...farTerms];

  const batches = await Promise.all(
    terms.map(async (term) => {
      try {
        const res = await fetchWithTimeout(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&lat=${lat}&lon=${lon}&limit=10&lang=default`,
          {},
          5500
        );
        if (!res.ok) return [];
        const data = (await res.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: { osm_id?: number; name?: string; osm_key?: string; osm_value?: string };
          }>;
        };
        const out: NearbyPlace[] = [];
        for (const f of data.features ?? []) {
          const coords = f.geometry?.coordinates;
          const name = f.properties?.name?.trim();
          if (!coords || !name) continue;
          const pLon = coords[0];
          const pLat = coords[1];
          const dist = haversineMeters(lat, lon, pLat, pLon);
          if (dist > maxMeters) continue;
          const { category, isIndoor } = mapPhotonTermToCategory(
            term,
            f.properties?.osm_value,
            f.properties?.osm_key
          );
          out.push({
            id: `ph-${f.properties?.osm_id ?? name}-${dist}`,
            name,
            category,
            lat: pLat,
            lon: pLon,
            distanceMeters: dist,
            isIndoor,
            source: 'osm',
            isDayTrip: dist >= 5000,
          });
        }
        return out;
      } catch {
        return [];
      }
    })
  );

  // Türkçe Wikipedia GeoSearch
  let wikiPlaces: NearbyPlace[] = [];
  try {
    const gsRadius = Math.min(Math.max(maxMeters, 500), 10000);
    const wRes = await fetchWithTimeout(
      `https://tr.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=${gsRadius}&gslimit=20&format=json&origin=*`,
      {},
      5000
    );
    if (wRes.ok) {
      const wData = (await wRes.json()) as {
        query?: {
          geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }>;
        };
      };
      wikiPlaces = (wData.query?.geosearch ?? []).map((item) => {
        const lower = item.title.toLowerCase();
        let category: PlaceCategory = 'Tarih & Doğa Kaçamağı';
        let isIndoor = false;
        if (lower.includes('göl') || lower.includes('plaj') || lower.includes('şelale')) {
          category = 'Göl & Su Kıyısı';
        } else if (lower.includes('müze') || lower.includes('galeri') || lower.includes('saray')) {
          category = 'Müze & Sanat';
          isIndoor = true;
        } else if (lower.includes('kütüphane')) {
          category = 'Kütüphane';
          isIndoor = true;
        } else if (lower.includes('park') || lower.includes('koru') || lower.includes('bahçe')) {
          category = 'Park & Doğa';
        }
        const dist = Math.round(item.dist);
        return {
          id: `wk-${item.pageid}`,
          name: item.title,
          category,
          lat: item.lat,
          lon: item.lon,
          distanceMeters: dist,
          isIndoor,
          source: 'osm' as const,
          isDayTrip: dist >= 5000,
        };
      });
    }
  } catch {
    // yoksay
  }

  const seen = new Set<string>();
  const nearList: NearbyPlace[] = [];
  const farList: NearbyPlace[] = [];

  for (const item of [...batches.flat(), ...wikiPlaces]) {
    const key = item.name.toLowerCase();
    if (seen.has(key) || item.distanceMeters > maxMeters) continue;
    seen.add(key);
    if (item.distanceMeters <= 2500) nearList.push(item);
    else farList.push(item);
  }

  nearList.sort((a, b) => a.distanceMeters - b.distanceMeters);
  farList.sort((a, b) => a.distanceMeters - b.distanceMeters);

  return [...nearList.slice(0, 25), ...farList.slice(0, 25)].sort(
    (a, b) => a.distanceMeters - b.distanceMeters
  );
}

interface CacheEntry {
  places: NearbyPlace[];
  source: 'google' | 'hybrid';
  googleEnabled: boolean;
  timestamp: number;
}

const placesCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export async function fetchNearbyPlaces(
  lat: number,
  lon: number,
  radiusKm = 15,
  forceRefresh = false,
  queryFilter = ''
): Promise<{ places: NearbyPlace[]; source: 'google' | 'hybrid'; googleEnabled: boolean }> {
  const clampedKm = Math.max(0.5, Math.min(100, radiusKm));
  const maxMeters = Math.round(clampedKm * 1000);
  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${clampedKm}_${queryFilter.trim().toLowerCase()}`;

  if (!forceRefresh) {
    const cached = placesCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS && cached.places.length > 0) {
      return {
        places: cached.places,
        source: cached.source,
        googleEnabled: cached.googleEnabled,
      };
    }
  }

  // 1. Vercel Serverless /api/places endpoint'ini dene
  try {
    const qParam = queryFilter.trim() ? `&q=${encodeURIComponent(queryFilter.trim())}` : '';
    const res = await fetchWithTimeout(
      `/api/places?lat=${lat}&lon=${lon}&radiusKm=${clampedKm}${qParam}`,
      {},
      9000
    );
    if (res.ok) {
      const json = (await res.json()) as {
        source?: 'google' | 'hybrid';
        googleEnabled?: boolean;
        places?: NearbyPlace[];
      };
      if (Array.isArray(json.places) && json.places.length > 0) {
        const entry: CacheEntry = {
          places: json.places,
          source: json.source ?? 'hybrid',
          googleEnabled: Boolean(json.googleEnabled),
          timestamp: Date.now(),
        };
        placesCache.set(cacheKey, entry);
        return {
          places: entry.places,
          source: entry.source,
          googleEnabled: entry.googleEnabled,
        };
      }
    }
  } catch {
    // Yerel dev server veya timeout durumunda istemci hibrit fallback'e geç
  }

  // 2. İstemci Hibrit Fallback (Photon + Wikipedia GeoSearch)
  const fallbackPlaces = await clientPhotonFallback(lat, lon, maxMeters);
  if (fallbackPlaces.length > 0) {
    placesCache.set(cacheKey, {
      places: fallbackPlaces,
      source: 'hybrid',
      googleEnabled: false,
      timestamp: Date.now(),
    });
  }

  return {
    places: fallbackPlaces,
    source: 'hybrid',
    googleEnabled: false,
  };
}

export async function fetchWikipediaTopics(count = 5): Promise<WikiTopic[]> {
  const requests = Array.from({ length: count }, async () => {
    try {
      const res = await fetchWithTimeout(
        'https://tr.wikipedia.org/api/rest_v1/page/random/summary',
        {},
        6000
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!data.title || !data.extract || data.extract.length < 40) return null;
      return {
        title: data.title,
        extract: data.extract.slice(0, 170) + (data.extract.length > 170 ? '...' : ''),
        url:
          data.content_urls?.desktop?.page ||
          `https://tr.wikipedia.org/wiki/${encodeURIComponent(data.title)}`,
      } satisfies WikiTopic;
    } catch {
      return null;
    }
  });

  const results = await Promise.all(requests);
  return results.filter((item): item is WikiTopic => item !== null);
}

export async function fetchLiveTVShows(): Promise<LiveShow[]> {
  try {
    const page = Math.floor(Math.random() * 8);
    const res = await fetchWithTimeout(`https://api.tvmaze.com/shows?page=${page}`, {}, 7000);
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      name: string;
      genres: string[];
      averageRuntime?: number;
      runtime?: number;
      rating?: { average: number | null };
      url: string;
    }>;

    const quality = data.filter((s) => s.name && (s.rating?.average ?? 0) >= 7.8);

    const shuffled = quality.sort(() => Math.random() - 0.5).slice(0, 15);
    return shuffled.map((s) => ({
      title: s.name,
      genres: s.genres.slice(0, 3),
      runtime: s.averageRuntime || s.runtime || 45,
      rating: s.rating?.average ?? null,
      url: s.url,
    }));
  } catch {
    return [];
  }
}

export function getGoogleMapsPlaceUrl(place: NearbyPlace): string {
  if (place.googleMapsUri) return place.googleMapsUri;
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
}

export function getGoogleMapsEmbedUrl(
  lat: number,
  lon: number,
  label?: string,
  radiusKm = 15
): string {
  const zoom =
    radiusKm <= 1 ? 15 : radiusKm <= 5 ? 13 : radiusKm <= 20 ? 11 : radiusKm <= 50 ? 10 : 9;
  if (label) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(label)}@${lat},${lon}&z=15&hl=tr&output=embed`;
  }
  return `https://maps.google.com/maps?q=${lat},${lon}&z=${zoom}&hl=tr&output=embed`;
}
