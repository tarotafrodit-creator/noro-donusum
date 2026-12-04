// Vercel Serverless Function: Hibrit Google Maps + Photon + Wikipedia GeoSearch + Hafif Overpass Mekan Motoru
// Sıfır harici npm bağımlılığı ile çalışır.

interface GooglePlaceResult {
  id?: string;
  displayName?: { text?: string };
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

interface UnifiedPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  distanceMeters: number;
  isIndoor: boolean;
  rating?: number;
  userRatingsTotal?: number;
  source: 'google' | 'osm';
  googleMapsUri?: string;
  isDayTrip: boolean;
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

async function fetchTimeout(url: string, options: RequestInit = {}, ms = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function mapGoogleTypes(types: string[] = []): { category: string; isIndoor: boolean } {
  if (types.includes('supermarket') || types.includes('grocery_store') || types.includes('bakery')) {
    return { category: 'Market & Fırın', isIndoor: true };
  }
  if (types.includes('book_store')) return { category: 'Kitapçı & Kültür', isIndoor: true };
  if (types.includes('library')) return { category: 'Kütüphane', isIndoor: true };
  if (types.includes('cafe') || types.includes('coffee_shop')) return { category: 'Kafe & Mola', isIndoor: true };
  if (types.includes('museum') || types.includes('art_gallery')) return { category: 'Müze & Sanat', isIndoor: true };
  if (types.includes('marina') || types.includes('lake') || types.includes('beach')) {
    return { category: 'Göl & Su Kıyısı', isIndoor: false };
  }
  if (types.includes('historical_landmark') || types.includes('tourist_attraction')) {
    return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
  }
  return { category: 'Park & Doğa', isIndoor: false };
}

async function queryGoogleNearby(
  apiKey: string,
  lat: number,
  lon: number,
  radiusMeters: number,
  includedTypes: string[]
): Promise<GooglePlaceResult[]> {
  try {
    const res = await fetchTimeout('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.location,places.types,places.rating,places.userRatingCount,places.googleMapsUri',
      },
      body: JSON.stringify({
        includedTypes,
        maxResultCount: 20,
        languageCode: 'tr',
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lon },
            radius: Math.min(Math.max(radiusMeters, 200), 50000),
          },
        },
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { places?: GooglePlaceResult[] };
    return data.places ?? [];
  } catch {
    return [];
  }
}

async function queryGoogleText(
  apiKey: string,
  lat: number,
  lon: number,
  radiusMeters: number,
  textQuery: string
): Promise<GooglePlaceResult[]> {
  try {
    const res = await fetchTimeout('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.location,places.types,places.rating,places.userRatingCount,places.googleMapsUri',
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount: 15,
        languageCode: 'tr',
        locationBias: {
          circle: {
            center: { latitude: lat, longitude: lon },
            radius: Math.min(Math.max(radiusMeters, 500), 50000),
          },
        },
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { places?: GooglePlaceResult[] };
    return data.places ?? [];
  } catch {
    return [];
  }
}

function mapPhotonTermToCategory(
  term: string,
  osmValue?: string,
  osmKey?: string
): { category: string; isIndoor: boolean } {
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

async function fetchPhotonTerm(
  term: string,
  lat: number,
  lon: number,
  maxMeters: number
): Promise<UnifiedPlace[]> {
  try {
    const res = await fetchTimeout(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&lat=${lat}&lon=${lon}&limit=12&lang=default`,
      { headers: { 'User-Agent': 'NoroDonusum/2.0' } },
      5500
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          osm_id?: number;
          name?: string;
          osm_key?: string;
          osm_value?: string;
        };
      }>;
    };

    const out: UnifiedPlace[] = [];
    for (const f of data.features ?? []) {
      const coords = f.geometry?.coordinates;
      const name = f.properties?.name?.trim();
      if (!coords || !name) continue;
      // Photon: [lon, lat]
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
}

async function fetchWikiGeoPlaces(
  lat: number,
  lon: number,
  maxMeters: number
): Promise<UnifiedPlace[]> {
  try {
    const gsRadius = Math.min(Math.max(maxMeters, 500), 10000);
    const res = await fetchTimeout(
      `https://tr.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=${gsRadius}&gslimit=25&format=json&origin=*`,
      {},
      5000
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        geosearch?: Array<{
          pageid: number;
          title: string;
          lat: number;
          lon: number;
          dist: number;
        }>;
      };
    };

    return (data.query?.geosearch ?? []).map((item) => {
      const lower = item.title.toLowerCase();
      let category = 'Tarih & Doğa Kaçamağı';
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
  } catch {
    return [];
  }
}

async function fetchLightOverpassNear(
  lat: number,
  lon: number,
  nearMeters: number
): Promise<UnifiedPlace[]> {
  const query = `
    [out:json][timeout:6];
    (
      node(around:${nearMeters},${lat},${lon})["name"]["shop"~"^(supermarket|convenience|bakery|books)$"];
      node(around:${nearMeters},${lat},${lon})["name"]["leisure"="park"];
      node(around:${nearMeters},${lat},${lon})["name"]["amenity"~"^(cafe|library)$"];
    );
    out 25;
  `;
  const mirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];

  for (const endpoint of mirrors) {
    try {
      const res = await fetchTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: `data=${encodeURIComponent(query)}`,
        },
        4500
      );
      if (!res.ok) continue;
      const data = (await res.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          tags?: Record<string, string>;
        }>;
      };
      const out: UnifiedPlace[] = [];
      for (const el of data.elements ?? []) {
        const name = el.tags?.name?.trim();
        if (!name || typeof el.lat !== 'number' || typeof el.lon !== 'number') continue;
        const dist = haversineMeters(lat, lon, el.lat, el.lon);
        const tags = el.tags ?? {};
        let category = 'Park & Doğa';
        let isIndoor = false;
        if (tags.shop === 'books') {
          category = 'Kitapçı & Kültür';
          isIndoor = true;
        } else if (tags.shop) {
          category = 'Market & Fırın';
          isIndoor = true;
        } else if (tags.amenity === 'cafe') {
          category = 'Kafe & Mola';
          isIndoor = true;
        } else if (tags.amenity === 'library') {
          category = 'Kütüphane';
          isIndoor = true;
        }
        out.push({
          id: `ov-${el.id}`,
          name,
          category,
          lat: el.lat,
          lon: el.lon,
          distanceMeters: dist,
          isIndoor,
          source: 'osm',
          isDayTrip: dist >= 5000,
        });
      }
      if (out.length > 0) return out;
    } catch {
      // sıradaki mirror
    }
  }
  return [];
}

