import React from 'react';
import { Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { RECOVERY_PHASES } from '../engine/personalization';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenCrisis: () => void;
  onResetOnboarding?: () => void;
  currentPhase: 1 | 2 | 3 | 4;
  cleanDays: number;
  showActions: boolean;
  screenTitle?: string;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onResetOnboarding,
  currentPhase,
  cleanDays,
  showActions,
  screenTitle = 'Nöro-Dönüşüm',
}) => {
  const phaseInfo = RECOVERY_PHASES.find((p) => p.phase === currentPhase);
  const shortPhase = phaseInfo ? phaseInfo.title.split(':')[0] : `Faz ${currentPhase}`;

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        backgroundColor: 'var(--bg-app)',
        paddingTop: 'max(10px, env(safe-area-inset-top, 10px))',
      }}
    >
      <div
        style={{
          maxWidth: 780,
          margin: '0 auto',
          padding: '6px 16px 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        {/* Sol Daire Buton: Profil / Kurulum */}
        {showActions && onResetOnboarding ? (
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onResetOnboarding}
            title="Profil ve Hedefleri Düzenle"
            aria-label="Profil ve Hedefleri Düzenle"
          >
            <SlidersHorizontal size={18} />
          </button>
        ) : (
          <div style={{ width: 42, height: 42 }} />
        )}

        {/* Orta Başlık */}
        <div style={{ textAlign: 'center', minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontWeight: 700,
              fontSize: '1.02rem',
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {screenTitle}
          </div>
          {showActions && (
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              {cleanDays}. Gün • {shortPhase}
            </div>
          )}
        </div>

        {/* Sağ Daire Buton: Tema Değiştir */}
        <button
          type="button"
          className="icon-circle-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Sıcak Aydınlık Mod' : 'Koyu Mod'}
          aria-label="Tema Değiştir"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
};
