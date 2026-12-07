import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  Clock,
  Compass,
  Gift,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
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
  onGoogleSignIn?: () => void;
  isCloudConfigured?: boolean;
  isSignedIn?: boolean;
  onCompleteWithGoogle?: (
    profile: UserProfile,
    habit: HabitTarget,
    rewards: RewardItem[]
  ) => void;
  authBusy?: boolean;
}

const WORK_OPTIONS: { value: WorkStatus; label: string }[] = [
  { value: 'full_time', label: 'Tam zamanlı iş' },
  { value: 'student', label: 'Öğrenci' },
  { value: 'remote', label: 'Evden çalışma' },
  { value: 'flexible', label: 'Esnek / Boş zaman' },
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

const ENERGY_OPTIONS: { value: EnergyProfile; label: string; desc: string }[] = [
  {
    value: 'balanced',
    label: 'Dengeli Akış',
    desc: 'Zihinsel, fiziksel ve dış mekan görevlerini harmanlar.',
  },
  {
    value: 'physical',
    label: 'Hareket Odaklı',
    desc: 'Yürüyüş, spor ve dışarı çıkmayı öne alır.',
  },
  {
    value: 'mental',
    label: 'Sakin & Zihinsel',
    desc: 'Okuma, müzik, yazma ve sakin rutinlere odaklanır.',
  },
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
  onGoogleSignIn,
  isCloudConfigured = false,
  isSignedIn = false,
  onCompleteWithGoogle,
  authBusy = false,
}) => {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [habit, setHabit] = useState<HabitTarget>(initialHabit);
  const [rewards, setRewards] = useState<RewardItem[]>(initialRewards);

  const [blockTitle, setBlockTitle] = useState('');
  const [blockStart, setBlockStart] = useState('19:00');
  const [blockEnd, setBlockEnd] = useState('20:00');

  const [locQuery, setLocQuery] = useState('');
  const [locResults, setLocResults] = useState<LocationProfile[]>([]);
  const [locSearching, setLocSearching] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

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

  /* Karşılama Ekranı (Step 0) */
  if (step === 0) {
    return (
      <div
        style={{
          maxWidth: 520,
          margin: '0 auto',
          padding: '18px 16px 40px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
        }}
      >
        {/* Yumuşak Sıcak İllüstrasyon Kartı */}
        <div
          className="card"
          style={{
            width: '100%',
            padding: '28px 20px',
            borderRadius: 30,
            background:
              'radial-gradient(circle at 50% 30%, rgba(242, 139, 91, 0.24), var(--bg-card) 72%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 18,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              width: '100%',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '7px 13px',
                fontSize: '0.78rem',
                fontWeight: 700,
                boxShadow: 'var(--shadow-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <MapPin size={14} color="var(--accent-primary)" />
              Gerçek Mekanlar
            </span>

            <span
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '7px 13px',
                fontSize: '0.78rem',
                fontWeight: 700,
                boxShadow: 'var(--shadow-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ShieldCheck size={14} color="var(--emerald)" />
              15 dk Kriz Kalkanı
            </span>
          </div>

          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 32,
              backgroundColor: 'var(--dark-surface)',
              color: 'var(--dark-surface-ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-md)',
              margin: '6px 0',
            }}
          >
            <Brain size={54} color="#F28B5B" strokeWidth={1.9} />
          </div>

          <span
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 999,
              padding: '7px 14px',
              fontSize: '0.78rem',
              fontWeight: 700,
              boxShadow: 'var(--shadow-sm)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Sparkles size={14} color="var(--accent-primary)" />
            %55 Esnek Ödül Sistemi
          </span>
        </div>

        <div style={{ textAlign: 'center', padding: '0 8px' }}>
          <h1
            style={{
              fontSize: '2.05rem',
              lineHeight: 1.12,
              fontWeight: 800,
              marginBottom: 10,
            }}
          >
            Günün, Yeniden Tasarlandı.
          </h1>
          <p
            style={{
              color: 'var(--text-secondary)',
              fontSize: '0.94rem',
              maxWidth: 380,
              margin: '0 auto',
            }}
          >
            Amaçsız kaydırma yerine bulunduğun yere, hava durumuna ve saatine göre gerçekçi bir yaşam planı.
          </p>
        </div>

        {/* Minimal İlerleme Noktaları */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 18,
              height: 6,
              borderRadius: 99,
              backgroundColor: 'var(--text-primary)',
            }}
          />
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 99,
              backgroundColor: 'var(--border-strong)',
            }}
          />
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 99,
              backgroundColor: 'var(--border-strong)',
            }}
          />
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn btn-dark"
            onClick={() => setStep(1)}
            style={{ width: '100%', padding: '15px 20px', fontSize: '1rem' }}
          >
            Hemen Başla
            <ArrowRight size={18} />
          </button>

          {onGoogleSignIn && isCloudConfigured && !isSignedIn && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onGoogleSignIn}
              disabled={authBusy}
              style={{ width: '100%', padding: '13px 18px' }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-2H12Z"
                />
                <path
                  fill="#34A853"
                  d="M3.6 7.5 6.8 9.8C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5Z"
                />
                <path
                  fill="#FBBC05"
                  d="M12 21.5c2.5 0 4.6-.8 6.1-2.3l-2.8-2.3c-.8.5-1.8.9-3.3.9-3.9 0-5.2-2.6-5.5-3.9l-3.2 2.5c1.5 3 4.6 5.1 8.7 5.1Z"
                />
                <path
                  fill="#4285F4"
                  d="M21.1 12.2c0-.6-.1-1.1-.2-2H12v3.9h5.5c-.3 1.2-1 2.2-2.2 2.9l2.8 2.3c1.7-1.6 3-3.9 3-7.1Z"
                />
              </svg>
              <span>
                {authBusy ? 'Google’a yönlendiriliyor...' : 'Google ile Giriş Yap (Mevcut Hesabını Getir)'}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const totalSteps = !isSignedIn && isCloudConfigured ? 6 : 5;
  const progress = (step / totalSteps) * 100;

  return (
    <div
      style={{
        maxWidth: 720,
        margin: '0 auto',
        padding: '12px 16px 56px',
      }}
    >
      <div style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <span className="badge badge-accent">Adım {step} / {totalSteps}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            Kişisel Gün Mimarisi
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="card" style={{ padding: '22px 20px' }}>
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
                1. Hedef Alışkanlık & Tetikleyiciler
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Azaltmak istediğin davranışı ve seni neyin tetiklediğini seç.
              </p>
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  marginBottom: 8,
                  color: 'var(--text-secondary)',
                }}
              >
                Hedef Davranış
              </label>
              <input
                className="input"
                type="text"
                value={habit.habitName}
                onChange={(e) => setHabit({ ...habit, habitName: e.target.value })}
                placeholder="Örn: Boş zamanlarımda amaçsızca video kaydırmak"
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {HABIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`chip ${habit.habitName === preset ? 'chip-selected' : ''}`}
                    onClick={() => setHabit({ ...habit, habitName: preset })}
                    style={{ fontSize: '0.8rem', padding: '7px 12px' }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                En sık hangi duygu tetikliyor?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EMOTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`chip ${habit.triggerEmotions.includes(em) ? 'chip-selected' : ''}`}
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
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Hangi ortam / anda istek yükseliyor?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {ENVIRONMENTS.map((env) => (
                  <button
                    key={env}
                    type="button"
                    className={`chip ${
                      habit.triggerEnvironments.includes(env) ? 'chip-selected' : ''
                    }`}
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
            </div>

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Günün en riskli pencereleri
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {RISK_WINDOWS.map((win) => (
                  <button
                    key={win.value}
                    type="button"
                    className={`chip ${
                      profile.highRiskWindows.includes(win.value) ? 'chip-selected' : ''
                    }`}
                    onClick={() =>
                      setProfile({
                        ...profile,
                        highRiskWindows: toggleItem(profile.highRiskWindows, win.value),
                      })
                    }
                  >
                    {win.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
                2. Günlük Tempo & Sabit Saatler
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Sabit iş/okul saatlerin dışında kalan net boş zamanına göre plan üretiriz.
              </p>
            </div>

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Çalışma / Yaşam Düzenin
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {WORK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip ${profile.workStatus === opt.value ? 'chip-selected' : ''}`}
                    onClick={() => handleWorkStatusSelect(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 6 }}>
                  Uyanış Saati
                </label>
                <input
                  className="input"
                  type="time"
                  value={profile.wakeTime}
                  onChange={(e) => setProfile({ ...profile, wakeTime: e.target.value })}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 6 }}>
                  Uyku Saati
                </label>
                <input
                  className="input"
                  type="time"
                  value={profile.sleepTime}
                  onChange={(e) => setProfile({ ...profile, sleepTime: e.target.value })}
                />
              </div>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: 16,
                backgroundColor: 'var(--bg-elevated)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Clock size={18} color="var(--accent-primary)" />
              <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                Planlanabilir Net Boş Zaman: {freeHours} saat {freeMins} dakika
              </span>
            </div>

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Sabit Saatlerin ({profile.fixedBlocks.length})
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                {profile.fixedBlocks.map((fb) => (
                  <div
                    key={fb.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 14,
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                      {fb.startTime}–{fb.endTime} • {fb.title}
                    </span>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        setProfile((prev) => ({
                          ...prev,
                          fixedBlocks: prev.fixedBlocks.filter((b) => b.id !== fb.id),
                        }))
                      }
                      style={{ padding: 4 }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  type="text"
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  placeholder="Sabit blok ekle (örn: Mesai / Ders)"
                  style={{ flex: 1, minWidth: 180 }}
                />
                <input
                  className="input"
                  type="time"
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  style={{ width: 112 }}
                />
                <input
                  className="input"
                  type="time"
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  style={{ width: 112 }}
                />
                <button type="button" className="btn btn-secondary" onClick={handleAddFixedBlock}>
                  <Plus size={15} />
                  Ekle
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
                3. Konumun & Keşif Yarıçapı
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Gerçek park, göl, müze, kafe ve fırın önerileri konumuna göre getirilir.
              </p>
            </div>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: 16,
                backgroundColor: 'var(--bg-elevated)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="var(--accent-primary)" />
                <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  Seçili Konum: {profile.location.cityLabel}
                </span>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleUseGps}>
                <Compass size={14} />
                GPS ile Bul
              </button>
            </div>

            {gpsStatus && (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{gpsStatus}</p>
            )}

            <div className="search-bar-pill">
              <Search size={17} color="var(--text-muted)" />
              <input
                type="text"
                value={locQuery}
                onChange={(e) => setLocQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchLocation()}
                placeholder="Şehir veya ilçe ara (ör. Tire, Kadıköy, Sapanca...)"
              />
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={handleSearchLocation}
                disabled={locSearching}
              >
                {locSearching ? '...' : 'Bul'}
              </button>
            </div>

            {locResults.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {locResults.map((res) => (
                  <button
                    key={`${res.lat}-${res.lon}`}
                    type="button"
                    className="chip chip-coral"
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
                  >
                    <MapPin size={13} />
                    {res.cityLabel}
                  </button>
                ))}
              </div>
            )}

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Hızlı Şehir Seçimi
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {POPULAR_TR_LOCATIONS.map((loc) => (
                  <button
                    key={loc.cityLabel}
                    type="button"
                    className={`chip ${
                      profile.location.cityLabel === loc.cityLabel ? 'chip-selected' : ''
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

            <div
              style={{
                padding: '14px 16px',
                borderRadius: 16,
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>
                  Keşif Mesafesi (Yarıçap)
                </span>
                <span className="badge badge-accent">
                  {profile.location.searchRadiusKm < 1
                    ? `${Math.round(profile.location.searchRadiusKm * 1000)} m`
                    : `${profile.location.searchRadiusKm} km`}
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
                style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {[0.5, 2, 5, 15, 30, 50, 100].map((km) => (
                  <button
                    key={km}
                    type="button"
                    className={`chip ${
                      profile.location.searchRadiusKm === km ? 'chip-selected' : ''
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
            </div>

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Boş zamanlarının çoğunu nerede geçiriyorsun?
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {LOCATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`chip ${profile.primaryLocation === opt.value ? 'chip-selected' : ''}`}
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
              <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
                4. Öz-Bakım, İlgi Alanları & Enerji
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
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
                borderRadius: 16,
                backgroundColor: profile.includeMealsAndBasics
                  ? 'var(--accent-primary-soft)'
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
                  borderRadius: 7,
                  backgroundColor: profile.includeMealsAndBasics
                    ? 'var(--accent-primary)'
                    : 'transparent',
                  border: '2px solid var(--accent-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  flexShrink: 0,
                }}
              >
                {profile.includeMealsAndBasics && <Check size={14} />}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  Öğünler ve Uyku Hazırlığını Planıma Dahil Et
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Kahvaltı, öğle/akşam yemeği ve gevşeme rutinleri atlanmaz.
                </div>
              </div>
            </button>

            <div>
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Öncelik vermek istediğin alanlar
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {INTERESTS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${profile.interests.includes(item) ? 'chip-selected' : ''}`}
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
              <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 8 }}>
                Enerji Profilin
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {ENERGY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setProfile({ ...profile, energyProfile: opt.value })}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 16,
                      textAlign: 'left',
                      backgroundColor:
                        profile.energyProfile === opt.value
                          ? 'var(--accent-primary-soft)'
                          : 'var(--bg-elevated)',
                      border: `1px solid ${
                        profile.energyProfile === opt.value
                          ? 'var(--accent-primary)'
                          : 'var(--border)'
                      }`,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{opt.label}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
                5. Kişisel Ödül Menün
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Günlük %55 barajını geçtiğinde kendini suçluluk duymadan ödüllendir.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {rewards.map((rew) => (
                <div
                  key={rew.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 14px',
                    borderRadius: 16,
                    backgroundColor: 'var(--bg-elevated)',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Gift size={18} color="var(--accent-primary)" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{rew.title}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {rew.type} • {rew.requiredPoints} Puan
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost"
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
                className="input"
                type="text"
                value={newRewardTitle}
                onChange={(e) => setNewRewardTitle(e.target.value)}
                placeholder="Yeni ödül ekle (ör. Sevdiğim yerde kahve)"
                style={{ flex: 1, minWidth: 190 }}
              />
              <select
                className="select"
                value={newRewardType}
                onChange={(e) => setNewRewardType(e.target.value as 'Ara Ödül' | 'Ana Ödül')}
                style={{ width: 160 }}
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

        {step === 6 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 16,
              padding: '10px 4px',
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={32} />
            </div>

            <div>
              <h2 style={{ fontSize: '1.36rem', marginBottom: 6 }}>
                Planın Hazır! Hesabını Oluştur
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: 420 }}>
                Verdiğin cevaplar kaybolmasın ve telefon/bilgisayar değiştiğinde bile planın,
                ödüllerin ve ilerlemen seninle kalsın diye Google hesabınla kaydet.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              <span className="badge badge-stone">
                <MapPin size={13} color="var(--accent-primary)" />
                {profile.location.cityLabel}
              </span>
              <span className="badge badge-stone">
                <Clock size={13} color="var(--emerald)" />
                Net Boş Zaman: {freeHours} sa {freeMins} dk
              </span>
              <span className="badge badge-stone">
                <Gift size={13} color="var(--amber)" />
                {rewards.length} ödül
              </span>
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                marginTop: 6,
              }}
            >
              <button
                type="button"
                className="btn btn-dark"
                onClick={() =>
                  onCompleteWithGoogle
                    ? onCompleteWithGoogle(profile, habit, rewards)
                    : onComplete(profile, habit, rewards)
                }
                disabled={authBusy}
                style={{ width: '100%', padding: '15px 20px', fontSize: '0.98rem' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-2H12Z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.6 7.5 6.8 9.8C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.5c2.5 0 4.6-.8 6.1-2.3l-2.8-2.3c-.8.5-1.8.9-3.3.9-3.9 0-5.2-2.6-5.5-3.9l-3.2 2.5c1.5 3 4.6 5.1 8.7 5.1Z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.1 12.2c0-.6-.1-1.1-.2-2H12v3.9h5.5c-.3 1.2-1 2.2-2.2 2.9l2.8 2.3c1.7-1.6 3-3.9 3-7.1Z"
                  />
                </svg>
                <span>
                  {authBusy ? 'Google’a yönlendiriliyor...' : 'Google ile Kaydet & Başla'}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onComplete(profile, habit, rewards)}
                disabled={authBusy}
                style={{ width: '100%', fontSize: '0.84rem' }}
              >
                Şimdilik Misafir Olarak Devam Et
              </button>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 24,
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setStep(step - 1)}
          >
            <ArrowLeft size={16} />
            Geri
          </button>

          {step < totalSteps ? (
            <button type="button" className="btn btn-dark" onClick={() => setStep(step + 1)}>
              Devam Et
              <ArrowRight size={16} />
            </button>
          ) : step === 5 && totalSteps === 5 ? (
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => onComplete(profile, habit, rewards)}
            >
              <Check size={16} />
              Planımı Oluştur
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
