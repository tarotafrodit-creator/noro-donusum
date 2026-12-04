import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Home,
  Info,
  MapPin,
  Navigation,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import {
  fetchNearbyPlaces,
  getGoogleMapsEmbedUrl,
  getGoogleMapsPlaceUrl,
  getGoogleMapsSearchEmbedUrl,
  getGoogleMapsSearchExternalUrl,
  POPULAR_TR_LOCATIONS,
  reverseGeocode,
  searchLocation,
} from '../services/liveDiscovery';
import type { LocationProfile, NearbyPlace } from '../types';
import type { ExplorerAddPayload } from './DiscoveryExplorer';

interface PlacesExplorerProps {
  homeLocation: LocationProfile;
  initialPlaces: NearbyPlace[];
  googleEnabled: boolean;
  onAddToPlan: (item: ExplorerAddPayload) => void;
  onSetAsHomeLocation: (loc: LocationProfile) => void;
  onPlacesUpdated: (
    places: NearbyPlace[],
    loc: LocationProfile,
    googleEnabled: boolean
  ) => void;
}

type PlaceFilter =
  | 'all'
  | 'lake_beach'
  | 'park'
  | 'cafe'
  | 'market'
  | 'library'
  | 'culture';

type DistanceFilter = 'all' | 'walk' | 'trip';

const PLACE_FILTERS: { key: PlaceFilter; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'lake_beach', label: 'Göl, Plaj & Şelale' },
  { key: 'park', label: 'Park & Tabiat' },
  { key: 'cafe', label: 'Kafe & Mola' },
  { key: 'market', label: 'Market & Fırın' },
  { key: 'library', label: 'Kütüphane & Kitapçı' },
  { key: 'culture', label: 'Müze, Kale & Tarih' },
];

const MAP_CATEGORIES: { label: string; query: string }[] = [
  { label: 'Bölge Genel', query: '' },
  { label: 'Kafeler', query: 'kafe' },
  { label: 'Park & Doğa', query: 'park' },
  { label: 'Göl & Şelale', query: 'göl şelale tabiat parkı' },
  { label: 'Market & Fırın', query: 'market fırın' },
  { label: 'Restoran & Yemek', query: 'restoran lokanta' },
  { label: 'Kütüphane & Kitapçı', query: 'kütüphane kitapçı' },
  { label: 'Müze & Tarihi Yerler', query: 'müze tarihi yerler' },
  { label: 'Spor & Yürüyüş', query: 'yürüyüş parkuru spor' },
];

