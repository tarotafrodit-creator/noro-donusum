// Vercel Serverless Function: Tasarruflu Google Places API (New) [Fotoğrafsız, Yıldız Puanlı] + TomTom Yedek + Açık Harita
// Sıfır harici npm bağımlılığı.

interface GooglePlaceResult {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

interface TomTomPoiResult {
  id?: string;
  dist?: number;
  score?: number;
  poi?: {
    name?: string;
    categories?: string[];
    categorySet?: Array<{ id?: number }>;
  };
  address?: {
    freeformAddress?: string;
    streetName?: string;
    municipalitySubdivision?: string;
    municipality?: string;
  };
  position?: {
    lat?: number;
    lon?: number;
  };
}

interface UnifiedPlace {
  id: string;
  name: string;
  category: string;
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
  isDayTrip: boolean;
}

const serverCache = new Map<
  string,
  {
    source: 'google' | 'tomtom' | 'hybrid';
    providerLabel: string;
    places: UnifiedPlace[];
    timestamp: number;
  }
>();
const SERVER_CACHE_TTL_MS = 30 * 60 * 1000;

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

const NATURE_GEMS: Array<{
  id: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
}> = [
  { id: 'ng-sapanca', name: 'Sapanca Gölü', category: 'Göl & Su Kıyısı', lat: 40.7167, lon: 30.25 },
  { id: 'ng-belgrad', name: 'Belgrad Ormanı', category: 'Park & Doğa', lat: 41.1869, lon: 28.9722 },
  { id: 'ng-polonez', name: 'Polonezköy Tabiat Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 41.1142, lon: 29.2111 },
  { id: 'ng-aydos', name: 'Aydos Ormanı ve Göleti', category: 'Göl & Su Kıyısı', lat: 40.9286, lon: 29.2564 },
  { id: 'ng-omerli', name: 'Ömerli Baraj Gölü Çevresi', category: 'Göl & Su Kıyısı', lat: 41.0558, lon: 29.3653 },
  { id: 'ng-sile', name: 'Şile Ayazma Plajı ve Feneri', category: 'Göl & Su Kıyısı', lat: 41.1786, lon: 29.6131 },
  { id: 'ng-agva', name: 'Ağva Göksu Nehri ve Sahili', category: 'Göl & Su Kıyısı', lat: 41.1353, lon: 29.845 },
  { id: 'ng-riva', name: 'Riva Sahili ve Kalesi', category: 'Göl & Su Kıyısı', lat: 41.2244, lon: 29.2183 },
  { id: 'ng-arboretum', name: 'Atatürk Arboretumu', category: 'Park & Doğa', lat: 41.1764, lon: 28.9844 },
  { id: 'ng-emirgan', name: 'Emirgan Korusu', category: 'Park & Doğa', lat: 41.1086, lon: 29.0519 },
  { id: 'ng-buyukada', name: 'Büyükada Aya Yorgi ve Çamlık', category: 'Tarih & Doğa Kaçamağı', lat: 40.8586, lon: 29.1211 },
  { id: 'ng-heybeli', name: 'Heybeliada Değirmenburnu Tabiat Parkı', category: 'Park & Doğa', lat: 40.8789, lon: 29.0914 },
  { id: 'ng-ormanya', name: 'Ormanya Doğal Yaşam Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 40.7136, lon: 30.0897 },
  { id: 'ng-ballikayalar', name: 'Ballıkayalar Kanyonu Tabiat Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 40.8303, lon: 29.5142 },
  { id: 'ng-yuvacik', name: 'Yuvacık Barajı ve Dere Vadisi', category: 'Göl & Su Kıyısı', lat: 40.6625, lon: 29.9722 },
  { id: 'ng-masukiye', name: 'Maşukiye Şelaleleri ve Kartepe Eteği', category: 'Göl & Su Kıyısı', lat: 40.7019, lon: 30.145 },
  { id: 'ng-iznik', name: 'İznik Gölü Sahili', category: 'Göl & Su Kıyısı', lat: 40.4314, lon: 29.7133 },
  { id: 'ng-uluabat', name: 'Uluabat Gölü ve Gölyazı Yarımadası', category: 'Göl & Su Kıyısı', lat: 40.1672, lon: 28.6819 },
  { id: 'ng-uludag', name: 'Uludağ Milli Parkı (Sarıalan)', category: 'Tarih & Doğa Kaçamağı', lat: 40.1328, lon: 29.1103 },
  { id: 'ng-suuctu', name: 'Suuçtu Şelalesi Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 39.8878, lon: 28.3814 },
  { id: 'ng-manyas', name: 'Kuşcenneti Milli Parkı (Manyas Gölü)', category: 'Göl & Su Kıyısı', lat: 40.2372, lon: 28.0369 },
  { id: 'ng-igneada', name: 'İğneada Longoz Ormanları Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 41.8389, lon: 27.9772 },
  { id: 'ng-erikli', name: 'Erikli Şelalesi (Teşvikiye)', category: 'Göl & Su Kıyısı', lat: 40.5792, lon: 29.0764 },
  { id: 'ng-sudusen', name: 'Sudüşen Şelalesi (Termal)', category: 'Göl & Su Kıyısı', lat: 40.5625, lon: 29.1311 },
  { id: 'ng-buyukcekmece', name: 'Büyükçekmece Gölü Sahili', category: 'Göl & Su Kıyısı', lat: 41.0231, lon: 28.5736 },
  { id: 'ng-kilyos', name: 'Kilyos Sahili', category: 'Göl & Su Kıyısı', lat: 41.2489, lon: 29.0369 },
  { id: 'ng-durusu', name: 'Terkos (Durusu) Gölü', category: 'Göl & Su Kıyısı', lat: 41.3186, lon: 28.5833 },
  { id: 'ng-abant', name: 'Abant Gölü Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 40.6056, lon: 31.2783 },
  { id: 'ng-yedigoller', name: 'Yedigöller Milli Parkı', category: 'Göl & Su Kıyısı', lat: 40.9419, lon: 31.7458 },
  { id: 'ng-golcuk-bolu', name: 'Gölcük Tabiat Parkı (Bolu)', category: 'Göl & Su Kıyısı', lat: 40.6542, lon: 31.6242 },
  { id: 'ng-eymir', name: 'Eymir Gölü', category: 'Göl & Su Kıyısı', lat: 39.8256, lon: 32.8303 },
  { id: 'ng-mogan', name: 'Mogan Gölü (Gölbaşı)', category: 'Göl & Su Kıyısı', lat: 39.7764, lon: 32.7931 },
  { id: 'ng-soguksu', name: 'Soğuksu Milli Parkı (Kızılcahamam)', category: 'Tarih & Doğa Kaçamağı', lat: 40.4614, lon: 32.6331 },
  { id: 'ng-karagol-ank', name: 'Karagöl Tabiat Parkı (Çubuk)', category: 'Göl & Su Kıyısı', lat: 40.4094, lon: 32.9125 },
  { id: 'ng-tuzgolu', name: 'Tuz Gölü (Şereflikoçhisar Kıyısı)', category: 'Göl & Su Kıyısı', lat: 38.9436, lon: 33.4314 },
  { id: 'ng-beysehir', name: 'Beyşehir Gölü Milli Parkı', category: 'Göl & Su Kıyısı', lat: 37.6744, lon: 31.7167 },
  { id: 'ng-ihlara', name: 'Ihlara Vadisi', category: 'Tarih & Doğa Kaçamağı', lat: 38.2508, lon: 34.3039 },
  { id: 'ng-goreme', name: 'Göreme Açık Hava Müzesi ve Vadiler', category: 'Tarih & Doğa Kaçamağı', lat: 38.6403, lon: 34.8453 },
  { id: 'ng-musaozu', name: 'Musaözü Tabiat Parkı ve Göleti', category: 'Göl & Su Kıyısı', lat: 39.6967, lon: 30.3267 },
  { id: 'ng-sazova', name: 'Sazova Bilim Kültür ve Sanat Parkı', category: 'Park & Doğa', lat: 39.7606, lon: 30.4717 },
  { id: 'ng-salda', name: 'Salda Gölü Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 37.5472, lon: 29.6694 },
  { id: 'ng-egirdir', name: 'Eğirdir Gölü ve Yeşilada', category: 'Göl & Su Kıyısı', lat: 37.8758, lon: 30.8506 },
  { id: 'ng-kovada', name: 'Kovada Gölü Milli Parkı', category: 'Göl & Su Kıyısı', lat: 37.6431, lon: 30.8706 },
  { id: 'ng-bafa', name: 'Bafa Gölü Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 37.4983, lon: 27.4608 },
  { id: 'ng-koycegiz', name: 'Köyceğiz Gölü Kordonu', category: 'Göl & Su Kıyısı', lat: 36.9578, lon: 28.6939 },
  { id: 'ng-oludeniz', name: 'Ölüdeniz Lagünü ve Kıdrak Koyu', category: 'Göl & Su Kıyısı', lat: 36.5494, lon: 29.1156 },
  { id: 'ng-saklikent', name: 'Saklıkent Kanyonu Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 36.4719, lon: 29.4036 },
  { id: 'ng-yuvarlakcay', name: 'Yuvarlakçay Kanyonu', category: 'Göl & Su Kıyısı', lat: 36.9358, lon: 28.7989 },
  { id: 'ng-azmak', name: 'Akyaka Azmak Nehri', category: 'Göl & Su Kıyısı', lat: 37.0531, lon: 28.3272 },
  { id: 'ng-dilek', name: 'Dilek Yarımadası Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 37.685, lon: 27.1536 },
  { id: 'ng-spil', name: 'Spil Dağı Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 38.5567, lon: 27.4342 },
  { id: 'ng-karagol-izmir', name: 'Karagöl Tabiat Parkı (Yamanlar)', category: 'Göl & Su Kıyısı', lat: 38.5564, lon: 27.2136 },
  { id: 'ng-kazdagi', name: 'Kazdağları (Hasanboğuldu ve Sütüven Şelalesi)', category: 'Göl & Su Kıyısı', lat: 39.635, lon: 26.9242 },
  { id: 'ng-duden', name: 'Düden Şelalesi (Yukarı Düden)', category: 'Göl & Su Kıyısı', lat: 36.9639, lon: 30.7267 },
  { id: 'ng-kursunlu', name: 'Kurşunlu Şelalesi Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 37.0031, lon: 30.8211 },
  { id: 'ng-manavgat', name: 'Manavgat Şelalesi', category: 'Göl & Su Kıyısı', lat: 36.8133, lon: 31.4547 },
  { id: 'ng-koprulu', name: 'Köprülü Kanyon Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 37.1917, lon: 31.1806 },
  { id: 'ng-kaputas', name: 'Kaputaş Plajı', category: 'Göl & Su Kıyısı', lat: 36.2292, lon: 29.4486 },
  { id: 'ng-uzungol', name: 'Uzungöl Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 40.6194, lon: 40.2956 },
  { id: 'ng-borcka', name: 'Borçka Karagöl Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 41.3878, lon: 41.8528 },
  { id: 'ng-sumela', name: 'Altındere Vadisi ve Sümela', category: 'Tarih & Doğa Kaçamağı', lat: 40.6903, lon: 39.6583 },
  { id: 'ng-tortum', name: 'Tortum Şelalesi ve Gölü', category: 'Göl & Su Kıyısı', lat: 40.66, lon: 41.6625 },
  { id: 'ng-cildir', name: 'Çıldır Gölü', category: 'Göl & Su Kıyısı', lat: 41.045, lon: 43.255 },
  { id: 'ng-vangolu', name: 'Van Gölü (Edremit / Akdamar Kıyısı)', category: 'Göl & Su Kıyısı', lat: 38.3408, lon: 43.0372 },
  { id: 'ng-nemrut-bitlis', name: 'Nemrut Krater Gölü (Bitlis)', category: 'Göl & Su Kıyısı', lat: 38.6219, lon: 42.2408 },
];

function isForbiddenName(name: string): boolean {
  const lower = name.toLowerCase();
  if (lower.length < 3) return true;
  return FORBIDDEN_KEYWORDS.some((kw) => lower.includes(kw));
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

async function fetchTimeout(url: string, options: RequestInit = {}, ms = 7000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ==========================================
// KATMAN 1: GOOGLE PLACES API (NEW) - FOTOĞRAFSIZ & TASARRUFLU
// ==========================================
function mapGoogleTypes(
  types: string[] = [],
  name = '',
  requestedCat = 'all'
): { category: string; isIndoor: boolean } {
  const lower = name.toLowerCase();
  if (
    lower.includes('baraj') ||
    lower.includes('gölet') ||
    lower.includes('göl') ||
    lower.includes('şelale') ||
    lower.includes('plaj') ||
    lower.includes('koy') ||
    types.includes('marina') ||
    types.includes('beach')
  ) {
    return { category: 'Göl & Su Kıyısı', isIndoor: false };
  }
  if (
    lower.includes('mesire') ||
    lower.includes('piknik') ||
    lower.includes('orman') ||
    lower.includes('koru') ||
    lower.includes('park') ||
    types.includes('park')
  ) {
    return { category: 'Park & Doğa', isIndoor: false };
  }
  if (types.includes('cafe') || types.includes('coffee_shop') || types.includes('tea_house')) {
    return { category: 'Kafe & Mola', isIndoor: true };
  }
  if (types.includes('restaurant') || types.includes('meal_takeaway')) {
    return { category: 'Restoran & Yemek', isIndoor: true };
  }
  if (types.includes('supermarket') || types.includes('grocery_store') || types.includes('bakery')) {
    return { category: 'Market & Fırın', isIndoor: true };
  }
  if (types.includes('book_store')) return { category: 'Kitapçı & Kültür', isIndoor: true };
  if (types.includes('library')) return { category: 'Kütüphane', isIndoor: true };
  if (types.includes('museum') || types.includes('art_gallery')) return { category: 'Müze & Sanat', isIndoor: true };
  if (types.includes('sports_complex') || types.includes('gym') || types.includes('swimming_pool') || types.includes('fitness_center')) {
    return { category: 'Spor & Hareket', isIndoor: true };
  }
  if (
    types.includes('historical_landmark') ||
    types.includes('national_park') ||
    types.includes('hiking_area') ||
    types.includes('tourist_attraction')
  ) {
    if (requestedCat === 'park') return { category: 'Park & Doğa', isIndoor: false };
    return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
  }

  // Belirli bir kategori arandıysa tür belirsiz olsa bile o kategoriye eşle
  if (requestedCat === 'lake_beach') return { category: 'Göl & Su Kıyısı', isIndoor: false };
  if (requestedCat === 'park') return { category: 'Park & Doğa', isIndoor: false };
  if (requestedCat === 'cafe') return { category: 'Kafe & Mola', isIndoor: true };
  if (requestedCat === 'library') return { category: 'Kütüphane', isIndoor: true };
  if (requestedCat === 'sport') return { category: 'Spor & Hareket', isIndoor: true };
  if (requestedCat === 'market') return { category: 'Market & Fırın', isIndoor: true };
  if (requestedCat === 'restaurant') return { category: 'Restoran & Yemek', isIndoor: true };

  return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
}

const GOOGLE_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.googleMapsUri';

async function callGoogleNearby(
  apiKey: string,
  lat: number,
  lon: number,
  radiusMeters: number,
  includedTypes: string[],
  rankPreference: 'POPULARITY' | 'DISTANCE'
): Promise<{ ok: boolean; status: number; places: GooglePlaceResult[]; errText?: string }> {
  try {
    const res = await fetchTimeout('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GOOGLE_FIELD_MASK,
      },
      body: JSON.stringify({
        includedTypes,
        maxResultCount: 20,
        rankPreference,
        languageCode: 'tr',
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lon },
            radius: Math.min(Math.max(radiusMeters, 500), 50000),
          },
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, status: res.status, places: [], errText };
    }
    const data = (await res.json()) as { places?: GooglePlaceResult[] };
    return { ok: true, status: 200, places: data.places ?? [] };
  } catch (e) {
    return { ok: false, status: 500, places: [], errText: String(e) };
  }
}

async function callGoogleText(
  apiKey: string,
  lat: number,
  lon: number,
  radiusMeters: number,
  textQuery: string
): Promise<{ ok: boolean; status: number; places: GooglePlaceResult[] }> {
  try {
    const res = await fetchTimeout('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GOOGLE_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount: 20,
        languageCode: 'tr',
        locationBias: {
          circle: {
            center: { latitude: lat, longitude: lon },
            radius: Math.min(Math.max(radiusMeters, 500), 50000),
          },
        },
      }),
    });
    if (!res.ok) return { ok: false, status: res.status, places: [] };
    const data = (await res.json()) as { places?: GooglePlaceResult[] };
    return { ok: true, status: 200, places: data.places ?? [] };
  } catch {
    return { ok: false, status: 500, places: [] };
  }
}

async function fetchGooglePlaces(
  apiKey: string,
  lat: number,
  lon: number,
  radiusKm: number,
  customQuery: string,
  category = 'all'
): Promise<{ ok: boolean; places: UnifiedPlace[]; errorDetail?: string }> {
  const maxMeters = Math.round(radiusKm * 1000);
  const googleRadius = Math.min(Math.max(maxMeters, 500), 50000);

  let requests: Promise<{ ok: boolean; status: number; places: GooglePlaceResult[]; errText?: string }>[] = [];

  if (customQuery) {
    requests = [callGoogleText(apiKey, lat, lon, googleRadius, customQuery)];
  } else if (category === 'lake_beach') {
    requests = [
      callGoogleText(apiKey, lat, lon, googleRadius, 'göl'),
      callGoogleText(apiKey, lat, lon, googleRadius, 'baraj'),
      callGoogleText(apiKey, lat, lon, googleRadius, 'şelale'),
    ];
  } else if (category === 'park') {
    requests = [
      callGoogleText(apiKey, lat, lon, googleRadius, 'park mesire alanı tabiat parkı piknik alanı'),
      callGoogleNearby(apiKey, lat, lon, googleRadius, ['park', 'national_park', 'hiking_area'], 'POPULARITY'),
    ];
  } else if (category === 'cafe') {
    requests = [
      callGoogleNearby(apiKey, lat, lon, googleRadius, ['cafe', 'coffee_shop', 'tea_house'], 'POPULARITY'),
    ];
  } else if (category === 'restaurant') {
    requests = [
      callGoogleNearby(apiKey, lat, lon, googleRadius, ['restaurant'], 'POPULARITY'),
    ];
  } else if (category === 'market') {
    requests = [
      callGoogleNearby(apiKey, lat, lon, Math.min(googleRadius, 5000), ['supermarket', 'grocery_store', 'bakery'], 'DISTANCE'),
    ];
  } else if (category === 'library') {
    requests = [
      callGoogleNearby(apiKey, lat, lon, googleRadius, ['library', 'book_store'], 'POPULARITY'),
    ];
  } else if (category === 'culture') {
    requests = [
      callGoogleNearby(apiKey, lat, lon, googleRadius, ['museum', 'art_gallery', 'historical_landmark', 'tourist_attraction'], 'POPULARITY'),
    ];
  } else if (category === 'sport') {
    requests = [
      callGoogleNearby(apiKey, lat, lon, googleRadius, ['gym', 'sports_complex', 'swimming_pool', 'fitness_center'], 'POPULARITY'),
    ];
  } else {
    // category === 'all': 3 dengeli çağrı (restoran+kafe, park+müze+tarih, göl/baraj veya yakın market)
    requests = [
      callGoogleNearby(
        apiKey,
        lat,
        lon,
        googleRadius,
        ['restaurant', 'cafe', 'coffee_shop'],
        'POPULARITY'
      ),
      callGoogleNearby(
        apiKey,
        lat,
        lon,
        googleRadius,
        ['park', 'national_park', 'hiking_area', 'museum', 'historical_landmark', 'tourist_attraction'],
        'POPULARITY'
      ),
      radiusKm >= 4
        ? callGoogleText(apiKey, lat, lon, googleRadius, 'baraj')
        : callGoogleNearby(
            apiKey,
            lat,
            lon,
            googleRadius,
            ['supermarket', 'bakery', 'cafe', 'library'],
            'DISTANCE'
          ),
    ];
  }

  const responses = await Promise.all(requests);
  const allOk = responses.some((r) => r.ok);
  if (!allOk) {
    return {
      ok: false,
      places: [],
      errorDetail: responses[0]?.errText || `HTTP ${responses[0]?.status}`,
    };
  }

  const merged = responses.flatMap((r) => r.places);
  const out: UnifiedPlace[] = [];
  const seen = new Set<string>();

  for (const p of merged) {
    const name = p.displayName?.text?.trim();
    const pLat = p.location?.latitude;
    const pLon = p.location?.longitude;
    if (!name || typeof pLat !== 'number' || typeof pLon !== 'number') continue;
    if (isForbiddenName(name)) continue;

    const key = name.toLowerCase();
    if (seen.has(key)) continue;

    const dist = haversineMeters(lat, lon, pLat, pLon);
    if (dist > maxMeters) continue;

    seen.add(key);
    const { category: mappedCat, isIndoor } = mapGoogleTypes(p.types ?? [], name, category);
    const rating = typeof p.rating === 'number' ? p.rating : undefined;
    const reviews = typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined;
    const qualityScore = (rating ?? 3.5) * Math.log10((reviews ?? 0) + 10);

    out.push({
      id: `g-${p.id ?? key}`,
      name,
      category: mappedCat,
      lat: pLat,
      lon: pLon,
      distanceMeters: dist,
      isIndoor,
      address: p.formattedAddress,
      rating,
      userRatingsTotal: reviews,
      score: qualityScore,
      source: 'google',
      mapUrl: p.googleMapsUri,
      isDayTrip: dist >= 5000,
    });
  }

  return { ok: out.length > 0, places: out };
}

// ==========================================
// KATMAN 2: TOMTOM YEDEK MOTORU
// ==========================================
function mapTomTomCategory(
  poi?: TomTomPoiResult['poi']
): { category: string; isIndoor: boolean } | null {
  const catIds = (poi?.categorySet ?? []).map((c) => c.id);
  const cats = (poi?.categories ?? []).join(' ').toLowerCase();
  const nameLower = (poi?.name ?? '').toLowerCase();

  if (
    catIds.includes(9376) ||
    cats.includes('café') ||
    cats.includes('cafe') ||
    cats.includes('coffee') ||
    cats.includes('tea house') ||
    nameLower.includes('kahve') ||
    nameLower.includes('cafe') ||
    nameLower.includes('kafe')
  ) {
    return { category: 'Kafe & Mola', isIndoor: true };
  }
  if (
    nameLower.includes('göl') ||
    nameLower.includes('gölet') ||
    nameLower.includes('şelale') ||
    nameLower.includes('plaj') ||
    nameLower.includes('baraj') ||
    catIds.includes(9357) ||
    cats.includes('beach') ||
    cats.includes('lake') ||
    cats.includes('waterfall')
  ) {
    return { category: 'Göl & Su Kıyısı', isIndoor: false };
  }
  if (
    catIds.includes(7317) ||
    cats.includes('museum') ||
    cats.includes('gallery') ||
    cats.includes('theater') ||
    cats.includes('cinema') ||
    nameLower.includes('müze') ||
    nameLower.includes('sanat')
  ) {
    return { category: 'Müze & Sanat', isIndoor: true };
  }
  if (catIds.includes(9913) || cats.includes('library') || nameLower.includes('kütüphane')) {
    return { category: 'Kütüphane', isIndoor: true };
  }
  if (cats.includes('book') || nameLower.includes('kitap') || nameLower.includes('kitabevi')) {
    return { category: 'Kitapçı & Kültür', isIndoor: true };
  }
  if (catIds.includes(7320) || cats.includes('sport') || cats.includes('fitness') || cats.includes('gym')) {
    return { category: 'Spor & Hareket', isIndoor: true };
  }
  if (
    catIds.includes(9362) ||
    cats.includes('park') ||
    cats.includes('garden') ||
    cats.includes('recreation') ||
    cats.includes('forest') ||
    nameLower.includes('parkı') ||
    nameLower.includes('park')
  ) {
    return { category: 'Park & Doğa', isIndoor: false };
  }
  if (
    cats.includes('castle') ||
    cats.includes('historic') ||
    cats.includes('monument') ||
    cats.includes('archaeolog') ||
    cats.includes('national park') ||
    cats.includes('nature reserve') ||
    nameLower.includes('kale') ||
    nameLower.includes('antik') ||
    nameLower.includes('tabiat') ||
    nameLower.includes('han')
  ) {
    return { category: 'Tarih & Doğa Kaçamağı', isIndoor: false };
  }
  if (
    catIds.includes(7332) ||
    catIds.includes(9361002) ||
    cats.includes('supermarket') ||
    cats.includes('grocery') ||
    cats.includes('bakery') ||
    cats.includes('market')
  ) {
    return { category: 'Market & Fırın', isIndoor: true };
  }
  if (catIds.includes(7315) || cats.includes('restaurant')) {
    return { category: 'Restoran & Yemek', isIndoor: true };
  }
  return null;
}

function parseTomTomResults(
  results: TomTomPoiResult[],
  lat: number,
  lon: number,
  maxMeters: number
): UnifiedPlace[] {
  const out: UnifiedPlace[] = [];
  for (const r of results) {
    const name = r.poi?.name?.trim();
    const pLat = r.position?.lat;
    const pLon = r.position?.lon;
    if (!name || typeof pLat !== 'number' || typeof pLon !== 'number') continue;
    if (isForbiddenName(name)) continue;

    const dist =
      typeof r.dist === 'number'
        ? Math.round(r.dist)
        : haversineMeters(lat, lon, pLat, pLon);
    if (dist > maxMeters) continue;

    const mapped = mapTomTomCategory(r.poi);
    if (!mapped) continue;

    const addr =
      r.address?.freeformAddress ||
      [r.address?.streetName, r.address?.municipalitySubdivision, r.address?.municipality]
        .filter(Boolean)
        .join(', ');

    out.push({
      id: `tt-${r.id ?? name}-${dist}`,
      name,
      category: mapped.category,
      lat: pLat,
      lon: pLon,
      distanceMeters: dist,
      isIndoor: mapped.isIndoor,
      address: addr || undefined,
      score: typeof r.score === 'number' ? r.score : undefined,
      source: 'tomtom',
      mapUrl: `https://www.openstreetmap.org/?mlat=${pLat}&mlon=${pLon}#map=16/${pLat}/${pLon}`,
      isDayTrip: dist >= 5000,
    });
  }
  return out;
}

async function fetchTomTomPlaces(
  apiKey: string,
  lat: number,
  lon: number,
  radiusKm: number,
  customQuery: string
): Promise<{ ok: boolean; places: UnifiedPlace[] }> {
  const maxMeters = Math.round(radiusKm * 1000);
  const nearMeters = Math.min(maxMeters, 10000);
  const nearUrl = `https://api.tomtom.com/search/2/nearbySearch/.json?key=${encodeURIComponent(
    apiKey
  )}&lat=${lat}&lon=${lon}&radius=${nearMeters}&limit=40&language=tr-TR&categorySet=9376,9362,9913,7317,7320,7332,9361002,7315`;

  try {
    const res = await fetchTimeout(nearUrl, {}, 6500);
    if (!res.ok) return { ok: false, places: [] };
    const data = (await res.json()) as { results?: TomTomPoiResult[] };
    const places = parseTomTomResults(data.results ?? [], lat, lon, maxMeters);
    if (customQuery) {
      const qRes = await fetchTimeout(
        `https://api.tomtom.com/search/2/poiSearch/${encodeURIComponent(
          customQuery
        )}.json?key=${encodeURIComponent(apiKey)}&lat=${lat}&lon=${lon}&radius=${Math.min(
          maxMeters,
          100000
        )}&limit=15&language=tr-TR&countrySet=TR`,
        {},
        6500
      );
      if (qRes.ok) {
        const qData = (await qRes.json()) as { results?: TomTomPoiResult[] };
        places.push(...parseTomTomResults(qData.results ?? [], lat, lon, maxMeters));
      }
    }
    return { ok: places.length > 0, places };
  } catch {
    return { ok: false, places: [] };
  }
}

// ==========================================
// KATMAN 3: AÇIK HARİTA YEDEK (PHOTON + WIKIPEDIA)
// ==========================================
interface PhotonSpec {
  q: string;
  osmTag: string;
  bbox: string;
  category: string;
  isIndoor: boolean;
  limit: number;
}

async function fetchPhotonSpec(
  spec: PhotonSpec,
  lat: number,
  lon: number,
  maxMeters: number
): Promise<UnifiedPlace[]> {
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(spec.q)}&bbox=${spec.bbox}&osm_tag=${encodeURIComponent(spec.osmTag)}&limit=${spec.limit}&lang=default`;
    const res = await fetchTimeout(url, { headers: { 'User-Agent': 'NoroDonusum/2.0' } }, 5500);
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

    const [expectedKey, expectedVal] = spec.osmTag.split(':');
    const out: UnifiedPlace[] = [];

    for (const f of data.features ?? []) {
      const coords = f.geometry?.coordinates;
      const name = f.properties?.name?.trim();
      if (!coords || !name || isForbiddenName(name)) continue;
      if (f.properties?.osm_key !== expectedKey || f.properties?.osm_value !== expectedVal) {
        continue;
      }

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
}

async function fetchWikiGeoPlaces(
  lat: number,
  lon: number,
  maxMeters: number
): Promise<UnifiedPlace[]> {
  try {
    const gsRadius = Math.min(Math.max(maxMeters, 500), 10000);
    const res = await fetchTimeout(
      `https://tr.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=${gsRadius}&gslimit=30&format=json&origin=*`,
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

    const out: UnifiedPlace[] = [];
    for (const item of data.query?.geosearch ?? []) {
      const lower = item.title.toLowerCase();
      if (isForbiddenName(item.title)) continue;
      if (!WIKI_ALLOW_KEYWORDS.some((kw) => lower.includes(kw))) continue;

      let category = 'Tarih & Doğa Kaçamağı';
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

      out.push({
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
    return out;
  } catch {
    return [];
  }
}

function balanceAndSort(all: UnifiedPlace[], maxTotal = 70): UnifiedPlace[] {
  const seen = new Set<string>();
  const unique: UnifiedPlace[] = [];
  for (const p of all) {
    const key = p.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }
  unique.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.distanceMeters - b.distanceMeters);
  return unique.slice(0, maxTotal);
}

export default async function handler(req: any, res: any) {
  const lat = Number(req.query?.lat);
  const lon = Number(req.query?.lon);
  const radiusKm = Math.max(0.5, Math.min(100, Number(req.query?.radiusKm) || 15));
  const customQuery = typeof req.query?.q === 'string' ? req.query.q.trim() : '';
  const requestedCat = typeof req.query?.cat === 'string' ? req.query.cat.trim() : 'all';

  if (Number.isNaN(lat) || Number.isNaN(lon)) {
    res.status(400).json({ error: 'Invalid coordinates', places: [] });
    return;
  }

  const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}_${radiusKm}_${requestedCat}_${customQuery.toLowerCase()}`;
  const cached = serverCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < SERVER_CACHE_TTL_MS) {
    res.status(200).json({
      source: cached.source,
      providerLabel: cached.providerLabel,
      places: cached.places,
    });
    return;
  }

  const maxMeters = Math.round(radiusKm * 1000);
  const gemPlaces: UnifiedPlace[] =
    requestedCat === 'all' || requestedCat === 'lake_beach' || requestedCat === 'park'
      ? NATURE_GEMS.map((g) => {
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
        }).filter((p) => p.distanceMeters <= maxMeters)
      : [];

  // 1. Öncelik: Google Places API (New) — fotoğrafsız, yıldız puanlı ve popülerlik sıralı
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;
  if (googleKey) {
    const gRes = await fetchGooglePlaces(
      googleKey,
      lat,
      lon,
      radiusKm,
      customQuery,
      requestedCat
    );
    if (gRes.ok && gRes.places.length > 0) {
      const finalPlaces = balanceAndSort([...gRes.places, ...gemPlaces], 70);
      serverCache.set(cacheKey, {
        source: 'google',
        providerLabel: 'Google Places Canlı',
        places: finalPlaces,
        timestamp: Date.now(),
      });
      res.status(200).json({
        source: 'google',
        providerLabel: 'Google Places Canlı',
        places: finalPlaces,
      });
      return;
    }
  }

  // 2. Yedek: TomTom Places API
  const tomtomKey = process.env.TOMTOM_API_KEY;
  if (tomtomKey) {
    const ttRes = await fetchTomTomPlaces(tomtomKey, lat, lon, radiusKm, customQuery);
    if (ttRes.ok && ttRes.places.length > 0) {
      const finalPlaces = balanceAndSort([...ttRes.places, ...gemPlaces], 70);
      serverCache.set(cacheKey, {
        source: 'tomtom',
        providerLabel: 'TomTom Places (Yedek)',
        places: finalPlaces,
        timestamp: Date.now(),
      });
      res.status(200).json({
        source: 'tomtom',
        providerLabel: 'TomTom Places (Yedek)',
        places: finalPlaces,
      });
      return;
    }
  }

  // 3. Son Yedek: Photon + Wikipedia + Doğa Harikaları
  const nearKm = Math.min(radiusKm, 3.5);
  const nearBbox = makePhotonBbox(lat, lon, nearKm);
  const farBbox = makePhotonBbox(lat, lon, radiusKm);

  const specs: PhotonSpec[] = [
    { q: 'cafe', osmTag: 'amenity:cafe', bbox: nearBbox, category: 'Kafe & Mola', isIndoor: true, limit: 10 },
    { q: 'market', osmTag: 'shop:supermarket', bbox: nearBbox, category: 'Market & Fırın', isIndoor: true, limit: 8 },
    { q: 'fırın', osmTag: 'shop:bakery', bbox: nearBbox, category: 'Market & Fırın', isIndoor: true, limit: 8 },
    { q: 'park', osmTag: 'leisure:park', bbox: nearBbox, category: 'Park & Doğa', isIndoor: false, limit: 10 },
    { q: 'kütüphane', osmTag: 'amenity:library', bbox: nearBbox, category: 'Kütüphane', isIndoor: true, limit: 8 },
    { q: 'müze', osmTag: 'tourism:museum', bbox: farBbox, category: 'Müze & Sanat', isIndoor: true, limit: 8 },
  ];

  const [photonBatches, wikiPlaces] = await Promise.all([
    Promise.all(specs.map((s) => fetchPhotonSpec(s, lat, lon, maxMeters))),
    fetchWikiGeoPlaces(lat, lon, maxMeters),
  ]);

  const fallbackPlaces = balanceAndSort(
    [...gemPlaces, ...photonBatches.flat(), ...wikiPlaces],
    60
  );

  res.status(200).json({
    source: 'hybrid',
    providerLabel: 'Açık Harita',
    places: fallbackPlaces,
  });
}
