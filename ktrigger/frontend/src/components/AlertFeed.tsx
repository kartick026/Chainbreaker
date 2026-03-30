import { useStore } from '../store/useStore';
import type { AlertTier, Alert } from '../store/useStore';

const TIER_CONFIG: Record<AlertTier, { label: string; color: string; bg: string; dot: string; class: string }> = {
  CRITICAL: { label: 'CRITICAL', color: '#ff453a', bg: 'rgba(255, 69, 58, 0.1)', dot: '🔴', class: 'tier-critical' },
  WARNING: { label: 'WARNING', color: '#ff9f0a', bg: 'rgba(255, 159, 10, 0.08)', dot: '🟠', class: 'tier-warning' },
  WATCH: { label: 'WATCH', color: '#ffd60a', bg: 'rgba(255, 214, 10, 0.08)', dot: '🟡', class: 'tier-watch' },
  NOMINAL: { label: 'NOMINAL', color: '#00ff7f', bg: 'rgba(0, 255, 127, 0.06)', dot: '🟢', class: 'tier-nominal' },
};

function formatTimestamp(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'JUST NOW';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
}

function AlertCard({ alert, index }: { alert: Alert; index: number }) {
  const config = TIER_CONFIG[alert.tier];
  const isCritical = alert.tier === 'CRITICAL';

  return (
    <div
      className={`animate-fade-in ${config.class}`}
      style={{
        background: config.bg,
        borderLeft: `3px solid ${config.color}`,
        borderRadius: 'var(--radius-md)',
        padding: '12px 14px',
        marginBottom: '8px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        animationDelay: `${index * 80}ms`,
        animationFillMode: 'both',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.background = config.bg.replace(/[\d.]+\)$/, '0.2)');
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.background = config.bg;
      }}
    >
      {/* Critical pulse overlay */}
      {isCritical && (
        <div
          className="animate-pulse-glow"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            border: `1px solid ${config.color}`,
            borderRadius: 'var(--radius-md)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            className="font-mono"
            style={{
              fontSize: '10px',
              fontWeight: 600,
              color: config.color,
              background: config.bg,
              padding: '2px 6px',
              borderRadius: '3px',
              letterSpacing: '0.1em',
            }}
          >
            {config.label}
          </span>
          <span className="font-mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
            {alert.id}
          </span>
        </div>
        <span className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
          {formatTimestamp(alert.timestamp)}
        </span>
      </div>

      {/* Title */}
      <div
        className="font-display"
        style={{
          fontSize: '12px',
          fontWeight: 500,
          color: isCritical ? config.color : 'var(--text-primary)',
          lineHeight: 1.4,
          marginBottom: '4px',
        }}
      >
        {alert.title}
      </div>

      {/* Description */}
      <div
        className="font-mono"
        style={{
          fontSize: '10px',
          color: 'var(--text-secondary)',
          lineHeight: 1.6,
        }}
      >
        {alert.description}
      </div>

      {/* Fragment info for CRITICAL */}
      {alert.fragmentCount && (
        <div style={{
          display: 'flex',
          gap: '12px',
          marginTop: '8px',
          paddingTop: '8px',
          borderTop: '1px solid rgba(255, 255, 255, 0.05)',
        }}>
          <div className="font-mono" style={{ fontSize: '10px' }}>
            <span style={{ color: 'var(--text-tertiary)' }}>FRAGMENTS </span>
            <span style={{ color: config.color, fontWeight: 600 }}>{alert.fragmentCount.toLocaleString()}</span>
          </div>
          {alert.cascadeLevel && (
            <div className="font-mono" style={{ fontSize: '10px' }}>
              <span style={{ color: 'var(--text-tertiary)' }}>CASCADE LVL </span>
              <span style={{ color: config.color, fontWeight: 600 }}>{alert.cascadeLevel}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AlertFeed() {
  const alerts = useStore((s) => s.alerts);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{
        padding: '16px 16px 12px',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: '#ff453a',
            boxShadow: '0 0 8px rgba(255, 69, 58, 0.6)',
          }}
            className="animate-pulse-glow"
          />
          <span
            className="font-display"
            style={{
              fontSize: '13px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--text-primary)',
            }}
          >
            Alert Feed
          </span>
        </div>
        <span
          className="font-mono"
          style={{ fontSize: '11px', color: 'var(--neon-cyan)' }}
        >
          {alerts.length} EVENTS
        </span>
      </div>

      {/* Tier summary */}
      <div style={{
        display: 'flex',
        gap: '4px',
        padding: '10px 16px',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        {(['CRITICAL', 'WARNING', 'WATCH', 'NOMINAL'] as AlertTier[]).map((tier) => {
          const count = alerts.filter((a) => a.tier === tier).length;
          const config = TIER_CONFIG[tier];
          return (
            <div
              key={tier}
              style={{
                flex: 1,
                textAlign: 'center',
                padding: '6px 4px',
                borderRadius: 'var(--radius-sm)',
                background: count > 0 ? config.bg : 'transparent',
              }}
            >
              <div className="font-mono" style={{ fontSize: '14px', fontWeight: 600, color: config.color }}>{count}</div>
              <div className="font-mono" style={{ fontSize: '8px', color: 'var(--text-tertiary)', letterSpacing: '0.05em' }}>{tier}</div>
            </div>
          );
        })}
      </div>

      {/* Alert list */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '12px',
      }}>
        {alerts.map((alert, i) => (
          <AlertCard key={alert.id} alert={alert} index={i} />
        ))}
      </div>
    </div>
  );
}
