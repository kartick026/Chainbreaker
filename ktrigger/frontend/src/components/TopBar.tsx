import { useStore } from '../store/useStore';
import { useEffect, useState } from 'react';

function formatEpoch(date: Date): string {
  return date.toISOString().replace('T', ' ').replace('Z', ' UTC').slice(0, 23) + ' UTC';
}

const STATUS_CONFIG: Record<string, { color: string; label: string }> = {
  IDLE: { color: '#8a8a8e', label: 'IDLE' },
  PROPAGATING: { color: '#00fbfb', label: 'PROPAGATING' },
  DETECTING: { color: '#ffd60a', label: 'SCANNING' },
  CASCADE_CHECK: { color: '#ff9f0a', label: 'CASCADE CHECK' },
  ALERT: { color: '#ff453a', label: 'ALERT ACTIVE' },
};

export default function TopBar() {
  const { systemStatus, totalTracked, activeCritical, debrisGenerated, cascadeDepth, isRunning, toggleRunning } = useStore();
  const [epoch, setEpoch] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setEpoch(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const statusConf = STATUS_CONFIG[systemStatus] || STATUS_CONFIG.IDLE;

  return (
    <div
      className="glass-panel"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 20px',
        borderRadius: 0,
        borderBottom: '1px solid var(--border-subtle)',
        borderTop: 'none',
        borderLeft: 'none',
        borderRight: 'none',
        background: 'rgba(10, 10, 12, 0.85)',
        zIndex: 100,
      }}
    >
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            border: '2px solid #00ff7f',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--neon-green-glow)',
          }}>
            <span style={{ fontSize: '14px' }}>◉</span>
          </div>
          <div>
            <div className="font-display" style={{
              fontSize: '16px',
              fontWeight: 700,
              letterSpacing: '0.15em',
              background: 'linear-gradient(135deg, #00ff7f, #00fbfb)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              K-TRIGGER
            </div>
            <div className="font-mono" style={{ fontSize: '8px', color: 'var(--text-tertiary)', letterSpacing: '0.2em' }}>
              LEO DEBRIS INTELLIGENCE
            </div>
          </div>
        </div>

        {/* Divider */}
        <div style={{ width: '1px', height: '28px', background: 'var(--border-subtle)' }} />

        {/* System Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            className="animate-pulse-glow"
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: statusConf.color,
              boxShadow: `0 0 8px ${statusConf.color}`,
            }}
          />
          <span className="font-mono" style={{
            fontSize: '10px',
            fontWeight: 600,
            color: statusConf.color,
            letterSpacing: '0.1em',
          }}>
            {statusConf.label}
          </span>
        </div>
      </div>

      {/* Center: Epoch + Stats */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="font-mono" style={{ fontSize: '8px', color: 'var(--text-tertiary)', letterSpacing: '0.15em', marginBottom: '2px' }}>
            CURRENT EPOCH
          </div>
          <div className="font-mono animate-flicker" style={{ fontSize: '12px', color: 'var(--neon-cyan)', fontWeight: 500 }}>
            {formatEpoch(epoch)}
          </div>
        </div>

        <div style={{ width: '1px', height: '24px', background: 'var(--border-subtle)' }} />

        {/* Quick stats */}
        {[
          { label: 'TRACKED', value: totalTracked.toLocaleString(), color: '#00ff7f' },
          { label: 'CRITICAL', value: activeCritical.toString(), color: '#ff453a' },
          { label: 'FRAGMENTS', value: debrisGenerated.toLocaleString(), color: '#ff9f0a' },
          { label: 'CASCADE', value: `LVL ${cascadeDepth}`, color: '#ffd60a' },
        ].map((stat) => (
          <div key={stat.label} style={{ textAlign: 'center' }}>
            <div className="font-mono" style={{ fontSize: '7px', color: 'var(--text-tertiary)', letterSpacing: '0.12em', marginBottom: '2px' }}>
              {stat.label}
            </div>
            <div className="font-mono" style={{ fontSize: '13px', fontWeight: 600, color: stat.color }}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Right: Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          onClick={toggleRunning}
          style={{
            background: isRunning ? 'rgba(0, 255, 127, 0.12)' : 'rgba(255, 69, 58, 0.12)',
            border: `1px solid ${isRunning ? 'rgba(0, 255, 127, 0.3)' : 'rgba(255, 69, 58, 0.3)'}`,
            borderRadius: 'var(--radius-sm)',
            padding: '6px 14px',
            color: isRunning ? '#00ff7f' : '#ff453a',
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            fontWeight: 600,
            letterSpacing: '0.1em',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          {isRunning ? '● LIVE' : '■ PAUSED'}
        </button>
        <div className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
          v0.1.0-alpha
        </div>
      </div>
    </div>
  );
}
