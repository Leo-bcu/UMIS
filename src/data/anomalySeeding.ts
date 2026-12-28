import type { Fracture, ScenarioType, SensorReading } from '../types';
import { sanitizeSensorReading } from '../lib/sensorSanitizer';

function mergeReading(reading: SensorReading, patch: Partial<SensorReading>): SensorReading {
  return { ...reading, ...patch };
}

function applyPatch(fracture: Fracture, patch: Partial<SensorReading>, nodeIndexes: number[] = [0, 1, 2]) {
  fracture.sensorReading = mergeReading(fracture.sensorReading, patch);
  const numericId = Number(fracture.id.replace(/\D/g, '').slice(-2)) || 0;
  for (const index of nodeIndexes) {
    const node = fracture.nodes[index];
    if (!node) continue;
    node.sensors = mergeReading(node.sensors, patch);
    node.robotId = node.robotId ?? `R-${String(900 + numericId * 3 + index).padStart(3, '0')}`;
  }
}

function byIndex(fractures: Fracture[], index: number): Fracture | undefined {
  return fractures[Math.min(index, fractures.length - 1)];
}

export function seedScenarioAnomalies(fractures: Fracture[], scenario: ScenarioType): Fracture[] {
  if (fractures.length === 0) return fractures;

  if (scenario === 'coal') {
    applyPatch(byIndex(fractures, 2)!, {
      ch4_pct: 3.8,
      co_ppm: 38,
      temperature_c: 42.5,
      stress_mpa: 23.5,
      microseismic_count: 18,
    });
    applyPatch(byIndex(fractures, 8)!, {
      ch4_pct: 2.2,
      co_ppm: 28,
      humidity_pct: 92,
      water_pressure_mpa: 7.2,
    }, [0, 2]);
  }

  return fractures.map((fracture) => ({
    ...fracture,
    sensorReading: sanitizeSensorReading(fracture.sensorReading, scenario),
    nodes: fracture.nodes.map((node) => ({
      ...node,
      sensors: sanitizeSensorReading(node.sensors, scenario),
    })),
  }));
}