export const PlacesExplorer: React.FC<PlacesExplorerProps> = ({
  homeLocation,
  initialPlaces,
  googleEnabled: initialGoogleEnabled,
  onAddToPlan,
  onSetAsHomeLocation,
  onPlacesUpdated,
}) => {
  const [exploreLoc, setExploreLoc] = useState<LocationProfile>(homeLocation);
  const [pendingRadiusKm, setPendingRadiusKm] = useState<number>(
    homeLocation.searchRadiusKm || 15
  );
  const [places, setPlaces] = useState<NearbyPlace[]>(initialPlaces);
  const [googleActive, setGoogleActive] = useState<boolean>(initialGoogleEnabled);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showApiInfo, setShowApiInfo] = useState(false);

  // Şehir/yer arama state'i
  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<LocationProfile[]>([]);
  const [locSearching, setLocSearching] = useState(false);

  // Mekan listesi filtresi & haritada seçili mekan
  const [filter, setFilter] = useState<PlaceFilter>('all');
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>('all');
  const [placeKeyword, setPlaceKeyword] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<NearbyPlace | null>(null);

  // Canlı Google Maps Kategori Araması
  const [activeMapCat, setActiveMapCat] = useState<{ label: string; query: string }>(
    MAP_CATEGORIES[0]
  );
  const [customMapInput, setCustomMapInput] = useState('');
  const [quickPlanName, setQuickPlanName] = useState('');

  const isSameAsHome =
    Math.abs(exploreLoc.lat - homeLocation.lat) < 0.005 &&
    Math.abs(exploreLoc.lon - homeLocation.lon) < 0.005;

  useEffect(() => {
    if (isSameAsHome && initialPlaces.length > 0 && places.length === 0) {
      setPlaces(initialPlaces);
    }
  }, [initialPlaces, isSameAsHome, places.length]);

  const runScan = async (
    targetLoc: LocationProfile,
    radiusKm: number,
    forceRefresh = false
  ) => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const updatedLoc: LocationProfile = {
        ...targetLoc,
        searchRadiusKm: radiusKm,
      };
      const res = await fetchNearbyPlaces(
        updatedLoc.lat,
        updatedLoc.lon,
        radiusKm,
        forceRefresh
      );

      if (res.places.length > 0) {
        setPlaces(res.places);
        setGoogleActive(res.googleEnabled);
        setSelectedPlace(null);
        if (
          Math.abs(updatedLoc.lat - homeLocation.lat) < 0.005 &&
          Math.abs(updatedLoc.lon - homeLocation.lon) < 0.005
        ) {
          onPlacesUpdated(res.places, updatedLoc, res.googleEnabled);
        }
      } else {
        setStatusMessage(
          'Bu yarıçap için yeni mekan bulunamadı — önceki sonuçlar korundu. Yarıçapı büyütmeyi veya başka bir şehir seçmeyi deneyebilirsin.'
        );
      }
    } catch {
      setStatusMessage(
        'Harita servisine geçici olarak ulaşılamadı — mevcut sonuçlar korundu. Birkaç saniye sonra tekrar dene.'
      );
    } finally {
      setLoading(false);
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
    if (f === 'lake_beach') return p.category === 'Göl & Su Kıyısı';
    if (f === 'park') return p.category === 'Park & Doğa' || p.category === 'Manzara';
    if (f === 'cafe') return p.category === 'Kafe & Mola';
    if (f === 'market') return p.category === 'Market & Fırın';
    if (f === 'library') return p.category === 'Kütüphane' || p.category === 'Kitapçı & Kültür';
    if (f === 'culture') return p.category === 'Müze & Sanat' || p.category === 'Tarih & Doğa Kaçamağı';
    return true;
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<PlaceFilter, number> = {
      all: places.length,
      lake_beach: 0,
      park: 0,
      cafe: 0,
      market: 0,
      library: 0,
      culture: 0,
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
    return places.filter((p) => {
      if (kw && !p.name.toLowerCase().includes(kw) && !p.category.toLowerCase().includes(kw)) {
        return false;
      }
      if (!matchesCategoryFilter(p, filter)) return false;
      if (distanceFilter === 'walk' && p.distanceMeters > 2000) return false;
      if (distanceFilter === 'trip' && p.distanceMeters <= 2000) return false;
      return true;
    });
  }, [places, filter, distanceFilter, placeKeyword]);

  const activeSearchTerm = activeMapCat.query
    ? `${activeMapCat.query} ${exploreLoc.cityLabel}`
    : '';

  const mapEmbedUrl = selectedPlace
    ? getGoogleMapsEmbedUrl(selectedPlace.lat, selectedPlace.lon, selectedPlace.name)
    : activeSearchTerm
    ? getGoogleMapsSearchEmbedUrl(
        exploreLoc.lat,
        exploreLoc.lon,
        activeSearchTerm,
        pendingRadiusKm
      )
    : getGoogleMapsEmbedUrl(
        exploreLoc.lat,
        exploreLoc.lon,
        undefined,
        pendingRadiusKm
      );

  const mapExternalUrl = selectedPlace
    ? getGoogleMapsPlaceUrl(selectedPlace)
    : activeSearchTerm
    ? getGoogleMapsSearchExternalUrl(
        exploreLoc.lat,
        exploreLoc.lon,
        activeSearchTerm,
        pendingRadiusKm
      )
    : `https://www.google.com/maps/@${exploreLoc.lat},${exploreLoc.lon},12z`;

  const handleSelectMapCategory = (cat: { label: string; query: string }) => {
    setSelectedPlace(null);
    setActiveMapCat(cat);
  };

  const handleCustomMapSearch = () => {
    const q = customMapInput.trim();
    if (!q) return;
    setSelectedPlace(null);
    setActiveMapCat({ label: q, query: q });
  };

  const handleQuickAddFromMap = () => {
    const name = quickPlanName.trim();
    const title = name
      ? `${exploreLoc.cityLabel}: ${name}`
      : `${exploreLoc.cityLabel} — ${
          activeMapCat.query ? activeMapCat.label : 'Çevre Keşfi'
        }`;
    onAddToPlan({
      title,
      description: `Google Maps üzerinden seçilen bölge/mekan (${exploreLoc.cityLabel}). Evden çıkıp çevreni keşfetmek için harika bir mola.`,
      domain: 'outdoor_local',
      points: pendingRadiusKm >= 10 && activeMapCat.query.includes('göl') ? 3 : 2,
      durationMinutes: pendingRadiusKm >= 10 && activeMapCat.query.includes('göl') ? 90 : 45,
      meta: `${activeMapCat.label} • ${exploreLoc.cityLabel}`,
      externalUrl: name
        ? getGoogleMapsSearchExternalUrl(
            exploreLoc.lat,
            exploreLoc.lon,
            `${name} ${exploreLoc.cityLabel}`,
            pendingRadiusKm
          )
        : mapExternalUrl,
      sourceTag: 'Google Maps Keşfi',
    });
    setQuickPlanName('');
  };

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
      description: `${exploreLoc.cityLabel} çevresinde ${dist} mesafede gerçek ${p.category.toLowerCase()} noktası.`,
      domain: 'outdoor_local',
      points: isFar ? 3 : 2,
      durationMinutes: isFar ? 90 : 35,
      meta: `${p.category} • ${dist}`,
      externalUrl: getGoogleMapsPlaceUrl(p),
      sourceTag: p.source === 'google' ? 'Google Maps' : 'Mekan Keşfi',
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Üst Kontrol Paneli: Herhangi Bir Bölge Seç + KM Ayarı */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <MapPin size={20} color="var(--accent-primary)" />
              <h2 style={{ fontSize: '1.2rem' }}>Mekan & Harita Keşfi</h2>
              <span className={`badge ${googleActive ? 'badge-emerald' : 'badge-accent'}`}>
                {googleActive ? 'Google Maps API Aktif' : 'Google Maps + Hibrit Motor'}
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              İster yaşadığın yeri, ister gitmek istediğin bambaşka bir şehri/tatil beldesini seç;
              mesafeyi belirle ve çevredeki gerçek mekanları keşfet.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowApiInfo(!showApiInfo)}
            style={{ fontSize: '0.8rem' }}
          >
            <Info size={15} />
            Google Maps API Bilgisi
          </button>
        </div>

        {showApiInfo && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              marginBottom: 14,
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
            }}
          >
            <strong>Google Maps Places API hakkında:</strong> Şu an gömülü Google Maps haritası,
            yol tarifi bağlantıları ve Photon + Wikipedia GeoSearch motoru anahtarsız ve sınırsız çalışır.
            Gerçek Google Maps yıldız puanlarını (★ 4.8) ve yorum sayılarını da çekmek isterseniz, Vercel
            projenizin <em>Settings → Environment Variables</em> kısmına <code>GOOGLE_MAPS_API_KEY</code>{' '}
            eklemeniz yeterlidir; uygulama otomatik algılayıp Google Places API'ye geçer.
          </div>
        )}

        {/* Şehir / İlçe / Yer Arama */}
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
                placeholder="Şehir, ilçe veya yer yaz (ör. Sapanca, Fethiye, Kadıköy...)"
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

          {/* KM Yarıçapı ve Tara Butonu */}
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

      {/* Canlı Google Maps Kategori Araması & Gömülü Harita */}
      <div className="card" style={{ padding: 16 }}>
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
          <div>
            <div style={{ fontSize: '0.96rem', fontWeight: 700 }}>
              {selectedPlace
                ? `Haritada Seçili: ${selectedPlace.name} (${
                    selectedPlace.distanceMeters >= 1000
                      ? `${(selectedPlace.distanceMeters / 1000).toFixed(1)} km`
                      : `${selectedPlace.distanceMeters} m`
                  })`
                : activeMapCat.query
                ? `Google Maps Canlı Arama: "${activeMapCat.label}" (${exploreLoc.cityLabel})`
                : `Google Maps Görünümü: ${exploreLoc.cityLabel}`}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              Aşağıdan bir kategoriye tıkla veya arama yap — {exploreLoc.cityLabel} içindeki gerçek Google Maps mekanlarını puanlarıyla doğrudan haritada gör.
            </p>
          </div>
          <a
            href={mapExternalUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary"
            style={{ padding: '7px 12px', fontSize: '0.8rem', textDecoration: 'none' }}
          >
            <ExternalLink size={14} />
            Google Maps Uygulamasında Aç
          </a>
        </div>

        {/* Google Maps Kategori Çipleri */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {MAP_CATEGORIES.map((cat) => (
            <button
              key={cat.label}
              type="button"
              className={`chip ${
                !selectedPlace && activeMapCat.label === cat.label ? 'selected' : ''
              }`}
              onClick={() => handleSelectMapCategory(cat)}
              style={{ padding: '6px 11px', fontSize: '0.79rem' }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Serbest Google Maps Arama */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input
            type="text"
            value={customMapInput}
            onChange={(e) => setCustomMapInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCustomMapSearch()}
            placeholder={`${exploreLoc.cityLabel} içinde ara (ör. çay bahçesi, kahvaltı, köfteci, gölet...)`}
            style={{ flex: 1, minWidth: 220, padding: '8px 12px', fontSize: '0.85rem' }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCustomMapSearch}
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
          >
            <Search size={14} /> Haritada Ara
          </button>
        </div>

        <iframe
          title="Google Maps Canlı Kategori Haritası"
          src={mapEmbedUrl}
          style={{
            width: '100%',
            height: 440,
            border: '1px solid var(--border)',
            borderRadius: 12,
          }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />

        {/* Haritadan Beğenilen Mekanı Hızlı Plana Ekle */}
        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            value={quickPlanName}
            onChange={(e) => setQuickPlanName(e.target.value)}
            placeholder="Haritada beğendiğin mekanın adını yaz (boş bırakırsan seçili kategoriyi ekler)..."
            style={{ flex: 1, minWidth: 230, padding: '8px 12px', fontSize: '0.84rem' }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleQuickAddFromMap}
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
          >
            <Plus size={15} /> Bugünkü Planıma Ekle
          </button>
        </div>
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
          <input
            type="text"
            value={placeKeyword}
            onChange={(e) => setPlaceKeyword(e.target.value)}
            placeholder="Mekan adı filtrele (ör. göl, migros, park)..."
            style={{ minWidth: 230, padding: '8px 12px', fontSize: '0.85rem' }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {PLACE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`chip ${filter === f.key ? 'selected' : ''}`}
              onClick={() => setFilter(f.key)}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              {f.label} ({categoryCounts[f.key]})
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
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

                    <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
                      {place.category === 'Göl & Su Kıyısı'
                        ? `${distText} ötede doğa ve su kıyısı kaçamağı`
                        : place.category === 'Market & Fırın'
                        ? `${distText} ötede kısa yürüyüş ve taze alışveriş`
                        : `${exploreLoc.cityLabel} çevresinde ${distText} mesafede`}
                      {place.rating && (
                        <span style={{ marginLeft: 8, color: 'var(--amber)', fontWeight: 600 }}>
                          <Star size={12} style={{ display: 'inline' }} /> {place.rating.toFixed(1)}
                        </span>
                      )}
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
                      href={getGoogleMapsPlaceUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary"
                      style={{ padding: '7px 10px', fontSize: '0.78rem', textDecoration: 'none' }}
                    >
                      <Navigation size={13} /> Yol Tarifi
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
