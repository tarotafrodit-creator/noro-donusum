import React from 'react';
import { BrainCircuit, CalendarCheck, Compass, Flame, MapPin } from 'lucide-react';

export type AppTab = 'plan' | 'places' | 'discover' | 'neuro';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCrisis: () => void;
  unlockedRewardsCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCrisis,
  unlockedRewardsCount = 0,
}) => {
  return (
    <nav className="bottom-nav-wrap" aria-label="Alt Menü">
      <div className="bottom-nav">
        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'places' ? 'active' : ''}`}
          onClick={() => onSelectTab('places')}
        >
          <MapPin size={20} strokeWidth={activeTab === 'places' ? 2.4 : 1.9} />
          <span>Mekanlar</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'discover' ? 'active' : ''}`}
          onClick={() => onSelectTab('discover')}
        >
          <Compass size={20} strokeWidth={activeTab === 'discover' ? 2.4 : 1.9} />
          <span>Keşif</span>
        </button>

        <button
          type="button"
          className="bottom-nav-crisis"
          onClick={() => onSelectTab('plan')}
          aria-label="Günlük Planım"
        >
          <div className="bottom-nav-crisis-pill">
            <CalendarCheck size={22} strokeWidth={activeTab === 'plan' ? 2.4 : 2.1} />
          </div>
          <span className="bottom-nav-crisis-label">Plan</span>
        </button>

        <button
          type="button"
          className="bottom-nav-btn"
          onClick={onOpenCrisis}
          aria-label="Şimdi İstek Geldi - Acil Destek"
        >
          <Flame size={20} strokeWidth={2} color="var(--accent-primary)" />
          <span>Kriz</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-btn ${activeTab === 'neuro' ? 'active' : ''}`}
          onClick={() => onSelectTab('neuro')}
          style={{ position: 'relative' }}
        >
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <BrainCircuit size={20} strokeWidth={activeTab === 'neuro' ? 2.4 : 1.9} />
            {unlockedRewardsCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -2,
                  right: -4,
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
            )}
          </div>
          <span>Gelişim</span>
        </button>
      </div>
    </nav>
  );
};
