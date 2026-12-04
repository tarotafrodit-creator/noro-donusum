import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Home,
  MapPin,
  Navigation,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import {
  fetchNearbyPlaces,
  getOsmEmbedUrl,
  getPlaceMapUrl,
  POPULAR_TR_LOCATIONS,
  reverseGeocode,
  searchLocation,
} from '../services/liveDiscovery';
import type { LocationProfile, NearbyPlace } from '../types';
import type { ExplorerAddPayload } from './DiscoveryExplorer';

interface PlacesExplorerProps {
  homeLocation: LocationProfile;
  initialPlaces: NearbyPlace[];
  providerLabel: string;
  onAddToPlan: (item: ExplorerAddPayload) => void;
  onSetAsHomeLocation: (loc: LocationProfile) => void;
  onPlacesUpdated: (
    places: NearbyPlace[],
    loc: LocationProfile,
    providerLabel: string
  ) => void;
}

type PlaceFilter =
  | 'all'
  | 'cafe'
  | 'restaurant'
  | 'market'
  | 'park'
  | 'lake_beach'
  | 'library'
  | 'culture'
  | 'sport';

type DistanceFilter = 'all' | 'walk' | 'trip';
type SortMode = 'featured' | 'nearest' | 'farthest';

const PLACE_FILTERS: { key: PlaceFilter; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'cafe', label: 'Kafe & Mola' },
  { key: 'restaurant', label: 'Restoran & Yemek' },
  { key: 'market', label: 'Market & Fırın' },
  { key: 'park', label: 'Park & Doğa' },
  { key: 'lake_beach', label: 'Göl, Plaj & Şelale' },
  { key: 'library', label: 'Kütüphane & Kitapçı' },
  { key: 'culture', label: 'Müze, Kale & Tarih' },
  { key: 'sport', label: 'Spor & Hareket' },
];

