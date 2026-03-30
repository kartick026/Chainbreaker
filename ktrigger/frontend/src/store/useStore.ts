import { create } from 'zustand';

export type AlertTier = 'NOMINAL' | 'WATCH' | 'WARNING' | 'CRITICAL';

export interface SpaceObject {
  id: string;
  name: string;
  noradId: number;
  altitude: number; // km
  inclination: number; // degrees
  position: [number, number, number]; // ECI x,y,z in km
  velocity: [number, number, number];
  type: 'PAYLOAD' | 'DEBRIS' | 'ROCKET_BODY';
  constellation?: string;
}

export interface Conjunction {
  id: string;
  objectA: SpaceObject;
  objectB: SpaceObject;
  tca: Date; // Time of Closest Approach
  missDistance: number; // km
  relativeVelocity: number; // km/s
  pc: number; // Collision probability
  tier: AlertTier;
}

export interface Alert {
  id: string;
  timestamp: Date;
  tier: AlertTier;
  title: string;
  description: string;
  conjunction?: Conjunction;
  fragmentCount?: number;
  cascadeLevel?: number;
}

export interface ConstellationRisk {
  name: string;
  satellites: number;
  altitude: number;
  valueUSD: number;
  atRiskUSD: number;
  riskPercent: number;
}

interface KTriggerState {
  // Simulation
  simulationTime: Date;
  isRunning: boolean;
  systemStatus: 'IDLE' | 'PROPAGATING' | 'DETECTING' | 'CASCADE_CHECK' | 'ALERT';

  // Data
  objects: SpaceObject[];
  alerts: Alert[];
  conjunctions: Conjunction[];
  constellationRisks: ConstellationRisk[];
  selectedObject: SpaceObject | null;
  selectedAlert: Alert | null;

  // Stats
  totalTracked: number;
  activeCritical: number;
  debrisGenerated: number;
  cascadeDepth: number;

  // Actions
  setSimulationTime: (time: Date) => void;
  setSystemStatus: (status: KTriggerState['systemStatus']) => void;
  addAlert: (alert: Alert) => void;
  setSelectedObject: (obj: SpaceObject | null) => void;
  setSelectedAlert: (alert: Alert | null) => void;
  toggleRunning: () => void;
}

// --- MOCK DATA ---
const MOCK_CONSTELLATION_RISKS: ConstellationRisk[] = [
  { name: 'Starlink', satellites: 4000, altitude: 550, valueUSD: 400_000_000_000, atRiskUSD: 89_000_000_000, riskPercent: 22.3 },
  { name: 'GPS III', satellites: 31, altitude: 20200, valueUSD: 300_000_000_000, atRiskUSD: 12_000_000_000, riskPercent: 4.0 },
  { name: 'OneWeb', satellites: 648, altitude: 1200, valueUSD: 3_000_000_000, atRiskUSD: 1_200_000_000, riskPercent: 40.0 },
  { name: 'Iridium NEXT', satellites: 75, altitude: 780, valueUSD: 3_500_000_000, atRiskUSD: 980_000_000, riskPercent: 28.0 },
  { name: 'Planet Labs', satellites: 200, altitude: 500, valueUSD: 2_800_000_000, atRiskUSD: 756_000_000, riskPercent: 27.0 },
];

const generateMockAlerts = (): Alert[] => {
  const now = new Date();
  return [
    {
      id: 'ALT-001',
      timestamp: new Date(now.getTime() - 120000),
      tier: 'CRITICAL',
      title: 'IMMINENT COLLISION — COSMOS 2251 × STARLINK-1546',
      description: 'Pc = 4.7×10⁻³ | Miss distance: 23m | TCA: T+2h 14m | Relative velocity: 14.2 km/s',
      fragmentCount: 1847,
      cascadeLevel: 2,
    },
    {
      id: 'ALT-002',
      timestamp: new Date(now.getTime() - 300000),
      tier: 'WARNING',
      title: 'HIGH RISK — FENGYUN 1C DEB × ONEWEB-0142',
      description: 'Pc = 8.1×10⁻⁴ | Miss distance: 340m | TCA: T+6h 42m | Relative velocity: 11.8 km/s',
    },
    {
      id: 'ALT-003',
      timestamp: new Date(now.getTime() - 600000),
      tier: 'WARNING',
      title: 'ELEVATED RISK — SL-16 R/B × IRIDIUM 33 DEB',
      description: 'Pc = 2.3×10⁻⁴ | Miss distance: 890m | TCA: T+12h 05m | Relative velocity: 9.4 km/s',
    },
    {
      id: 'ALT-004',
      timestamp: new Date(now.getTime() - 1800000),
      tier: 'WATCH',
      title: 'MONITORING — CZ-6A DEB × STARLINK-2891',
      description: 'Pc = 6.4×10⁻⁵ | Miss distance: 2.1km | TCA: T+18h 33m',
    },
    {
      id: 'ALT-005',
      timestamp: new Date(now.getTime() - 3600000),
      tier: 'WATCH',
      title: 'MONITORING — ATLAS CENTAUR R/B × GPS IIR-14',
      description: 'Pc = 1.2×10⁻⁵ | Miss distance: 4.7km | TCA: T+31h 12m',
    },
    {
      id: 'ALT-006',
      timestamp: new Date(now.getTime() - 7200000),
      tier: 'NOMINAL',
      title: 'LOW RISK — COSMOS 1408 DEB (cluster) nominal decay',
      description: 'Pc < 10⁻⁵ | 14 fragments re-entered in last 24h | No active conjunctions',
    },
  ];
};

// Generate random orbital positions for debris cloud
const generateMockObjects = (): SpaceObject[] => {
  const objects: SpaceObject[] = [];
  const R = 6371; // Earth Radius in km

  for (let i = 0; i < 800; i++) {
    const alt = 300 + Math.random() * 1400; // 300-1700km
    const r = R + alt;
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.5) * Math.PI;

    objects.push({
      id: `OBJ-${i.toString().padStart(4, '0')}`,
      name: `Object ${i}`,
      noradId: 25000 + i,
      altitude: alt,
      inclination: Math.random() * 100,
      position: [
        r * Math.cos(phi) * Math.cos(theta),
        r * Math.cos(phi) * Math.sin(theta),
        r * Math.sin(phi),
      ],
      velocity: [0, 0, 0],
      type: Math.random() > 0.6 ? 'DEBRIS' : Math.random() > 0.5 ? 'ROCKET_BODY' : 'PAYLOAD',
    });
  }
  return objects;
};

export const useStore = create<KTriggerState>((set) => ({
  simulationTime: new Date(),
  isRunning: true,
  systemStatus: 'DETECTING',
  objects: generateMockObjects(),
  alerts: generateMockAlerts(),
  conjunctions: [],
  constellationRisks: MOCK_CONSTELLATION_RISKS,
  selectedObject: null,
  selectedAlert: null,
  totalTracked: 27843,
  activeCritical: 1,
  debrisGenerated: 1847,
  cascadeDepth: 2,

  setSimulationTime: (time) => set({ simulationTime: time }),
  setSystemStatus: (status) => set({ systemStatus: status }),
  addAlert: (alert) => set((state) => ({ alerts: [alert, ...state.alerts] })),
  setSelectedObject: (obj) => set({ selectedObject: obj }),
  setSelectedAlert: (alert) => set({ selectedAlert: alert }),
  toggleRunning: () => set((state) => ({ isRunning: !state.isRunning })),
}));
