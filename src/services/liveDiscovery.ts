import { TURKEY_NATURE_GEMS } from '../data/turkeyNatureGems';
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

const FORBIDDEN_KEYWORDS = [
  'istasyon',
  'metro',
  'tramvay',
  'marmaray',
  'stadyum',
  'stadı',
  'arena',
  'lisesi',
  'ilkokul',
  'ortaokul',
  'üniversite',
  'fakülte',
  'hastane',
  'mezarlık',
  'otogar',
  'havalimanı',
  'garaj',
  'durağı',
  'durak',
  'kavşak',
  'otopark',
  'belediye',
  'kaymakam',
  'valilik',
  'emniyet',
  'sokak',
  'caddesi',
  'bulvarı',
  'apartman',
  'sitesi',
  'spor kulübü',
];

const WIKI_ALLOW_KEYWORDS = [
  'göl',
  'şelale',
  'kanyon',
  'tabiat park',
  'milli park',
  'plaj',
  'koy',
  'kale',
  'antik',
  'müze',
  'saray',
  'kasr',
  'köşk',
  'kütüphane',
  'koru',
  'arboretum',
  'mağara',
  'yayla',
  'kaplıca',
];

function isForbiddenName(name: string): boolean {
  const lower = name.toLowerCase();
  if (lower.length < 3) return true;
  return FORBIDDEN_KEYWORDS.some((kw) => lower.includes(kw));
}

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

function makePhotonBbox(lat: number, lon: number, km: number): string {
  const dLat = km / 111.32;
  const dLon = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  return `${(lon - dLon).toFixed(4)},${(lat - dLat).toFixed(4)},${(lon + dLon).toFixed(4)},${(lat + dLat).toFixed(4)}`;
}

