import { useStore } from '../store/useStore';

export default function StatsOverlay() {
  const { totalTracked, activeCritical, debrisGenerated } = useStore();

  return (
    <div style={{
      position: 'absolute',
      bottom: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      gap: '12px',
      zIndex: 10,
    }}>
      {[
        { label: 'OBJECTS TRACKED', value: totalTracked.toLocaleString(), color: '#00ff7f', icon: '◎' },
        { label: 'ACTIVE THREAT', value: activeCritical.toString(), color: '#ff453a', icon: '⚠' },
        { label: 'DEBRIS GENERATED', value: debrisGenerated.toLocaleString(), color: '#ff9f0a', icon: '✦' },
      ].map((stat) => (
        <div
          key={stat.label}
          className="glass-panel animate-fade-in"
          style={{
            padding: '10px 18px',
            textAlign: 'center',
            minWidth: '140px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '4px' }}>
            <span style={{ color: stat.color, fontSize: '12px' }}>{stat.icon}</span>
            <span className="font-mono" style={{ fontSize: '8px', color: 'var(--text-tertiary)', letterSpacing: '0.12em' }}>
              {stat.label}
            </span>
          </div>
          <div className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: stat.color }}>
            {stat.value}
          </div>
        </div>
      ))}
    </div>
  );
}
