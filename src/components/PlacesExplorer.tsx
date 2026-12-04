import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coffee,
  Compass,
  Dumbbell,
  ExternalLink,
  Home,
  Landmark,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Trees,
  Utensils,
  Waves,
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

const PLACE_FILTERS: {
  key: PlaceFilter;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}[] = [
  { key: 'all', label: 'Tümü', shortLabel: 'Tümü', icon: <Layers size={22} /> },
  { key: 'cafe', label: 'Kafe & Mola', shortLabel: 'Kafe', icon: <Coffee size={22} /> },
  { key: 'restaurant', label: 'Restoran & Yemek', shortLabel: 'Yemek', icon: <Utensils size={22} /> },
  { key: 'market', label: 'Market & Fırın', shortLabel: 'Market', icon: <ShoppingBag size={22} /> },
  { key: 'park', label: 'Park & Doğa', shortLabel: 'Park', icon: <Trees size={22} /> },
  { key: 'lake_beach', label: 'Göl, Plaj & Şelale', shortLabel: 'Göl/Su', icon: <Waves size={22} /> },
  { key: 'library', label: 'Kütüphane & Kitapçı', shortLabel: 'Kitap', icon: <BookOpen size={22} /> },
  { key: 'culture', label: 'Müze, Kale & Tarih', shortLabel: 'Tarih', icon: <Landmark size={22} /> },
  { key: 'sport', label: 'Spor & Hareket', shortLabel: 'Spor', icon: <Dumbbell size={22} /> },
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

  const [showRegionDrawer, setShowRegionDrawer] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<LocationProfile[]>([]);
  const [locSearching, setLocSearching] = useState(false);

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
      sourceTag: p.source === 'google' ? 'Google Places' : p.source === 'tomtom' ? 'TomTom Canlı' : 'Mekan Keşfi',
    };
  };

  const getScoreBars = (p: NearbyPlace): number => {
    if (p.rating) {
      return Math.max(1, Math.min(5, Math.round(p.rating)));
    }
    return p.distanceMeters <= 2000 ? 4 : 3;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Üst Arama Barı + Konum/Harita Aksiyon Daireleri (Referans Sağ Ekran) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="search-bar-pill" style={{ flex: 1 }}>
          <Search size={17} color="var(--text-muted)" />
          <input
            type="text"
            value={placeKeyword}
            onChange={(e) => setPlaceKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void runScan(exploreLoc, pendingRadiusKm, true)}
            placeholder="Mekan, göl, park, fırın ara..."
          />
          {placeKeyword.trim() && (
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => void runScan(exploreLoc, pendingRadiusKm, true)}
              disabled={loading}
            >
              Ara
            </button>
          )}
        </div>

        <button
          type="button"
          className="icon-circle-btn"
          onClick={() => setShowRegionDrawer((v) => !v)}
          title="Bölge ve Yarıçap Ayarları"
          style={
            showRegionDrawer
              ? { backgroundColor: 'var(--dark-surface)', color: 'var(--dark-surface-ink)' }
              : undefined
          }
        >
          <SlidersHorizontal size={18} />
        </button>

        <button
          type="button"
          className="icon-circle-btn"
          onClick={() => setShowMap((v) => !v)}
          title="Haritayı Göster / Gizle"
          style={
            showMap
              ? { backgroundColor: 'var(--dark-surface)', color: 'var(--dark-surface-ink)' }
              : undefined
          }
        >
          <MapIcon size={18} />
        </button>
      </div>

      {/* Aktif Bölge & Kaynak Özeti Şeridi */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="badge badge-stone"
            onClick={() => setShowRegionDrawer((v) => !v)}
          >
            <MapPin size={12} color="var(--accent-primary)" />
            {exploreLoc.cityLabel} •{' '}
            {pendingRadiusKm < 1 ? `${pendingRadiusKm * 1000} m` : `${pendingRadiusKm} km`}
          </button>
          <span className="badge badge-emerald">
            <CheckCircle2 size={12} /> {providerBadge}
          </span>
        </div>

        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
          {filteredPlaces.length} sonuç
        </span>
      </div>

      {/* Açılır Bölge & Yarıçap Ayar Paneli */}
      {showRegionDrawer && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="search-bar-pill" style={{ flex: 1, minWidth: 200 }}>
              <MapPin size={15} color="var(--text-muted)" />
              <input
                type="text"
                value={locQuery}
                onChange={(e) => setLocQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleSearchCity()}
                placeholder="İlçe veya şehir seç (ör. Tire, Sapanca)..."
              />
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => void handleSearchCity()}
                disabled={locSearching}
              >
                {locSearching ? '...' : 'Bul'}
              </button>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleUseGps}>
              <Compass size={14} /> GPS
            </button>
            {!isSameAsHome && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onSetAsHomeLocation(exploreLoc)}
              >
                <Home size={14} /> Ana Konum Yap
              </button>
            )}
          </div>

          {locResults.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {locResults.map((r) => (
                <button
                  key={`${r.lat}-${r.lon}`}
                  type="button"
                  className="chip chip-coral"
                  onClick={() => handleSelectLocation(r)}
                >
                  {r.cityLabel}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {POPULAR_TR_LOCATIONS.map((loc) => (
              <button
                key={loc.cityLabel}
                type="button"
                className={`chip ${exploreLoc.cityLabel === loc.cityLabel ? 'chip-selected' : ''}`}
                onClick={() => handleSelectLocation(loc)}
                style={{ padding: '5px 10px', fontSize: '0.76rem' }}
              >
                {loc.cityLabel}
              </button>
            ))}
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: 6,
              }}
            >
              <span>Mesafe Yarıçapı</span>
              <span className="badge badge-accent">
                {pendingRadiusKm < 1 ? `${pendingRadiusKm * 1000} m` : `${pendingRadiusKm} km`}
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={100}
              step={0.5}
              value={pendingRadiusKm}
              onChange={(e) => setPendingRadiusKm(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {[0.5, 1, 3, 10, 25, 50, 100].map((km) => (
                <button
                  key={km}
                  type="button"
                  className={`chip ${pendingRadiusKm === km ? 'chip-selected' : ''}`}
                  onClick={() => handleQuickRadius(km)}
                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                >
                  {km < 1 ? `${km * 1000} m` : `${km} km`}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-dark"
            onClick={() => void runScan(exploreLoc, pendingRadiusKm, true)}
            disabled={loading}
          >
            <Search size={16} />
            {loading
              ? 'Mekanlar taranıyor...'
              : `${exploreLoc.cityLabel} Çevresini Tara (${pendingRadiusKm} km)`}
          </button>
        </section>
      )}

      {/* Yatay Kaydırılabilir Kategori İkon Kutucukları */}
      <div className="cat-scroll">
        {PLACE_FILTERS.map((f) => {
          const isActive = filter === f.key;
          const count = categoryCounts[f.key];
          return (
            <button
              key={f.key}
              type="button"
              className={`cat-tile ${isActive ? 'cat-tile-active' : ''}`}
              onClick={() => void handleSelectFilter(f.key)}
            >
              <div className="cat-tile-box">
                {f.icon}
                {count > 0 && <span className="cat-tile-badge">{count}</span>}
              </div>
              <span className="cat-tile-label">{f.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Açılır Harita Önizlemesi */}
      {showMap && (
        <section className="card" style={{ padding: 12 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              {selectedPlace ? selectedPlace.name : exploreLoc.cityLabel}
            </span>
            <a
              href={mapExternalUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={12} /> Haritada Aç
            </a>
          </div>
          <iframe
            title="Bölge Haritası"
            src={mapEmbedUrl}
            style={{
              width: '100%',
              height: 230,
              border: 'none',
              borderRadius: 16,
              backgroundColor: 'var(--bg-elevated)',
            }}
          />
        </section>
      )}

      {statusMessage && (
        <p style={{ fontSize: '0.82rem', color: 'var(--amber)', padding: '0 4px' }}>
          {statusMessage}
        </p>
      )}

      {catLoading && (
        <p style={{ fontSize: '0.82rem', color: 'var(--accent-primary)', padding: '0 4px' }}>
          Google Places & Haritadan &quot;{catLoading}&quot; mekanları getiriliyor...
        </p>
      )}

      {/* Mesafe & Sıralama Şeridi */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`chip ${distanceFilter === 'all' ? 'chip-selected' : ''}`}
            onClick={() => setDistanceFilter('all')}
            style={{ padding: '5px 11px', fontSize: '0.76rem' }}
          >
            Tümü
          </button>
          <button
            type="button"
            className={`chip ${distanceFilter === 'walk' ? 'chip-selected' : ''}`}
            onClick={() => setDistanceFilter('walk')}
            style={{ padding: '5px 11px', fontSize: '0.76rem' }}
          >
            Yürüme
          </button>
          <button
            type="button"
            className={`chip ${distanceFilter === 'trip' ? 'chip-selected' : ''}`}
            onClick={() => setDistanceFilter('trip')}
            style={{ padding: '5px 11px', fontSize: '0.76rem' }}
          >
            Kaçamak
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`chip ${sortMode === 'featured' ? 'chip-coral' : ''}`}
            onClick={() => setSortMode('featured')}
            style={{ padding: '5px 11px', fontSize: '0.76rem' }}
          >
            En Puanlı
          </button>
          <button
            type="button"
            className={`chip ${sortMode === 'nearest' ? 'chip-coral' : ''}`}
            onClick={() => setSortMode('nearest')}
            style={{ padding: '5px 11px', fontSize: '0.76rem' }}
          >
            En Yakın
          </button>
          <button
            type="button"
            className={`chip ${sortMode === 'farthest' ? 'chip-coral' : ''}`}
            onClick={() => setSortMode('farthest')}
            style={{ padding: '5px 11px', fontSize: '0.76rem' }}
          >
            Uzakta
          </button>
        </div>
      </div>

      {/* Mekan Kartları */}
      {filteredPlaces.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Bu filtrede henüz sonuç görünmüyor. Üstten yarıçapı büyütebilir veya &quot;Tümü&quot; seçebilirsin.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredPlaces.map((p) => {
            const distText =
              p.distanceMeters >= 1000
                ? `${(p.distanceMeters / 1000).toFixed(1)} km`
                : `${p.distanceMeters} m`;
            const isSelected = selectedPlace?.id === p.id;
            const bars = getScoreBars(p);

            return (
              <article
                key={p.id}
                className="task-card"
                style={{
                  borderColor: isSelected ? 'var(--accent-primary)' : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span className="badge badge-stone">{p.category}</span>
                  <span className="badge badge-accent">{distText}</span>
                </div>

                <div>
                  <h3 style={{ fontSize: '1.02rem', fontWeight: 700 }}>{p.name}</h3>
                  {p.rating && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--amber)',
                        marginTop: 3,
                      }}
                    >
                      <Star size={13} fill="currentColor" />
                      <span>{p.rating.toFixed(1)}</span>
                      {p.userRatingsTotal ? (
                        <span style={{ color: 'var(--text-muted)' }}>
                          ({p.userRatingsTotal} yorum)
                        </span>
                      ) : null}
                    </div>
                  )}
                  {p.address && (
                    <p
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        marginTop: 4,
                      }}
                    >
                      {p.address}
                    </p>
                  )}
                </div>

                {/* Alt 5-Bar Skor + Aksiyon Satırı (Referans Kart Stili) */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="five-bars" aria-label={`Öneri puanı ${bars}/5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <span
                          key={n}
                          className={`five-bar-pill ${n <= bars ? 'filled' : ''}`}
                        />
                      ))}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      {p.distanceMeters <= 2000 ? 'Yürüme' : 'Kaçamak'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setSelectedPlace(p);
                        setShowMap(true);
                      }}
                    >
                      <Navigation size={13} />
                    </button>
                    <a
                      href={getPlaceMapUrl(p)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm"
                      style={{ textDecoration: 'none' }}
                    >
                      <ExternalLink size={13} />
                    </a>
                    <button
                      type="button"
                      className="btn btn-dark btn-sm"
                      onClick={() => onAddToPlan(buildAddPayload(p))}
                    >
                      <Plus size={14} /> Plana Ekle
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
