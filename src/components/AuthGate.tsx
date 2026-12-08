import React, { useState } from 'react';
import { Lock, Mail, User as UserIcon } from 'lucide-react';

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
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const busy = authBusy || submitting;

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
      if (mode === 'signup') {
        const res = await onEmailSignUp(email, password, fullName);
        if (res.error) {
          setErrorMsg(res.error);
        } else if (res.needsEmailConfirmation) {
          setInfoMsg(
            'Kayıt oluşturuldu! E-posta kutuna gelen doğrulama bağlantısına tıklayıp "Giriş Yap" sekmesinden devam edebilirsin.'
          );
          setMode('login');
        }
      } else {
        const res = await onEmailSignIn(email, password);
        if (res.error) {
          setErrorMsg(res.error);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: 460,
        margin: '0 auto',
        padding: '18px 16px 48px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      {/* Logo & Başlık */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 10,
          paddingTop: 6,
        }}
      >
        <img
          src="/app-icon.png"
          alt="Nöro-Dönüşüm"
          style={{
            width: 84,
            height: 84,
            borderRadius: 22,
            objectFit: 'cover',
            boxShadow: 'var(--shadow-md)',
            border: '1px solid var(--border)',
          }}
        />
        <div>
          <h1 style={{ fontSize: '1.65rem', lineHeight: 1.15 }}>Nöro-Dönüşüm</h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            Günün, yeniden tasarlandı.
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
            Supabase yapılandırması bulunamadı (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`).
          </div>
        ) : (
          <>
            {/* Google ile Devam Et */}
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
              <span>veya e-posta ile</span>
              <span style={{ flex: 1, height: 1, backgroundColor: 'var(--border)' }} />
            </div>

            {/* Kayıt Ol / Giriş Yap Sekmeleri */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                padding: 4,
                borderRadius: 999,
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: 999,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  backgroundColor: mode === 'signup' ? 'var(--bg-card)' : 'transparent',
                  color: mode === 'signup' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: mode === 'signup' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                Kayıt Ol
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: 999,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  backgroundColor: mode === 'login' ? 'var(--bg-card)' : 'transparent',
                  color: mode === 'login' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: mode === 'login' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                Giriş Yap
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              {mode === 'signup' && (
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
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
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
                className="btn btn-primary"
                disabled={busy}
                style={{ width: '100%', padding: '13px 18px', marginTop: 2 }}
              >
                {submitting
                  ? 'İşleniyor...'
                  : mode === 'signup'
                  ? 'Hesap Oluştur'
                  : 'Giriş Yap'}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
};