export const PlacesExplorer: React.FC<PlacesExplorerProps> = ({
  homeLocation,
  initialPlaces,
  providerLabel: initialProviderLabel,
  onAddToPlan,
  onSetAsHomeLocation,
  onPlacesUpdated,
}) => {
  const [exploreLoc, setExploreLoc] = useState<LocationProfile>(homeLocation);
  const [pendingRadiusKm, setPendingRadiusKm] = useState<number>(
    homeLocation.searchRadiusKm || 15
  );
  const [places, setPlaces] = useState<NearbyPlace[]>(initialPlaces);
  const [providerBadge, setProviderBadge] = useState<string>(initialProviderLabel);
  const [loading, setLoading] = useState(false);
  const [catLoading, setCatLoading] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fetchedCatsRef = useRef<Set<string>>(new Set());

  // Şehir/yer arama state'i
  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<LocationProfile[]>([]);
  const [locSearching, setLocSearching] = useState(false);

  // Mekan listesi filtresi & haritada seçili mekan
  const [filter, setFilter] = useState<PlaceFilter>('all');
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [placeKeyword, setPlaceKeyword] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<NearbyPlace | null>(null);

  const isSameAsHome =
    Math.abs(exploreLoc.lat - homeLocation.lat) < 0.005 &&
    Math.abs(exploreLoc.lon - homeLocation.lon) < 0.005;

  useEffect(() => {
    if (isSameAsHome && initialPlaces.length > 0 && places.length === 0) {
      setPlaces(initialPlaces);
    }
  }, [initialPlaces, isSameAsHome, places.length]);

  useEffect(() => {
    setProviderBadge(initialProviderLabel);
  }, [initialProviderLabel]);

  const runScan = async (
    targetLoc: LocationProfile,
    radiusKm: number,
    forceRefresh = false
  ) => {
    setLoading(true);
    setStatusMessage(null);
    fetchedCatsRef.current.clear();
    try {
      const updatedLoc: LocationProfile = {
        ...targetLoc,
        searchRadiusKm: radiusKm,
      };
      const res = await fetchNearbyPlaces(
        updatedLoc.lat,
        updatedLoc.lon,
        radiusKm,
        forceRefresh,
        placeKeyword,
        'all'
      );

      if (res.places.length > 0) {
        if (placeKeyword.trim()) {
          // Metin araması yapıldıysa mevcut listeyle birleştir ki önceki mekanlar da kaybolmasın
          setPlaces((prev) => {
            const seen = new Set(res.places.map((p) => p.name.toLowerCase()));
            const kept = prev.filter((p) => !seen.has(p.name.toLowerCase()));
            return [...res.places, ...kept];
          });
        } else {
          setPlaces(res.places);
        }
        setProviderBadge(res.providerLabel);
        setSelectedPlace(null);
        if (
          Math.abs(updatedLoc.lat - homeLocation.lat) < 0.005 &&
          Math.abs(updatedLoc.lon - homeLocation.lon) < 0.005
        ) {
          onPlacesUpdated(res.places, updatedLoc, res.providerLabel);
        }
      } else {
        setStatusMessage(
          'Bu yarıçap için yeni mekan bulunamadı — önceki sonuçlar korundu. Yarıçapı büyütmeyi deneyebilirsin.'
        );
      }
    } catch {
      setStatusMessage(
        'Harita servisine geçici olarak ulaşılamadı — mevcut sonuçlar korundu.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFilter = async (key: PlaceFilter) => {
    setFilter(key);
    if (key === 'all') return;
    const catKey = `${exploreLoc.lat.toFixed(2)}_${exploreLoc.lon.toFixed(2)}_${pendingRadiusKm}_${key}`;
    if (categoryCounts[key] >= 8 || fetchedCatsRef.current.has(catKey)) return;

    fetchedCatsRef.current.add(catKey);
    const label = PLACE_FILTERS.find((f) => f.key === key)?.label ?? key;
    setCatLoading(label);
    try {
      const res = await fetchNearbyPlaces(
        exploreLoc.lat,
        exploreLoc.lon,
        pendingRadiusKm,
        false,
        '',
        key
      );
      if (res.places.length > 0) {
        setPlaces((prev) => {
          const seen = new Set(prev.map((p) => p.name.toLowerCase()));
          const additions = res.places.filter((p) => !seen.has(p.name.toLowerCase()));
          return [...prev, ...additions];
        });
        setProviderBadge(res.providerLabel);
      }
    } finally {
      setCatLoading(null);
    }
  };

  const handleSearchCity = async () => {
    if (locQuery.trim().length < 2) return;
    setLocSearching(true);
    const results = await searchLocation(locQuery);
    setLocResults(results);
    setLocSearching(false);
  };

  const handleSelectLocation = (loc: LocationProfile) => {
    const nextLoc: LocationProfile = {
      ...loc,
      searchRadiusKm: pendingRadiusKm,
    };
    setExploreLoc(nextLoc);
    setLocResults([]);
    void runScan(nextLoc, pendingRadiusKm, false);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setStatusMessage('Tarayıcın konum iznini desteklemiyor.');
      return;
    }
    setStatusMessage('Konumun alınıyor...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const label = await reverseGeocode(latitude, longitude);
        const gpsLoc: LocationProfile = {
          cityLabel: label,
          lat: latitude,
          lon: longitude,
          searchRadiusKm: pendingRadiusKm,
        };
        setExploreLoc(gpsLoc);
        setStatusMessage(null);
        void runScan(gpsLoc, pendingRadiusKm, true);
      },
      () => {
        setStatusMessage('Konum izni reddedildi; yukarıdan şehir/ilçe arayabilirsin.');
      },
      { timeout: 8000 }
    );
  };

  const handleQuickRadius = (km: number) => {
    setPendingRadiusKm(km);
    const nextLoc = { ...exploreLoc, searchRadiusKm: km };
    setExploreLoc(nextLoc);
    void runScan(nextLoc, km, false);
  };

  const matchesCategoryFilter = (p: NearbyPlace, f: PlaceFilter): boolean => {
    if (f === 'all') return true;
    if (f === 'cafe') return p.category === 'Kafe & Mola';
    if (f === 'restaurant') return p.category === 'Restoran & Yemek';
    if (f === 'market') return p.category === 'Market & Fırın';
    if (f === 'park') return p.category === 'Park & Doğa' || p.category === 'Manzara';
    if (f === 'lake_beach') return p.category === 'Göl & Su Kıyısı';
    if (f === 'library') return p.category === 'Kütüphane' || p.category === 'Kitapçı & Kültür';
    if (f === 'culture') return p.category === 'Müze & Sanat' || p.category === 'Tarih & Doğa Kaçamağı';
    if (f === 'sport') return p.category === 'Spor & Hareket';
    return true;
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<PlaceFilter, number> = {
      all: places.length,
      cafe: 0,
      restaurant: 0,
      market: 0,
      park: 0,
      lake_beach: 0,
      library: 0,
      culture: 0,
      sport: 0,
    };
    for (const p of places) {
      for (const f of PLACE_FILTERS) {
        if (f.key !== 'all' && matchesCategoryFilter(p, f.key)) {
          counts[f.key] += 1;
        }
      }
    }
    return counts;
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const kw = placeKeyword.trim().toLowerCase();
    const list = places.filter((p) => {
      if (
        kw &&
        !p.name.toLowerCase().includes(kw) &&
        !p.category.toLowerCase().includes(kw) &&
        !(p.address ?? '').toLowerCase().includes(kw)
      ) {
        return false;
      }
      if (!matchesCategoryFilter(p, filter)) return false;
      if (distanceFilter === 'walk' && p.distanceMeters > 2000) return false;
      if (distanceFilter === 'trip' && p.distanceMeters <= 2000) return false;
      return true;
    });

    const sorted = [...list];
    if (sortMode === 'nearest') {
      sorted.sort((a, b) => a.distanceMeters - b.distanceMeters);
    } else if (sortMode === 'farthest') {
      sorted.sort((a, b) => b.distanceMeters - a.distanceMeters);
    } else {
      sorted.sort(
        (a, b) => (b.score ?? 0) - (a.score ?? 0) || a.distanceMeters - b.distanceMeters
      );
    }
    return sorted;
  }, [places, filter, distanceFilter, sortMode, placeKeyword]);

  const mapEmbedUrl = selectedPlace
    ? getOsmEmbedUrl(
        selectedPlace.lat,
        selectedPlace.lon,
        pendingRadiusKm,
        selectedPlace.lat,
        selectedPlace.lon
      )
    : getOsmEmbedUrl(exploreLoc.lat, exploreLoc.lon, pendingRadiusKm);

  const mapExternalUrl = selectedPlace
    ? getPlaceMapUrl(selectedPlace)
    : `https://www.openstreetmap.org/#map=13/${exploreLoc.lat}/${exploreLoc.lon}`;

  const buildAddPayload = (p: NearbyPlace): ExplorerAddPayload => {
    const dist =
      p.distanceMeters >= 1000
        ? `${(p.distanceMeters / 1000).toFixed(1)} km`
        : `${p.distanceMeters} m`;
    const isFar = p.distanceMeters > 2000;
    const title =
      p.category === 'Göl & Su Kıyısı'
        ? `${dist} ötede ${p.name} var — doğa kaçamağı`
        : p.category === 'Market & Fırın'
        ? `${dist} ötedeki ${p.name} noktasına yürüyüş`
        : `${dist} ötede: ${p.name} (${p.category})`;

    return {
      title,
      description: `${exploreLoc.cityLabel} çevresinde ${dist} mesafede gerçek ${p.category.toLowerCase()} noktası${p.address ? ` (${p.address})` : ''}.`,
      domain: 'outdoor_local',
      points: isFar ? 3 : 2,
      durationMinutes: isFar ? 90 : 35,
      meta: `${p.category} • ${dist}`,
      externalUrl: getPlaceMapUrl(p),
      sourceTag: p.source === 'tomtom' ? 'TomTom Canlı' : 'Mekan Keşfi',
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Üst Kontrol Paneli */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
              <MapPin size={20} color="var(--accent-primary)" />
              <h2 style={{ fontSize: '1.2rem' }}>Mekan & Harita Keşfi</h2>
              <span className="badge badge-emerald">
                <CheckCircle2 size={12} /> {providerBadge}
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              İster yaşadığın yeri, ister gitmek istediğin başka bir ilçeyi/şehri seç; en yüksek puanlı ve gerçek mekanları keşfet.
            </p>
          </div>
        </div>

        {/* Şehir / İlçe / Yer Arama + KM Ayarı */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 14,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 8 }}>
              1. İstediğin Bölgeyi Seç (Şu an: {exploreLoc.cityLabel})
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input
                type="text"
                value={locQuery}
                onChange={(e) => setLocQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleSearchCity()}
                placeholder="Şehir veya ilçe yaz (ör. Tire, Sapanca, Fethiye...)"
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleSearchCity()}
                disabled={locSearching}
              >
                <Search size={15} />
                {locSearching ? '...' : 'Bul'}
              </button>
            </div>

            {locResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {locResults.map((res, idx) => (
                  <button
                    key={`${res.lat}-${idx}`}
                    type="button"
                    className="chip"
                    onClick={() => handleSelectLocation(res)}
                    style={{ justifyContent: 'flex-start' }}
                  >
                    <MapPin size={14} /> {res.cityLabel}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {!isSameAsHome && (
                <>
                  <button
                    type="button"
                    className="chip selected"
                    onClick={() => handleSelectLocation(homeLocation)}
                    style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                  >
                    <Home size={13} /> Ev Konumuma Dön
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => onSetAsHomeLocation(exploreLoc)}
                    style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                  >
                    Bunu Ev Konumum Yap
                  </button>
                </>
              )}
              <button
                type="button"
                className="chip"
                onClick={handleUseGps}
                style={{ padding: '5px 10px', fontSize: '0.78rem' }}
              >
                <Compass size={13} /> GPS Konumum
              </button>
              {POPULAR_TR_LOCATIONS.map((loc) => (
                <button
                  key={loc.cityLabel}
                  type="button"
                  className={`chip ${exploreLoc.cityLabel === loc.cityLabel ? 'selected' : ''}`}
                  onClick={() => handleSelectLocation(loc)}
                  style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                >
                  {loc.cityLabel}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 12,
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  2. Mesafe Yarıçapını Ayarla
                </span>
                <span className="badge badge-emerald">
                  {pendingRadiusKm < 1
                    ? `${Math.round(pendingRadiusKm * 1000)} m`
                    : `${pendingRadiusKm} km`}
                </span>
              </div>

              <input
                type="range"
                min={0.5}
                max={100}
                step={0.5}
                value={pendingRadiusKm}
                onChange={(e) => setPendingRadiusKm(Number(e.target.value))}
                style={{ width: '100%', padding: 0, accentColor: 'var(--accent-primary)' }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {[0.5, 1, 3, 10, 25, 50, 100].map((km) => (
                  <button
                    key={km}
                    type="button"
                    className={`chip ${pendingRadiusKm === km ? 'selected' : ''}`}
                    onClick={() => handleQuickRadius(km)}
                    style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  >
                    {km < 1 ? `${km * 1000} m` : `${km} km`}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void runScan(exploreLoc, pendingRadiusKm, true)}
              disabled={loading}
              style={{ width: '100%' }}
            >
              <Search size={16} />
              {loading
                ? 'Bölge Taranıyor...'
                : `${exploreLoc.cityLabel} Çevresini Tara (${
                    pendingRadiusKm < 1 ? `${pendingRadiusKm * 1000} m` : `${pendingRadiusKm} km`
                  })`}
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              backgroundColor: 'var(--amber-soft)',
              color: 'var(--amber)',
              fontSize: '0.83rem',
              fontWeight: 600,
            }}
          >
            {statusMessage}
          </div>
        )}
      </div>

      {/* Gömülü OpenStreetMap Haritası */}
      <div className="card" style={{ padding: 14 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 10,
          }}
        >
          <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
            {selectedPlace
              ? `Haritada Seçili: ${selectedPlace.name} (${
                  selectedPlace.distanceMeters >= 1000
                    ? `${(selectedPlace.distanceMeters / 1000).toFixed(1)} km`
                    : `${selectedPlace.distanceMeters} m`
                })`
              : `Harita Görünümü: ${exploreLoc.cityLabel}`}
          </div>
          <a
            href={mapExternalUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.8rem', textDecoration: 'none' }}
          >
            <ExternalLink size={14} />
            Haritada Büyük Aç
          </a>
        </div>

        <iframe
          title="OpenStreetMap Bölge Haritası"
          src={mapEmbedUrl}
          style={{
            width: '100%',
            height: 300,
            border: '1px solid var(--border)',
            borderRadius: 12,
          }}
          loading="lazy"
        />
      </div>

      {/* Mekan Filtreleri ve Sonuç Kartları */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}
        >
          <h3 style={{ fontSize: '1.05rem' }}>
            Bulunan Mekanlar ({filteredPlaces.length} / {places.length})
          </h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              value={placeKeyword}
              onChange={(e) => setPlaceKeyword(e.target.value)}
              onKeyDown={(e) =>
                e.key === 'Enter' && void runScan(exploreLoc, pendingRadiusKm, true)
              }
              placeholder="Mekan veya tür ara (ör. kaplan, göl, fırın, kafe)..."
              style={{ minWidth: 220, padding: '8px 12px', fontSize: '0.85rem' }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void runScan(exploreLoc, pendingRadiusKm, true)}
              disabled={loading}
              style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            >
              Bölgede Ara
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {PLACE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`chip ${filter === f.key ? 'selected' : ''}`}
              onClick={() => void handleSelectFilter(f.key)}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              {f.label} ({categoryCounts[f.key]})
            </button>
          ))}
        </div>

        {catLoading && (
          <div style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', marginBottom: 10, fontWeight: 600 }}>
            "{catLoading}" için bölgedeki gerçek mekanlar Google Places'ten çekiliyor...
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(
              [
                { key: 'all', label: 'Tüm Mesafeler' },
                { key: 'walk', label: 'Yürüme (≤ 2 km)' },
                { key: 'trip', label: 'Kaçamak (2+ km)' },
              ] as { key: DistanceFilter; label: string }[]
            ).map((df) => (
              <button
                key={df.key}
                type="button"
                className={`chip ${distanceFilter === df.key ? 'selected' : ''}`}
                onClick={() => setDistanceFilter(df.key)}
                style={{ padding: '4px 10px', fontSize: '0.76rem' }}
              >
                {df.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Sırala:
            </span>
            {(
              [
                { key: 'featured', label: 'En Yüksek Puanlılar (★)' },
                { key: 'nearest', label: 'En Yakın' },
                { key: 'farthest', label: 'Uzaktaki Kaçamaklar' },
              ] as { key: SortMode; label: string }[]
            ).map((sm) => (
              <button
                key={sm.key}
                type="button"
                className={`chip ${sortMode === sm.key ? 'selected' : ''}`}
                onClick={() => setSortMode(sm.key)}
                style={{ padding: '4px 10px', fontSize: '0.76rem' }}
              >
                {sm.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPlaces.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
            {loading
              ? 'Mekanlar yükleniyor...'
              : 'Bu filtrede mekan görünmüyor. Yukarıdan "Bölgeyi Tara" butonuna bas veya yarıçapı genişlet.'}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: 12,
            }}
          >
            {filteredPlaces.map((place) => {
              const distText =
                place.distanceMeters >= 1000
                  ? `${(place.distanceMeters / 1000).toFixed(1)} km`
                  : `${place.distanceMeters} m`;
              const isSelected = selectedPlace?.id === place.id;

              return (
                <div
                  key={place.id}
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      <span className="badge badge-accent">{place.category}</span>
                      <span className="badge badge-amber">{distText}</span>
                    </div>

                    <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: 4 }}>
                      {place.name}
                    </div>

                    {typeof place.rating === 'number' && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: 'var(--amber)',
                          marginBottom: 4,
                        }}
                      >
                        <Star size={13} fill="currentColor" />
                        <span>{place.rating.toFixed(1)}</span>
                        {typeof place.userRatingsTotal === 'number' && (
                          <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                            ({place.userRatingsTotal} yorum)
                          </span>
                        )}
                      </div>
                    )}

                    <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
                      {place.address
                        ? place.address
                        : `${exploreLoc.cityLabel} çevresinde ${distText} mesafede`}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      gap: 6,
                      paddingTop: 8,
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSelectedPlace(place)}
                      style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                    >
                      <MapPin size={13} /> Haritada Gör
                    </button>
                    <a
                      href={getPlaceMapUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary"
                      style={{ padding: '7px 10px', fontSize: '0.78rem', textDecoration: 'none' }}
                    >
                      <Navigation size={13} /> Aç
                    </a>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => onAddToPlan(buildAddPayload(place))}
                      style={{ flex: 1, padding: '7px 10px', fontSize: '0.78rem' }}
                    >
                      <Plus size={13} /> Plana Ekle
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
