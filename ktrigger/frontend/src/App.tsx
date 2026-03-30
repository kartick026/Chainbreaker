import Globe from './components/Globe';
import AlertFeed from './components/AlertFeed';
import EconomicImpact from './components/EconomicImpact';
import TopBar from './components/TopBar';
import StatsOverlay from './components/StatsOverlay';
import './index.css';

export default function App() {
  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--bg-void)',
      overflow: 'hidden',
    }}>
      {/* Top Bar */}
      <TopBar />

      {/* Main Content */}
      <div style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: '320px 1fr 340px',
        overflow: 'hidden',
      }}>
        {/* Left Panel — Alert Feed */}
        <div
          className="glass-panel"
          style={{
            borderRadius: 0,
            borderRight: '1px solid var(--border-subtle)',
            borderTop: 'none',
            borderBottom: 'none',
            borderLeft: 'none',
            background: 'rgba(10, 10, 12, 0.75)',
            overflow: 'hidden',
          }}
        >
          <AlertFeed />
        </div>

        {/* Center — 3D Globe */}
        <div style={{ position: 'relative', overflow: 'hidden' }}>
          {/* Background gradient */}
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(ellipse at center, rgba(0, 40, 80, 0.15) 0%, transparent 70%)',
            pointerEvents: 'none',
            zIndex: 0,
          }} />

          {/* Globe */}
          <Globe />

          {/* Stats Overlay */}
          <StatsOverlay />

          {/* HDRZ Legend */}
          <div style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            zIndex: 10,
          }}>
            <div className="glass-panel" style={{ padding: '10px 14px' }}>
              <div className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)', letterSpacing: '0.1em', marginBottom: '8px' }}>
                ALTITUDE BANDS
              </div>
              {[
                { alt: '400 km', label: 'ISS / LEO-Low', color: '#00ff7f' },
                { alt: '550 km', label: 'Starlink', color: '#00fbfb' },
                { alt: '800 km', label: 'Sun-Sync', color: '#ff9f0a' },
                { alt: '1200 km', label: 'OneWeb', color: '#ff453a' },
              ].map((band) => (
                <div key={band.alt} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <div style={{
                    width: '16px',
                    height: '2px',
                    background: band.color,
                    boxShadow: `0 0 6px ${band.color}`,
                    borderRadius: '1px',
                  }} />
                  <span className="font-mono" style={{ fontSize: '9px', color: band.color, fontWeight: 500 }}>{band.alt}</span>
                  <span className="font-mono" style={{ fontSize: '8px', color: 'var(--text-tertiary)' }}>{band.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Object type legend */}
          <div style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            zIndex: 10,
          }}>
            <div className="glass-panel" style={{ padding: '10px 14px' }}>
              <div className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)', letterSpacing: '0.1em', marginBottom: '8px' }}>
                OBJECT TYPES
              </div>
              {[
                { label: 'Payload', color: '#00ff7f', count: '~320' },
                { label: 'Debris', color: '#ff453a', count: '~480' },
                { label: 'Rocket Body', color: '#ff9f0a', count: '~160' },
              ].map((type) => (
                <div key={type.label} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <div style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: type.color,
                    boxShadow: `0 0 4px ${type.color}`,
                  }} />
                  <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>{type.label}</span>
                  <span className="font-mono" style={{ fontSize: '8px', color: 'var(--text-tertiary)' }}>{type.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel — Economic Impact */}
        <div
          className="glass-panel"
          style={{
            borderRadius: 0,
            borderLeft: '1px solid var(--border-subtle)',
            borderTop: 'none',
            borderBottom: 'none',
            borderRight: 'none',
            background: 'rgba(10, 10, 12, 0.75)',
            overflow: 'hidden',
          }}
        >
          <EconomicImpact />
        </div>
      </div>

      {/* Bottom status bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '4px 20px',
        background: 'rgba(5, 5, 5, 0.9)',
        borderTop: '1px solid var(--border-subtle)',
      }}>
        <div style={{ display: 'flex', gap: '16px' }}>
          <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
            SGP4 PROPAGATOR: <span style={{ color: '#00ff7f' }}>ACTIVE</span>
          </span>
          <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
            KD-TREE INDEX: <span style={{ color: '#00ff7f' }}>BUILT</span>
          </span>
          <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
            FORECAST WINDOW: <span style={{ color: '#00fbfb' }}>72H</span>
          </span>
        </div>
        <div style={{ display: 'flex', gap: '16px' }}>
          <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
            LAST TLE SYNC: <span style={{ color: '#8a8a8e' }}>2026-03-30 05:00 UTC</span>
          </span>
          <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
            K-TRIGGER v0.1.0 • TEAM CHAINBREAKER
          </span>
        </div>
      </div>
    </div>
  );
}
