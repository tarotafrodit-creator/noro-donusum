import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Compass,
  Gift,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  computeFreeWindows,
  getDefaultFixedBlocks,
} from '../engine/scheduleBuilder';
import {
  POPULAR_TR_LOCATIONS,
  reverseGeocode,
  searchLocation,
} from '../services/liveDiscovery';
import type {
  EnergyProfile,
  FixedBlock,
  HabitTarget,
  InterestArea,
  LocationProfile,
  PrimaryLocation,
  RewardItem,
  RiskWindow,
  TriggerEmotion,
  TriggerEnvironment,
  UserProfile,
  WorkStatus,
} from '../types';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  initialHabit: HabitTarget;
  initialRewards: RewardItem[];
  onComplete: (
    profile: UserProfile,
    habit: HabitTarget,
    rewards: RewardItem[]
  ) => void;
}

const WORK_OPTIONS: { value: WorkStatus; label: string }[] = [
  { value: 'full_time', label: 'Tam zamanlı iş' },
  { value: 'student', label: 'Öğrenci' },
  { value: 'remote', label: 'Evden çalışma' },
  { value: 'flexible', label: 'Esnek / Boş zaman ağırlıklı' },
];

const LOCATION_OPTIONS: { value: PrimaryLocation; label: string }[] = [
  { value: 'home_alone', label: 'Evde yalnız' },
  { value: 'office_school', label: 'Ofiste / Okulda' },
  { value: 'outside', label: 'Çoğunlukla dışarıda' },
  { value: 'mixed', label: 'Karışık' },
];

const RISK_WINDOWS: { value: RiskWindow; label: string }[] = [
  { value: 'morning', label: 'Sabah uyanınca' },
  { value: 'afternoon_return', label: 'İş / okul dönüşü' },
  { value: 'late_evening', label: 'Akşam saatleri' },
  { value: 'night_bed', label: 'Gece yatmadan önce' },
  { value: 'weekends', label: 'Hafta sonları' },
];

const EMOTIONS: TriggerEmotion[] = [
  'Can Sıkıntısı',
  'Stres / Kaygı',
  'Yalnızlık',
  'Aşırı Yorgunluk',
];

const ENVIRONMENTS: TriggerEnvironment[] = [
  'Yatakta telefon',
  'Gece bilgisayar başı',
  'Evde yalnızken',
  'İş/okul molası',
];

const INTERESTS: InterestArea[] = [
  'Spor / Yürüyüş',
  'Müzik',
  'Okuma',
  'Üretim / Kodlama',
  'Yemek Yapma',
  'Sosyalleşme',
];

