import type {
  LiveShow,
  LocationProfile,
  NearbyPlace,
  PlaceCategory,
  WeatherSnapshot,
  WikiTopic,
} from '../types';

export const POPULAR_TR_LOCATIONS: LocationProfile[] = [
  { cityLabel: 'Kadıköy, İstanbul', lat: 40.9901, lon: 29.0291 },
  { cityLabel: 'Beşiktaş, İstanbul', lat: 41.043, lon: 29.0094 },
  { cityLabel: 'Çankaya, Ankara', lat: 39.9042, lon: 32.8597 },
  { cityLabel: 'Konak, İzmir', lat: 38.4192, lon: 27.1287 },
  { cityLabel: 'Nilüfer, Bursa', lat: 40.2116, lon: 28.9437 },
  { cityLabel: 'Muratpaşa, Antalya', lat: 36.8841, lon: 30.7056 },
];

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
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
  if (tags.amenity === 'library') return { category: 'Kütüphane', isIndoor: true };
  if (tags.amenity === 'cafe') return { category: 'Kafe & Mola', isIndoor: true };
  if (tags.tourism === 'museum' || tags.tourism === 'gallery' || tags.amenity === 'arts_centre' || tags.amenity === 'theatre' || tags.amenity === 'cinema') {
    return { category: 'Müze & Sanat', isIndoor: true };
  }
  if (tags.tourism === 'viewpoint') return { category: 'Manzara', isIndoor: false };
  if (tags.leisure === 'sports_centre' || tags.leisure === 'fitness_centre') {
    return { category: 'Spor & Hareket', isIndoor: true };
  }
  return { category: 'Park & Doğa', isIndoor: false };
}

export async function fetchNearbyPlaces(lat: number, lon: number): Promise<NearbyPlace[]> {
  const query = `
    [out:json][timeout:10];
    (
      node(around:3200,${lat},${lon})["name"]["leisure"~"^(park|garden|sports_centre|fitness_centre)$"];
      way(around:3200,${lat},${lon})["name"]["leisure"~"^(park|garden)$"];
      node(around:3200,${lat},${lon})["name"]["amenity"~"^(library|cafe|arts_centre|cinema|theatre)$"];
      node(around:3200,${lat},${lon})["name"]["tourism"~"^(museum|gallery|viewpoint)$"];
    );
    out center 45;
  `;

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
        9000
      );
      if (!res.ok) continue;

      const data = (await res.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };

      const seenNames = new Set<string>();
      const places: NearbyPlace[] = [];

      for (const el of data.elements ?? []) {
        const name = el.tags?.name?.trim();
        if (!name) continue;
        const normalized = name.toLowerCase();
        if (seenNames.has(normalized)) continue;

        const pLat = el.lat ?? el.center?.lat;
        const pLon = el.lon ?? el.center?.lon;
        if (typeof pLat !== 'number' || typeof pLon !== 'number') continue;

        seenNames.add(normalized);
        const { category, isIndoor } = mapOsmTagsToCategory(el.tags ?? {});
        const distanceMeters = haversineMeters(lat, lon, pLat, pLon);

        places.push({
          id: `osm-${el.id}`,
          name,
          category,
          lat: pLat,
          lon: pLon,
          distanceMeters,
          isIndoor,
        });
      }

      places.sort((a, b) => a.distanceMeters - b.distanceMeters);
      return places.slice(0, 40);
    } catch {
      // yedek Overpass sunucusunu dene
    }
  }

  return [];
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
        url: data.content_urls?.desktop?.page || `https://tr.wikipedia.org/wiki/${encodeURIComponent(data.title)}`,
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

    const quality = data.filter(
      (s) => s.name && (s.rating?.average ?? 0) >= 7.8
    );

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
  return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`;
}