export default async function handler(req: any, res: any) {
  const lat = Number(req.query?.lat);
  const lon = Number(req.query?.lon);
  const radiusKm = Math.max(0.5, Math.min(100, Number(req.query?.radiusKm) || 15));
  const customQuery = typeof req.query?.q === 'string' ? req.query.q.trim() : '';

  if (Number.isNaN(lat) || Number.isNaN(lon)) {
    res.status(400).json({ error: 'Invalid coordinates', places: [] });
    return;
  }

  const maxMeters = Math.round(radiusKm * 1000);
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  // Katman 1: Resmi Google Maps Places API (New)
  if (apiKey) {
    const nearMeters = Math.min(maxMeters, 2500);
    const reqs: Promise<GooglePlaceResult[]>[] = [
      queryGoogleNearby(apiKey, lat, lon, nearMeters, [
        'park',
        'supermarket',
        'bakery',
        'book_store',
        'cafe',
        'library',
      ]),
    ];

    if (maxMeters >= 4000) {
      reqs.push(
        queryGoogleNearby(apiKey, lat, lon, Math.min(maxMeters, 50000), [
          'national_park',
          'tourist_attraction',
          'museum',
          'hiking_area',
          'marina',
          'historical_landmark',
        ])
      );
      reqs.push(
        queryGoogleText(
          apiKey,
          lat,
          lon,
          Math.min(maxMeters, 50000),
          customQuery || 'göl şelale tabiat parkı plaj kale'
        )
      );
    } else if (customQuery) {
      reqs.push(queryGoogleText(apiKey, lat, lon, maxMeters, customQuery));
    }

    const batches = await Promise.all(reqs);
    const merged = batches.flat();
    const seen = new Set<string>();
    const googlePlaces: UnifiedPlace[] = [];

    for (const p of merged) {
      const name = p.displayName?.text?.trim();
      const pLat = p.location?.latitude;
      const pLon = p.location?.longitude;
      if (!name || typeof pLat !== 'number' || typeof pLon !== 'number') continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      const dist = haversineMeters(lat, lon, pLat, pLon);
      if (dist > maxMeters) continue;
      seen.add(key);

      const { category, isIndoor } = mapGoogleTypes(p.types);
      googlePlaces.push({
        id: `g-${p.id ?? key}`,
        name,
        category,
        lat: pLat,
        lon: pLon,
        distanceMeters: dist,
        isIndoor,
        rating: p.rating,
        userRatingsTotal: p.userRatingCount,
        source: 'google',
        googleMapsUri: p.googleMapsUri,
        isDayTrip: dist >= 5000,
      });
    }

    if (googlePlaces.length > 0) {
      googlePlaces.sort((a, b) => a.distanceMeters - b.distanceMeters);
      res.status(200).json({
        source: 'google',
        googleEnabled: true,
        places: googlePlaces.slice(0, 50),
      });
      return;
    }
  }

  // Katman 2: Ücretsiz Kaya Gibi Hibrit Motor (Photon + Wikipedia GeoSearch + Hafif Overpass)
  const nearMeters = Math.min(maxMeters, 2500);
  const nearTerms = customQuery
    ? [customQuery, 'market', 'park', 'kafe']
    : ['park', 'market', 'fırın', 'kafe', 'kütüphane', 'müze'];

  const farTerms =
    maxMeters >= 4000
      ? customQuery
        ? [customQuery, 'göl', 'tabiat parkı']
        : ['göl', 'tabiat parkı', 'şelale', 'plaj', 'kale', 'orman']
      : [];

  const [nearPhotonBatches, farPhotonBatches, wikiPlaces, overpassNear] = await Promise.all([
    Promise.all(nearTerms.map((t) => fetchPhotonTerm(t, lat, lon, maxMeters))),
    Promise.all(farTerms.map((t) => fetchPhotonTerm(t, lat, lon, maxMeters))),
    fetchWikiGeoPlaces(lat, lon, maxMeters),
    fetchLightOverpassNear(lat, lon, nearMeters),
  ]);

  const allRaw = [
    ...overpassNear,
    ...nearPhotonBatches.flat(),
    ...wikiPlaces,
    ...farPhotonBatches.flat(),
  ];

  const seen = new Set<string>();
  const nearList: UnifiedPlace[] = [];
  const farList: UnifiedPlace[] = [];

  for (const item of allRaw) {
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    if (item.distanceMeters > maxMeters) continue;
    seen.add(key);

    if (item.distanceMeters <= 2500) {
      nearList.push(item);
    } else {
      farList.push(item);
    }
  }

  nearList.sort((a, b) => a.distanceMeters - b.distanceMeters);
  farList.sort((a, b) => a.distanceMeters - b.distanceMeters);

  const combined = [...nearList.slice(0, 25), ...farList.slice(0, 25)].sort(
    (a, b) => a.distanceMeters - b.distanceMeters
  );

  res.status(200).json({
    source: 'hybrid',
    googleEnabled: false,
    places: combined,
  });
}