const HABIT_PRESETS = [
  'Gece aşırı sosyal medya / kısa video kaydırma',
  'Geç saatlerde kontrolsüz abur cubur yeme',
  'Stres anında aşırı oyun / ekran kaçışı',
  'Boş zamanlarda plansız ekran tüketimi',
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  initialHabit,
  initialRewards,
  onComplete,
}) => {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [habit, setHabit] = useState<HabitTarget>(initialHabit);
  const [rewards, setRewards] = useState<RewardItem[]>(initialRewards);

  // Sabit blok ekleme state'i
  const [blockTitle, setBlockTitle] = useState('');
  const [blockStart, setBlockStart] = useState('19:00');
  const [blockEnd, setBlockEnd] = useState('20:00');

  // Konum arama state'i
  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<LocationProfile[]>([]);
  const [locSearching, setLocSearching] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  // Ödül ekleme state'i
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardType, setNewRewardType] = useState<'Ara Ödül' | 'Ana Ödül'>('Ara Ödül');

  const toggleItem = <T,>(list: T[], item: T): T[] =>
    list.includes(item) ? list.filter((i) => i !== item) : [...list, item];

  const freeSummary = useMemo(
    () =>
      computeFreeWindows(profile.wakeTime, profile.sleepTime, profile.fixedBlocks),
    [profile.wakeTime, profile.sleepTime, profile.fixedBlocks]
  );

  const freeHours = Math.floor(freeSummary.totalFreeMinutes / 60);
  const freeMins = freeSummary.totalFreeMinutes % 60;

  const handleWorkStatusSelect = (status: WorkStatus) => {
    setProfile((prev) => ({
      ...prev,
      workStatus: status,
      fixedBlocks: getDefaultFixedBlocks(status),
    }));
  };

  const handleAddFixedBlock = () => {
    const trimmed = blockTitle.trim();
    if (!trimmed) return;
    const newBlock: FixedBlock = {
      id: `fix-${Date.now()}`,
      title: trimmed,
      startTime: blockStart,
      endTime: blockEnd,
      type: 'other',
    };
    setProfile((prev) => ({
      ...prev,
      fixedBlocks: [...prev.fixedBlocks, newBlock],
    }));
    setBlockTitle('');
  };

  const handleSearchLocation = async () => {
    if (locQuery.trim().length < 2) return;
    setLocSearching(true);
    const res = await searchLocation(locQuery);
    setLocResults(res);
    setLocSearching(false);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Tarayıcı konum iznini desteklemiyor; aşağıdan şehir seçebilirsin.');
      return;
    }
    setGpsStatus('Konum alınıyor...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const label = await reverseGeocode(latitude, longitude);
        setProfile((prev) => ({
          ...prev,
          location: {
            cityLabel: label,
            lat: latitude,
            lon: longitude,
            searchRadiusKm: prev.location.searchRadiusKm || 15,
          },
        }));
        setGpsStatus(`Konum ayarlandı: ${label}`);
      },
      () => {
        setGpsStatus('Konum izni alınamadı; aşağıdan şehir/ilçe arayabilirsin.');
      },
      { timeout: 8000 }
    );
  };

  const handleAddReward = () => {
    const trimmed = newRewardTitle.trim();
    if (!trimmed) return;
    const item: RewardItem = {
      id: `rew-${Date.now()}`,
      title: trimmed,
      type: newRewardType,
      requiredPoints: newRewardType === 'Ara Ödül' ? 6 : 30,
      requiredCompletionRate: 55,
      unlocked: false,
      redeemed: false,
    };
    setRewards([...rewards, item]);
    setNewRewardTitle('');
  };

  const progress = (step / 5) * 100;

  return (
    <div
      className="container"
      style={{
        maxWidth: 780,
        paddingTop: 32,
        paddingBottom: 60,
      }}
    >
      <div style={{ marginBottom: 22 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <span className="badge badge-accent">Adım {step} / 5</span>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Tam Gün Boş Zaman & Yaşam Mimarisi Kurulumu
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="card" style={{ padding: 28 }}>
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.38rem', marginBottom: 6 }}>
                1. Hedef Alışkanlık & Tetikleyiciler
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Azaltmak istediğin davranışı ve seni en çok neyin tetiklediğini belirle;
                ardından günündeki tüm boş zamanı buna göre yeniden tasarlayacağız.
              </p>
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  marginBottom: 8,
                  color: 'var(--text-secondary)',
                }}
              >
                Hedef Davranış
              </label>
              <input
                type="text"
                value={habit.habitName}
                onChange={(e) => setHabit({ ...habit, habitName: e.target.value })}
                placeholder="Örn: Boş zamanlarımda amaçsızca video/sosyal medya kaydırmak"
                style={{ width: '100%' }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {HABIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`chip ${habit.habitName === preset ? 'selected' : ''}`}
                    onClick={() => setHabit({ ...habit, habitName: preset })}
                    style={{ fontSize: '0.82rem', padding: '7px 12px' }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                En sık hangi duygu tetikliyor?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EMOTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`chip ${habit.triggerEmotions.includes(em) ? 'selected' : ''}`}
                    onClick={() =>
                      setHabit({
                        ...habit,
                        triggerEmotions: toggleItem(habit.triggerEmotions, em),
                      })
                    }
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Tetiklenmenin gerçekleştiği temel ortam / zaman
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {ENVIRONMENTS.map((env) => (
                  <button
                    key={env}
                    type="button"
                    className={`chip ${habit.triggerEnvironments.includes(env) ? 'selected' : ''}`}
                    onClick={() =>
                      setHabit({
                        ...habit,
                        triggerEnvironments: toggleItem(habit.triggerEnvironments, env),
                      })
                    }
                  >
                    {env}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {RISK_WINDOWS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    className={`chip ${profile.highRiskWindows.includes(w.value) ? 'selected' : ''}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        highRiskWindows: toggleItem(profile.highRiskWindows, w.value),
                      })
                    }
                    style={{ fontSize: '0.82rem', padding: '7px 12px' }}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h2 style={{ fontSize: '1.38rem', marginBottom: 6 }}>
                  2. Uyku & Sabit Zaman Blokları
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                  Sabit iş, okul veya yol saatlerini çıkar; kalan tüm boş zamanını tek tek planlayalım.
                </p>
              </div>
              <div className="badge badge-emerald" style={{ padding: '8px 12px', fontSize: '0.84rem' }}>
                <Clock size={15} />
                Net Boş Zaman: {freeHours} sa {freeMins} dk
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: 12,
              }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 6 }}>
                  Uyanma Saati
                </label>
                <input
                  type="time"
                  value={profile.wakeTime}
                  onChange={(e) => setProfile({ ...profile, wakeTime: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 6 }}>
                  Uyuma Saati
                </label>
                <input
                  type="time"
                  value={profile.sleepTime}
                  onChange={(e) => setProfile({ ...profile, sleepTime: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Günlük Sabit Program Şablonu (seçince saatler otomatik dolar)
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {WORK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip ${profile.workStatus === opt.value ? 'selected' : ''}`}
                    onClick={() => handleWorkStatusSelect(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Sabit Meşguliyetlerin ({profile.fixedBlocks.length} blok)
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                {profile.fixedBlocks.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    Sabit blok yok — uyanma ile uyuma arasındaki tüm gün planlanacak!
                  </p>
                ) : (
                  profile.fixedBlocks.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: 10,
                        backgroundColor: 'var(--bg-elevated)',
                        border: '1px solid var(--border)',
                        gap: 10,
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{b.title}</span>
                        <span style={{ marginLeft: 10, fontSize: '0.82rem', color: 'var(--accent-primary)' }}>
                          {b.startTime} – {b.endTime}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() =>
                          setProfile((prev) => ({
                            ...prev,
                            fixedBlocks: prev.fixedBlocks.filter((item) => item.id !== b.id),
                          }))
                        }
                        style={{ padding: 6 }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  placeholder="Yeni sabit blok (ör. Akşam Kursu / Spor)"
                  style={{ flex: 1, minWidth: 180 }}
                />
                <input
                  type="time"
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                />
                <input
                  type="time"
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                />
                <button type="button" className="btn btn-secondary" onClick={handleAddFixedBlock}>
                  <Plus size={15} /> Ekle
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.38rem', marginBottom: 6 }}>
                3. Konum & Çevresel Keşif
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Yaşadığın semt/şehirdeki gerçek parkları, kütüphaneleri, kafeleri, müzeleri ve anlık hava durumunu çekip boş saatlerine yerleştireceğiz.
              </p>
            </div>

            <div
              style={{
                padding: '12px 16px',
                borderRadius: 12,
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="var(--accent-primary)" />
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Seçili Konum
                  </div>
                  <div style={{ fontWeight: 700 }}>{profile.location.cityLabel}</div>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleUseGps}>
                <Compass size={16} />
                Konumumu Bul (GPS)
              </button>
            </div>

            {gpsStatus && (
              <p style={{ fontSize: '0.82rem', color: 'var(--amber)' }}>{gpsStatus}</p>
            )}

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Şehir veya İlçe Ara
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearchLocation()}
                  placeholder="Örn: Üsküdar, Kızılay, Alsancak, Eskişehir..."
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSearchLocation}
                  disabled={locSearching}
                >
                  <Search size={15} />
                  {locSearching ? 'Aranıyor...' : 'Ara'}
                </button>
              </div>

              {locResults.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                  {locResults.map((res, i) => (
                    <button
                      key={`${res.lat}-${i}`}
                      type="button"
                      className="chip"
                      onClick={() => {
                        setProfile((prev) => ({
                          ...prev,
                          location: {
                            ...res,
                            searchRadiusKm: prev.location.searchRadiusKm || 15,
                          },
                        }));
                        setLocResults([]);
                      }}
                      style={{ justifyContent: 'flex-start' }}
                    >
                      <MapPin size={14} /> {res.cityLabel}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Hızlı Şehir Seçimi
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {POPULAR_TR_LOCATIONS.map((loc) => (
                  <button
                    key={loc.cityLabel}
                    type="button"
                    className={`chip ${
                      profile.location.cityLabel === loc.cityLabel ? 'selected' : ''
                    }`}
                    onClick={() =>
                      setProfile((prev) => ({
                        ...prev,
                        location: {
                          ...loc,
                          searchRadiusKm: prev.location.searchRadiusKm || loc.searchRadiusKm,
                        },
                      }))
                    }
                  >
                    {loc.cityLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Keşif Mesafesi (KM) Seçici */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  Keşif Mesafesi (Yarıçap)
                </span>
                <span className="badge badge-accent">
                  {profile.location.searchRadiusKm < 1
                    ? `${Math.round(profile.location.searchRadiusKm * 1000)} m`
                    : `${profile.location.searchRadiusKm} km`}{' '}
                  yarıçap
                </span>
              </div>

              <input
                type="range"
                min={0.5}
                max={100}
                step={0.5}
                value={profile.location.searchRadiusKm}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    location: {
                      ...prev.location,
                      searchRadiusKm: Number(e.target.value),
                    },
                  }))
                }
                style={{ width: '100%', padding: 0, accentColor: 'var(--accent-primary)' }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {[0.5, 2, 5, 15, 30, 50, 100].map((km) => (
                  <button
                    key={km}
                    type="button"
                    className={`chip ${
                      profile.location.searchRadiusKm === km ? 'selected' : ''
                    }`}
                    onClick={() =>
                      setProfile((prev) => ({
                        ...prev,
                        location: { ...prev.location, searchRadiusKm: km },
                      }))
                    }
                    style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                  >
                    {km < 1 ? `${km * 1000} m` : `${km} km`}
                  </button>
                ))}
              </div>

              <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', marginTop: 8 }}>
                {profile.location.searchRadiusKm <= 2
                  ? 'Yürüme mesafesindeki market, fırın, mahalle parkları ve yakın kafeler önerilecek.'
                  : profile.location.searchRadiusKm < 15
                  ? 'Yakın çevredeki market/parklara ek olarak semt kütüphaneleri, müzeler ve spor alanları dahil edilir.'
                  : 'Hem 100m–2km yürüme keşifleri (market/fırın/park) hem de göller, tabiat parkları, şelaleler ve günübirlik kaçamaklar dahil!'}
              </p>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Boş zamanlarının çoğunu nerede geçiriyorsun?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {LOCATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip ${profile.primaryLocation === opt.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, primaryLocation: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.38rem', marginBottom: 6 }}>
                4. Temel Öz-Bakım, İlgi Alanları & Enerji
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Yemek saatleri, uyku hazırlığı ve seni besleyen alanları ekleyelim.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setProfile((prev) => ({
                  ...prev,
                  includeMealsAndBasics: !prev.includeMealsAndBasics,
                }))
              }
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '14px 16px',
                borderRadius: 12,
                backgroundColor: profile.includeMealsAndBasics
                  ? 'var(--accent-soft)'
                  : 'var(--bg-elevated)',
                border: `1px solid ${
                  profile.includeMealsAndBasics ? 'var(--accent-primary)' : 'var(--border)'
                }`,
                textAlign: 'left',
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  backgroundColor: profile.includeMealsAndBasics
                    ? 'var(--accent-primary)'
                    : 'transparent',
                  border: '2px solid var(--accent-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-text)',
                  flexShrink: 0,
                }}
              >
                {profile.includeMealsAndBasics && <Check size={14} />}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.93rem' }}>
                  Kahvaltı, Öğle/Akşam Yemeği ve Uyku Hazırlığını Planıma Dahil Et
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Her öğün bloğunda pratik yemek fikri de otomatik önerilir; temel öz-bakım atlanmaz.
                </div>
              </div>
            </button>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Öncelik vermek istediğin alanlar (sistem yine de sürpriz fikirler sunacak)
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {INTERESTS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${profile.interests.includes(item) ? 'selected' : ''}`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        interests: toggleItem(profile.interests, item),
                      })
                    }
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 8 }}>
                Gün sonunda hangi yorgunluk daha ağır basıyor?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(
                  [
                    { value: 'mental', label: 'Zihinsel yorgunluk (ekran/odak yorgunluğu)' },
                    { value: 'physical', label: 'Fiziksel yorgunluk' },
                    { value: 'balanced', label: 'Dengeli / Değişken' },
                  ] as { value: EnergyProfile; label: string }[]
                ).map((e) => (
                  <button
                    key={e.value}
                    type="button"
                    className={`chip ${profile.energyProfile === e.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, energyProfile: e.value })}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.38rem', marginBottom: 6 }}>
                5. Ödül Kataloğu Kurulumu
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Planlanan blokların sadece <strong>%55'ini</strong> tamamlaman ödül kilidini açmak için yeterli.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rewards.map((rew) => (
                <div
                  key={rew.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 12,
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Gift size={18} color="var(--amber)" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{rew.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {rew.type} • {rew.requiredPoints} Puan
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setRewards(rewards.filter((r) => r.id !== rew.id))}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={newRewardTitle}
                onChange={(e) => setNewRewardTitle(e.target.value)}
                placeholder="Yeni ödül ekle (ör. Sevdiğim kitapçıda kahve)"
                style={{ flex: 1, minWidth: 200 }}
              />
              <select
                value={newRewardType}
                onChange={(e) => setNewRewardType(e.target.value as 'Ara Ödül' | 'Ana Ödül')}
              >
                <option value="Ara Ödül">Ara Ödül (6 Puan)</option>
                <option value="Ana Ödül">Ana Ödül (30 Puan)</option>
              </select>
              <button type="button" className="btn btn-secondary" onClick={handleAddReward}>
                <Plus size={16} />
                Ekle
              </button>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 28,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          {step > 1 ? (
            <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} />
              Geri
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onComplete(profile, habit, rewards)}
            >
              <Sparkles size={16} />
              Varsayılanlarla Hızlı Başla
            </button>
          )}

          {step < 5 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>
              Devam Et
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onComplete(profile, habit, rewards)}
            >
              <Check size={16} />
              Tam Gün Planımı Oluştur
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
