import React, { useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';

interface AuthGateProps {
  isConfigured: boolean;
  authBusy: boolean;
  onGoogleSignIn: () => void;
  onEmailSignUp: (
    email: string,
    password: string,
    fullName?: string
  ) => Promise<{ needsEmailConfirmation: boolean; error?: string }>;
  onEmailSignIn: (email: string, password: string) => Promise<{ error?: string }>;
}

const GoogleMark: React.FC = () => (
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
);

export const AuthGate: React.FC<AuthGateProps> = ({
  isConfigured,
  authBusy,
  onGoogleSignIn,
  onEmailSignUp,
  onEmailSignIn,
}) => {
  const [view, setView] = useState<'landing' | 'signup' | 'login'>('landing');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const busy = authBusy || submitting;

  const openView = (next: 'landing' | 'signup' | 'login') => {
    setErrorMsg(null);
    setInfoMsg(null);
    setView(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim()) {
      setErrorMsg('Lütfen e-posta adresini gir.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Şifren en az 6 karakter olmalı.');
      return;
    }

    setSubmitting(true);
    try {
      if (view === 'signup') {
        const res = await onEmailSignUp(email, password, fullName);
        if (res.error) {
          setErrorMsg(res.error);
        } else if (res.needsEmailConfirmation) {
          setInfoMsg(
            'Kayıt oluşturuldu! E-posta kutuna gelen doğrulama bağlantısına tıklayıp "Giriş Yap" ekranından devam edebilirsin.'
          );
          setView('login');
        }
      } else if (view === 'login') {
        const res = await onEmailSignIn(email, password);
        if (res.error) {
          setErrorMsg(res.error);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (view === 'landing') {
    return (
      <div
        style={{
          maxWidth: 460,
          margin: '0 auto',
          padding: '20px 16px 40px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* Sıcak Minimalist Hero Kartı */}
        <section
          className="card"
          style={{
            padding: '22px 18px',
            borderRadius: 28,
            background:
              'radial-gradient(circle at 50% 32%, rgba(242, 139, 91, 0.22), var(--bg-card) 74%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '6px 12px',
                fontSize: '0.76rem',
                fontWeight: 700,
                boxShadow: 'var(--shadow-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <MapPin size={13} color="var(--accent-primary)" />
              Gerçek Mekanlar
            </span>

            <span
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '6px 12px',
                fontSize: '0.76rem',
                fontWeight: 700,
                boxShadow: 'var(--shadow-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ShieldCheck size={13} color="var(--emerald)" />
              15 dk Kriz Kalkanı
            </span>
          </div>

          <img
            src="/app-icon.png"
            alt="Nöro-Dönüşüm"
            style={{
              width: 92,
              height: 92,
              borderRadius: 24,
              objectFit: 'cover',
              boxShadow: 'var(--shadow-md)',
              border: '1px solid var(--border)',
              margin: '4px 0',
            }}
          />

          <div style={{ textAlign: 'center' }}>
            <span className="badge badge-accent" style={{ marginBottom: 8 }}>
              Nöro-Dönüşüm
            </span>
            <h1 style={{ fontSize: '1.8rem', lineHeight: 1.14, marginBottom: 8 }}>
              Günün, Yeniden Tasarlandı.
            </h1>
            <p
              style={{
                fontSize: '0.9rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.5,
                maxWidth: 370,
                margin: '0 auto',
              }}
            >
              Amaçsız ekran kaydırma yerine bulunduğun konuma, hava durumuna ve boş saatlerine göre sana özel, gerçekçi bir günlük yaşam planı kurar.
            </p>
          </div>
        </section>

        {/* Kısa Özellik Özeti */}
        <section
          className="card"
          style={{
            padding: '14px 16px',
            borderRadius: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 11,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <MapPin size={17} />
            </div>
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Konumuna özel park, göl, müze ve yürüyüş rotaları
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: 'var(--emerald-soft)',
                color: 'var(--emerald)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={17} />
            </div>
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Dürtü anında 15 dakikalık nefes ve kriz kalkanı
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                backgroundColor: 'var(--amber-soft)',
                color: 'var(--amber)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Sparkles size={17} />
            </div>
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Mükemmeliyet baskısı olmadan %55 esnek ödül sistemi
            </span>
          </div>
        </section>

        {/* Alt Aksiyon Butonları */}
        {!isConfigured ? (
          <div
            style={{
              padding: 14,
              borderRadius: 14,
              backgroundColor: 'var(--rose-soft)',
              color: 'var(--rose)',
              fontSize: '0.84rem',
              fontWeight: 600,
              textAlign: 'center',
            }}
          >
            Supabase yapılandırması bulunamadı (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="btn btn-dark"
              onClick={onGoogleSignIn}
              disabled={busy}
              style={{ width: '100%', padding: '14px 18px', fontSize: '0.96rem' }}
            >
              <GoogleMark />
              <span>{authBusy ? 'Google’a yönlendiriliyor...' : 'Google ile Devam Et'}</span>
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openView('signup')}
              disabled={busy}
              style={{ width: '100%', padding: '13px 18px', fontSize: '0.94rem' }}
            >
              Kayıt Ol
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openView('login')}
              disabled={busy}
              style={{ width: '100%', padding: '12px 18px', fontSize: '0.92rem' }}
            >
              Giriş Yap
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        maxWidth: 460,
        margin: '0 auto',
        padding: '18px 16px 48px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => openView('landing')}
          disabled={busy}
        >
          <ArrowLeft size={15} />
          Geri
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 10,
        }}
      >
        <img
          src="/app-icon.png"
          alt="Nöro-Dönüşüm"
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            objectFit: 'cover',
            boxShadow: 'var(--shadow-sm)',
            border: '1px solid var(--border)',
          }}
        />
        <div>
          <h1 style={{ fontSize: '1.45rem', lineHeight: 1.2 }}>
            {view === 'signup' ? 'Hesap Oluştur' : 'Tekrar Hoş Geldin'}
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            {view === 'signup'
              ? 'E-posta ile hesabını oluştur, sonra 5 kısa soruyla planını kuralım.'
              : 'Kayıtlı planına ve gelişim verilerine devam et.'}
          </p>
        </div>
      </div>

      <section
        className="card"
        style={{
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <form
          onSubmit={(e) => void handleSubmit(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          {view === 'signup' && (
            <div style={{ position: 'relative' }}>
              <UserIcon
                size={16}
                style={{
                  position: 'absolute',
                  left: 14,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="input"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Adın (isteğe bağlı)"
                autoComplete="name"
                style={{ paddingLeft: 40 }}
              />
            </div>
          )}

          <div style={{ position: 'relative' }}>
            <Mail
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-posta adresin"
              autoComplete="email"
              required
              style={{ paddingLeft: 40 }}
            />
          </div>

          <div style={{ position: 'relative' }}>
            <Lock
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Şifren (en az 6 karakter)"
              autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              style={{ paddingLeft: 40 }}
            />
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                backgroundColor: 'var(--rose-soft)',
                color: 'var(--rose)',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                backgroundColor: 'var(--emerald-soft)',
                color: 'var(--emerald)',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-dark"
            disabled={busy}
            style={{ width: '100%', padding: '14px 18px', marginTop: 4 }}
          >
            {submitting
              ? 'İşleniyor...'
              : view === 'signup'
              ? 'Kayıt Ol'
              : 'Giriş Yap'}
          </button>
        </form>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: 'var(--text-muted)',
            fontSize: '0.78rem',
            fontWeight: 600,
          }}
        >
          <span style={{ flex: 1, height: 1, backgroundColor: 'var(--border)' }} />
          <span>veya</span>
          <span style={{ flex: 1, height: 1, backgroundColor: 'var(--border)' }} />
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onGoogleSignIn}
          disabled={busy}
          style={{ width: '100%', padding: '12px 16px' }}
        >
          <GoogleMark />
          <span>{authBusy ? 'Google’a yönlendiriliyor...' : 'Google ile Devam Et'}</span>
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => openView(view === 'signup' ? 'login' : 'signup')}
          disabled={busy}
          style={{ width: '100%', fontSize: '0.84rem' }}
        >
          {view === 'signup'
            ? 'Zaten hesabın var mı? Giriş Yap'
            : 'Hesabın yok mu? Kayıt Ol'}
        </button>
      </section>
    </div>
  );
};
