import React from 'react';
import { Brain, Flame, Moon, RotateCcw, Sun } from 'lucide-react';
import type { ThemeMode } from '../types';
import { getPhaseInfo } from '../engine/personalization';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCrisis: () => void;
  onResetOnboarding?: () => void;
  currentPhase: 1 | 2 | 3 | 4;
  cleanDays: number;
  showActions: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onOpenCrisis,
  onResetOnboarding,
  currentPhase,
  cleanDays,
  showActions,
}) => {
  const phaseInfo = getPhaseInfo(currentPhase);

  return (
    <header
      style={{
        borderBottom: '1px solid var(--border)',
        backgroundColor: 'var(--bg-secondary)',
        position: 'sticky',
        top: 0,
        zIndex: 30,
        backdropFilter: 'blur(10px)',
      }}
    >
      <div
        className="container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 14,
          paddingBottom: 14,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Brain size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ fontSize: '1.12rem', fontWeight: 700 }}>Nöro-Dönüşüm</h1>
              {showActions && (
                <span className="badge badge-accent hide-mobile">
                  Faz {currentPhase}: {phaseInfo.title}
                </span>
              )}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {showActions
                ? `${cleanDays}. Gün • Nöroplastisite & Davranışsal Koçluk`
                : 'Kişiselleştirilmiş Alışkanlık Yeniden Yapılandırma'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {showActions && (
            <button className="btn btn-crisis" onClick={onOpenCrisis}>
              <Flame size={17} />
              <span>Şimdi İstek Geldi</span>
            </button>
          )}

          <button
            className="btn btn-secondary"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            style={{ padding: '10px 12px' }}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {showActions && onResetOnboarding && (
            <button
              className="btn btn-ghost"
              onClick={onResetOnboarding}
              title="Profili yeniden yapılandır"
              style={{ padding: '10px 10px' }}
            >
              <RotateCcw size={17} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
