import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, AreaChart, Area, CartesianGrid } from 'recharts';
import { useStore } from '../store/useStore';

function formatUSD(value: number): string {
  if (value >= 1e12) return `$${(value / 1e12).toFixed(1)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(0)}M`;
  return `$${value.toLocaleString()}`;
}

const BAR_COLORS = ['#00ff7f', '#00fbfb', '#ff9f0a', '#ffd60a', '#ff453a'];

// Mock timeline data for Pc over time
const PC_TIMELINE = [
  { time: 'T+0h', pc: 0.0001 },
  { time: 'T+6h', pc: 0.00032 },
  { time: 'T+12h', pc: 0.00078 },
  { time: 'T+18h', pc: 0.0014 },
  { time: 'T+24h', pc: 0.0028 },
  { time: 'T+30h', pc: 0.0035 },
  { time: 'T+36h', pc: 0.0047 },
  { time: 'T+42h', pc: 0.0041 },
  { time: 'T+48h', pc: 0.0038 },
  { time: 'T+54h', pc: 0.0029 },
  { time: 'T+60h', pc: 0.0022 },
  { time: 'T+66h', pc: 0.0015 },
  { time: 'T+72h', pc: 0.0009 },
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(14, 14, 16, 0.95)',
      border: '1px solid rgba(0, 251, 251, 0.3)',
      borderRadius: 'var(--radius-md)',
      padding: '10px 14px',
      fontFamily: 'var(--font-mono)',
      fontSize: '11px',
    }}>
      <div style={{ color: 'var(--text-secondary)', marginBottom: '4px' }}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color || '#00ff7f', fontWeight: 600 }}>
          {p.name}: {typeof p.value === 'number' && p.value < 1 ? p.value.toExponential(2) : formatUSD(p.value)}
        </div>
      ))}
    </div>
  );
};

export default function EconomicImpact() {
  const risks = useStore((s) => s.constellationRisks);

  const totalAtRisk = risks.reduce((acc, r) => acc + r.atRiskUSD, 0);
  const totalValue = risks.reduce((acc, r) => acc + r.valueUSD, 0);

  const barData = risks.map((r) => ({
    name: r.name,
    value: r.atRiskUSD,
    total: r.valueUSD,
    percent: r.riskPercent,
  }));

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{
        padding: '16px 16px 12px',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <span style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: '#00fbfb',
            boxShadow: '0 0 8px rgba(0, 251, 251, 0.6)',
            display: 'inline-block',
          }} />
          <span
            className="font-display"
            style={{
              fontSize: '13px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Economic Impact
          </span>
        </div>
      </div>

      {/* Summary stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        padding: '12px 16px',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        <div style={{
          background: 'rgba(255, 69, 58, 0.08)',
          borderRadius: 'var(--radius-md)',
          padding: '12px',
          textAlign: 'center',
        }}>
          <div className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)', letterSpacing: '0.1em', marginBottom: '4px' }}>
            USD AT RISK
          </div>
          <div className="font-display text-glow-red" style={{ fontSize: '20px', fontWeight: 700, color: '#ff453a' }}>
            {formatUSD(totalAtRisk)}
          </div>
        </div>
        <div style={{
          background: 'rgba(0, 255, 127, 0.06)',
          borderRadius: 'var(--radius-md)',
          padding: '12px',
          textAlign: 'center',
        }}>
          <div className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)', letterSpacing: '0.1em', marginBottom: '4px' }}>
            TOTAL MONITORED
          </div>
          <div className="font-display text-glow-green" style={{ fontSize: '20px', fontWeight: 700, color: '#00ff7f' }}>
            {formatUSD(totalValue)}
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 8px' }}>
        {/* Constellation Risk Chart */}
        <div style={{ marginBottom: '16px' }}>
          <div className="font-mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)', letterSpacing: '0.08em', padding: '0 8px', marginBottom: '8px' }}>
            CONSTELLATION EXPOSURE
          </div>
          <div style={{ width: '100%', height: 160 }}>
            <ResponsiveContainer>
              <BarChart data={barData} barCategoryGap="20%">
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 9, fill: '#8a8a8e', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 9, fill: '#555558', fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => formatUSD(v)}
                  axisLine={false}
                  tickLine={false}
                  width={50}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="value" radius={[3, 3, 0, 0]} name="At Risk">
                  {barData.map((_, i) => (
                    <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pc Timeline */}
        <div style={{ marginBottom: '16px' }}>
          <div className="font-mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)', letterSpacing: '0.08em', padding: '0 8px', marginBottom: '8px' }}>
            COLLISION PROBABILITY (72H FORECAST)
          </div>
          <div style={{ width: '100%', height: 120 }}>
            <ResponsiveContainer>
              <AreaChart data={PC_TIMELINE}>
                <defs>
                  <linearGradient id="pcGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00fbfb" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00fbfb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.03)" />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 8, fill: '#555558', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                  tickLine={false}
                  interval={2}
                />
                <YAxis
                  tick={{ fontSize: 8, fill: '#555558', fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => v.toExponential(0)}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="pc"
                  stroke="#00fbfb"
                  strokeWidth={2}
                  fill="url(#pcGradient)"
                  name="Pc"
                />
                {/* Critical threshold line */}
                <Area
                  type="monotone"
                  dataKey={() => 0.001}
                  stroke="#ff453a"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  fill="none"
                  name="Critical Threshold"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Constellation Table */}
        <div>
          <div className="font-mono" style={{ fontSize: '10px', color: 'var(--text-tertiary)', letterSpacing: '0.08em', padding: '0 8px', marginBottom: '8px' }}>
            ASSET BREAKDOWN
          </div>
          {risks.map((r, i) => (
            <div
              key={r.name}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 60px 70px 50px',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 8px',
                borderRadius: 'var(--radius-sm)',
                marginBottom: '4px',
                background: i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
              }}
            >
              <div>
                <div className="font-display" style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {r.name}
                </div>
                <div className="font-mono" style={{ fontSize: '9px', color: 'var(--text-tertiary)' }}>
                  {r.altitude}km • {r.satellites} sats
                </div>
              </div>
              <div className="font-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', textAlign: 'right' }}>
                {formatUSD(r.valueUSD)}
              </div>
              <div className="font-mono" style={{ fontSize: '10px', color: '#ff453a', fontWeight: 600, textAlign: 'right' }}>
                {formatUSD(r.atRiskUSD)}
              </div>
              <div className="font-mono" style={{
                fontSize: '10px',
                fontWeight: 600,
                textAlign: 'right',
                color: r.riskPercent > 30 ? '#ff453a' : r.riskPercent > 15 ? '#ff9f0a' : '#00ff7f',
              }}>
                {r.riskPercent}%
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
