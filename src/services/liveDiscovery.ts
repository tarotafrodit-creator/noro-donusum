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
  { cityLabel: 'Çankaya, Ankara', lat: 39.9042, lon: 32.8597, searchRadiusKm: 15 },
  { cityLabel: 'Konak, İzmir', lat: 38.4192, lon: 27.1287, searchRadiusKm: 15 },
  { cityLabel: 'Nilüfer, Bursa', lat: 40.2116, lon: 28.9437, searchRadiusKm: 15 },
  { cityLabel: 'Muratpaşa, Antalya', lat: 36.8841, lon: 30.7056, searchRadiusKm: 15 },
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

function mapOsmTagsToCategory(tags: Record<string, string>): {
  category: PlaceCategory;
  isIndoor: boolean;
} {
  if (tags.natural === 'water' || tags.natural === 'beach' || tags.waterway === 'waterfall') {
    return { category: 'Göl & Su Kıyısı', isIndoor: false };
  }
  if (
    tags.historic === 'castle' ||
    tags.historic === 'ruins' ||
    tags.historic === 'archaeological_site' ||
    tags.leisure === 'nature_reserve' ||
    tags.boundary === 'national_park' ||
    tags.natural === 'peak' ||
    tags.natural === 'wood'
  ) {
    return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
  }
  if (
    tags.shop === 'supermarket' ||
    tags.shop === 'convenience' ||
    tags.shop === 'bakery' ||
    tags.shop === 'greengrocer'
  ) {
    return { category: 'Market & Fırın', isIndoor: true };
  }
  if (tags.shop === 'books') {
    return { category: 'Kitapçı & Kültür', isIndoor: true };
  }
  if (tags.amenity === 'library') return { category: 'Kütüphane', isIndoor: true };
  if (tags.amenity === 'cafe') return { category: 'Kafe & Mola', isIndoor: true };
  if (
    tags.tourism === 'museum' ||
    tags.tourism === 'gallery' ||
    tags.amenity === 'arts_centre' ||
    tags.amenity === 'theatre' ||
    tags.amenity === 'cinema'
  ) {
    return { category: 'Müze & Sanat', isIndoor: true };
  }
  if (tags.tourism === 'viewpoint') return { category: 'Manzara', isIndoor: false };
  if (tags.leisure === 'sports_centre' || tags.leisure === 'fitness_centre') {
    return { category: 'Spor & Hareket', isIndoor: true };
  }
  return { category: 'Park & Doğa', isIndoor: false };
}

interface OverpassResponse {
  elements?: Array<{
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }>;
}

async function runOverpassQuery(query: string): Promise<OverpassResponse['elements']> {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: `data=${encodeURIComponent(query)}`,
        },
        9500
      );
      if (!res.ok) continue;
      const data = (await res.json()) as OverpassResponse;
      if (data.elements) return data.elements;
    } catch {
      // yedek sunucuyu dene
    }
  }
  return [];
}

function parseOsmElements(
  elements: NonNullable<OverpassResponse['elements']>,
  lat: number,
  lon: number,
  maxDistanceMeters: number,
  limit: number
): NearbyPlace[] {
  const seen = new Set<string>();
  const out: NearbyPlace[] = [];

  for (const el of elements) {
    const name = el.tags?.name?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;

    const pLat = el.lat ?? el.center?.lat;
    const pLon = el.lon ?? el.center?.lon;
    if (typeof pLat !== 'number' || typeof pLon !== 'number') continue;

    const distanceMeters = haversineMeters(lat, lon, pLat, pLon);
    if (distanceMeters > maxDistanceMeters) continue;

    seen.add(key);
    const { category, isIndoor } = mapOsmTagsToCategory(el.tags ?? {});
    out.push({
      id: `osm-${el.id}`,
      name,
      category,
      lat: pLat,
      lon: pLon,
      distanceMeters,
      isIndoor,
      source: 'osm',
      isDayTrip: distanceMeters >= 5000,
    });
  }

  out.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return out.slice(0, limit);
}

export async function fetchNearbyPlaces(
  lat: number,
  lon: number,
  radiusKm = 15
): Promise<{ places: NearbyPlace[]; source: 'google' | 'osm' }> {
  const clampedKm = Math.max(0.5, Math.min(100, radiusKm));
  const maxMeters = Math.round(clampedKm * 1000);

  // 1. Varsa Vercel Google Maps Places API Proxy'yi dene
  try {
    const proxyRes = await fetchWithTimeout(
      `/api/google-places?lat=${lat}&lon=${lon}&radiusKm=${clampedKm}`,
      {},
      3500
    );
    if (proxyRes.ok) {
      const json = (await proxyRes.json()) as {
        enabled?: boolean;
        places?: NearbyPlace[];
      };
      if (json.enabled && Array.isArray(json.places) && json.places.length > 0) {
        return { places: json.places, source: 'google' };
      }
    }
  } catch {
    // Google proxy erişilemez veya anahtar yoksa sorunsuz OSM motoruna geç
  }

  // 2. İki katmanlı OpenStreetMap Overpass sorgusu
  const nearMeters = Math.min(maxMeters, 2500);
  const nearQuery = `
    [out:json][timeout:9];
    (
      node(around:${nearMeters},${lat},${lon})["name"]["leisure"~"^(park|garden|sports_centre|fitness_centre)$"];
      way(around:${nearMeters},${lat},${lon})["name"]["leisure"~"^(park|garden)$"];
      node(around:${nearMeters},${lat},${lon})["name"]["amenity"~"^(library|cafe|arts_centre|cinema|theatre)$"];
      node(around:${nearMeters},${lat},${lon})["name"]["shop"~"^(supermarket|convenience|bakery|books|greengrocer)$"];
      node(around:${nearMeters},${lat},${lon})["name"]["tourism"~"^(museum|gallery|viewpoint)$"];
    );
    out center 40;
  `;

  const farPromise =
    maxMeters >= 4000
      ? runOverpassQuery(`
          [out:json][timeout:10];
          (
            node(around:${maxMeters},${lat},${lon})["name"]["natural"~"^(water|beach|peak|wood)$"];
            way(around:${maxMeters},${lat},${lon})["name"]["natural"~"^(water|wood)$"];
            node(around:${maxMeters},${lat},${lon})["name"]["waterway"="waterfall"];
            node(around:${maxMeters},${lat},${lon})["name"]["leisure"="nature_reserve"];
            way(around:${maxMeters},${lat},${lon})["name"]["leisure"="nature_reserve"];
            way(around:${maxMeters},${lat},${lon})["name"]["boundary"="national_park"];
            node(around:${maxMeters},${lat},${lon})["name"]["historic"~"^(castle|ruins|archaeological_site)$"];
            node(around:${maxMeters},${lat},${lon})["name"]["tourism"~"^(viewpoint|museum)$"];
          );
          out center 40;
        `)
      : Promise.resolve([]);

  const [nearEls, farEls] = await Promise.all([
    runOverpassQuery(nearQuery),
    farPromise,
  ]);

  const nearPlaces = parseOsmElements(nearEls ?? [], lat, lon, nearMeters, 25);
  const farPlaces = parseOsmElements(farEls ?? [], lat, lon, maxMeters, 25).filter(
    (p) => p.distanceMeters >= 2000
  );

  // Yinelenen isimleri birleştirirken temizle
  const seen = new Set<string>();
  const combined: NearbyPlace[] = [];
  for (const p of [...nearPlaces, ...farPlaces]) {
    const key = p.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(p);
  }

  combined.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return { places: combined.slice(0, 50), source: 'osm' };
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
