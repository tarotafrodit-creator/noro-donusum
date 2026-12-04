// Vercel Serverless Function: Opsiyonel Google Maps Places API (New) proxy
// GOOGLE_MAPS_API_KEY env değişkeni tanımlı değilse { enabled: false, places: [] } döner.

interface GooglePlaceResult {
  id?: string;
  displayName?: { text?: string };
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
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

function mapGoogleTypes(types: string[] = []): { category: string; isIndoor: boolean } {
  if (types.includes('supermarket') || types.includes('grocery_store') || types.includes('bakery')) {
    return { category: 'Market & Fırın', isIndoor: true };
  }
  if (types.includes('book_store')) {
    return { category: 'Kitapçı & Kültür', isIndoor: true };
  }
  if (types.includes('library')) {
    return { category: 'Kütüphane', isIndoor: true };
  }
  if (types.includes('cafe') || types.includes('coffee_shop')) {
    return { category: 'Kafe & Mola', isIndoor: true };
  }
  if (types.includes('museum') || types.includes('art_gallery')) {
    return { category: 'Müze & Sanat', isIndoor: true };
  }
  if (types.includes('marina') || types.includes('lake') || types.includes('beach')) {
    return { category: 'Göl & Su Kıyısı', isIndoor: false };
  }
  if (types.includes('historical_landmark') || types.includes('tourist_attraction')) {
    return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
  }
  if (types.includes('hiking_area') || types.includes('national_park') || types.includes('park')) {
    return { category: 'Park & Doğa', isIndoor: false };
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
    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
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

export default async function handler(req: any, res: any) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    res.status(200).json({ enabled: false, places: [] });
    return;
  }

  const lat = Number(req.query?.lat);
  const lon = Number(req.query?.lon);
  const radiusKm = Number(req.query?.radiusKm) || 15;

  if (Number.isNaN(lat) || Number.isNaN(lon)) {
    res.status(400).json({ enabled: true, error: 'Invalid coordinates', places: [] });
    return;
  }

  const radiusMeters = Math.round(radiusKm * 1000);
  const nearMeters = Math.min(radiusMeters, 2500);

  const requests: Promise<GooglePlaceResult[]>[] = [
    queryGoogleNearby(apiKey, lat, lon, nearMeters, [
      'park',
      'supermarket',
      'bakery',
      'book_store',
      'cafe',
      'library',
    ]),
  ];

  if (radiusMeters >= 4000) {
    requests.push(
      queryGoogleNearby(apiKey, lat, lon, Math.min(radiusMeters, 50000), [
        'national_park',
        'tourist_attraction',
        'museum',
        'hiking_area',
        'marina',
        'historical_landmark',
      ])
    );
  }

  const batches = await Promise.all(requests);
  const merged = batches.flat();
  const seen = new Set<string>();
  const places: Array<{
    id: string;
    name: string;
    category: string;
    lat: number;
    lon: number;
    distanceMeters: number;
    isIndoor: boolean;
    rating?: number;
    userRatingsTotal?: number;
    source: 'google';
    googleMapsUri?: string;
    isDayTrip: boolean;
  }> = [];

  for (const p of merged) {
    const name = p.displayName?.text?.trim();
    const pLat = p.location?.latitude;
    const pLon = p.location?.longitude;
    if (!name || typeof pLat !== 'number' || typeof pLon !== 'number') continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const dist = haversineMeters(lat, lon, pLat, pLon);
    if (dist > radiusMeters) continue;

    const { category, isIndoor } = mapGoogleTypes(p.types);
    places.push({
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

  places.sort((a, b) => a.distanceMeters - b.distanceMeters);
  res.status(200).json({ enabled: true, places: places.slice(0, 50) });
}