export async function searchLocation(query: string): Promise<LocationProfile[]> {
  const q = query.trim();
  if (q.length < 2) return [];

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
            lat: coords[1],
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

function balanceByCategory(all: NearbyPlace[], maxTotal = 60): NearbyPlace[] {
  const byCat = new Map<string, NearbyPlace[]>();
  const seen = new Set<string>();

  for (const p of all) {
    const key = p.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const list = byCat.get(p.category) ?? [];
    list.push(p);
    byCat.set(p.category, list);
  }

  for (const [, list] of byCat) {
    list.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }

  const result: NearbyPlace[] = [];
  const categories = Array.from(byCat.keys());
  let round = 0;
  while (result.length < maxTotal) {
    let added = false;
    for (const cat of categories) {
      const list = byCat.get(cat)!;
      if (round < list.length && result.length < maxTotal) {
        result.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
    round += 1;
  }

  result.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return result;
}

async function clientPhotonFallback(
  lat: number,
  lon: number,
  radiusKm: number
): Promise<NearbyPlace[]> {
  const maxMeters = Math.round(radiusKm * 1000);
  const nearKm = Math.min(radiusKm, 3.5);
  const nearBbox = makePhotonBbox(lat, lon, nearKm);
  const farBbox = makePhotonBbox(lat, lon, radiusKm);

  const specs: Array<{
    q: string;
    osmTag: string;
    bbox: string;
    category: PlaceCategory;
    isIndoor: boolean;
    limit: number;
  }> = [
    { q: 'cafe', osmTag: 'amenity:cafe', bbox: nearBbox, category: 'Kafe & Mola', isIndoor: true, limit: 10 },
    { q: 'kahve', osmTag: 'amenity:cafe', bbox: nearBbox, category: 'Kafe & Mola', isIndoor: true, limit: 8 },
    { q: 'market', osmTag: 'shop:supermarket', bbox: nearBbox, category: 'Market & Fırın', isIndoor: true, limit: 8 },
    { q: 'migros', osmTag: 'shop:supermarket', bbox: nearBbox, category: 'Market & Fırın', isIndoor: true, limit: 6 },
    { q: 'fırın', osmTag: 'shop:bakery', bbox: nearBbox, category: 'Market & Fırın', isIndoor: true, limit: 8 },
    { q: 'park', osmTag: 'leisure:park', bbox: nearBbox, category: 'Park & Doğa', isIndoor: false, limit: 10 },
    { q: 'kütüphane', osmTag: 'amenity:library', bbox: nearBbox, category: 'Kütüphane', isIndoor: true, limit: 8 },
    { q: 'kitap', osmTag: 'shop:books', bbox: nearBbox, category: 'Kitapçı & Kültür', isIndoor: true, limit: 8 },
    { q: 'müze', osmTag: 'tourism:museum', bbox: farBbox, category: 'Müze & Sanat', isIndoor: true, limit: 8 },
  ];

  if (radiusKm >= 4) {
    specs.push(
      { q: 'tabiat', osmTag: 'leisure:nature_reserve', bbox: farBbox, category: 'Tarih & Doğa Kaçamağı', isIndoor: false, limit: 10 },
      { q: 'kale', osmTag: 'historic:castle', bbox: farBbox, category: 'Tarih & Doğa Kaçamağı', isIndoor: false, limit: 8 },
      { q: 'plaj', osmTag: 'natural:beach', bbox: farBbox, category: 'Göl & Su Kıyısı', isIndoor: false, limit: 10 },
      { q: 'göl', osmTag: 'natural:water', bbox: farBbox, category: 'Göl & Su Kıyısı', isIndoor: false, limit: 10 }
    );
  }

  const photonBatches = await Promise.all(
    specs.map(async (spec) => {
      try {
        const res = await fetchWithTimeout(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(spec.q)}&bbox=${spec.bbox}&osm_tag=${encodeURIComponent(spec.osmTag)}&limit=${spec.limit}&lang=default`,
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
        const [expKey, expVal] = spec.osmTag.split(':');
        const out: NearbyPlace[] = [];
        for (const f of data.features ?? []) {
          const coords = f.geometry?.coordinates;
          const name = f.properties?.name?.trim();
          if (!coords || !name || isForbiddenName(name)) continue;
          if (f.properties?.osm_key !== expKey || f.properties?.osm_value !== expVal) continue;
          const pLon = coords[0];
          const pLat = coords[1];
          const dist = haversineMeters(lat, lon, pLat, pLon);
          if (dist > maxMeters) continue;
          out.push({
            id: `ph-${f.properties?.osm_id ?? name}-${dist}`,
            name,
            category: spec.category,
            lat: pLat,
            lon: pLon,
            distanceMeters: dist,
            isIndoor: spec.isIndoor,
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

  let wikiPlaces: NearbyPlace[] = [];
  try {
    const gsRadius = Math.min(Math.max(maxMeters, 500), 10000);
    const wRes = await fetchWithTimeout(
      `https://tr.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=${gsRadius}&gslimit=25&format=json&origin=*`,
      {},
      5000
    );
    if (wRes.ok) {
      const wData = (await wRes.json()) as {
        query?: {
          geosearch?: Array<{ pageid: number; title: string; lat: number; lon: number; dist: number }>;
        };
      };
      for (const item of wData.query?.geosearch ?? []) {
        const lower = item.title.toLowerCase();
        if (isForbiddenName(item.title)) continue;
        if (!WIKI_ALLOW_KEYWORDS.some((kw) => lower.includes(kw))) continue;

        let category: PlaceCategory = 'Tarih & Doğa Kaçamağı';
        let isIndoor = false;
        if (lower.includes('göl') || lower.includes('plaj') || lower.includes('şelale') || lower.includes('koy')) {
          category = 'Göl & Su Kıyısı';
        } else if (lower.includes('müze') || lower.includes('saray') || lower.includes('kasr') || lower.includes('köşk')) {
          category = 'Müze & Sanat';
          isIndoor = true;
        } else if (lower.includes('kütüphane')) {
          category = 'Kütüphane';
          isIndoor = true;
        } else if (lower.includes('park') || lower.includes('koru') || lower.includes('arboretum')) {
          category = 'Park & Doğa';
        }
        const dist = Math.round(item.dist);
        if (dist > maxMeters) continue;

        wikiPlaces.push({
          id: `wk-${item.pageid}`,
          name: item.title,
          category,
          lat: item.lat,
          lon: item.lon,
          distanceMeters: dist,
          isIndoor,
          source: 'osm',
          isDayTrip: dist >= 5000,
        });
      }
    }
  } catch {
    // yoksay
  }

  const gemPlaces: NearbyPlace[] = TURKEY_NATURE_GEMS.map((g) => {
    const dist = haversineMeters(lat, lon, g.lat, g.lon);
    return {
      id: g.id,
      name: g.name,
      category: g.category,
      lat: g.lat,
      lon: g.lon,
      distanceMeters: dist,
      isIndoor: false,
      source: 'osm' as const,
      isDayTrip: dist >= 5000,
    };
  }).filter((p) => p.distanceMeters <= maxMeters);

  return balanceByCategory([...gemPlaces, ...photonBatches.flat(), ...wikiPlaces], 60);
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
    // yerel fallback
  }

  const fallbackPlaces = await clientPhotonFallback(lat, lon, clampedKm);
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

function getZoomForRadius(radiusKm: number): number {
  if (radiusKm <= 1) return 15;
  if (radiusKm <= 3) return 14;
  if (radiusKm <= 10) return 12;
  if (radiusKm <= 30) return 11;
  if (radiusKm <= 60) return 10;
  return 9;
}

export function getGoogleMapsSearchEmbedUrl(
  lat: number,
  lon: number,
  searchQuery: string,
  radiusKm = 15
): string {
  const zoom = getZoomForRadius(radiusKm);
  return `https://maps.google.com/maps?q=${encodeURIComponent(searchQuery)}&ll=${lat},${lon}&z=${zoom}&hl=tr&output=embed`;
}

export function getGoogleMapsSearchExternalUrl(
  lat: number,
  lon: number,
  searchQuery: string,
  radiusKm = 15
): string {
  const zoom = getZoomForRadius(radiusKm);
  return `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}/@${lat},${lon},${zoom}z`;
}
