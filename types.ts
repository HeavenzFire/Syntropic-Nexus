// types.ts

export enum SystemStatus {
  STABLE = 'STABLE',
  EVOLVING = 'EVOLVING',
  UNSTABLE = 'UNSTABLE',
  CRITICAL = 'CRITICAL',
  ANALYZING = 'ANALYZING'
}

export interface VisualParameters {
  nodeCount: number;        // 20 - 500
  orbitSpeed: number;       // 0.0 - 3.0 (Rotation speed of shells)
  connectionDistance: number; // 2.0 - 20.0 (3D Units)
  networkExpansion: number; // 10.0 - 60.0 (Orbit Radius)
  coreInstability: number;  // 0.0 - 1.0 (Jitter/Noise)
  pulseRate: number;        // 0.1 - 5.0 (Glow/Animation speed)
  colorScheme: 'cool' | 'warm' | 'neon' | 'terra' | 'quantum';
}

export interface MetricPoint {
  time: string;
  entropy: number;
  synergy: number;
  energy: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  source: 'SYSTEM' | 'USER' | 'AI_CORE';
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface AISystemUpdate {
  message: string;
  parameters: VisualParameters;
  metrics: {
    entropyDelta: number;
    synergyDelta: number;
    energyDelta: number;
  };
}