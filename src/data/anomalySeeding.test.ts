import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSceneDataset, clearSceneDatasetCache } from '../domain/sceneDataset';
import type { DataSourceType, ScenarioType, SensorReading } from '../types';

const scenarios = [
  ['fracture', 'coal'],
] as const satisfies readonly [DataSourceType, ScenarioType][];

function allReadings(dataSource: DataSourceType, scenario: ScenarioType): SensorReading[] {
  clearSceneDatasetCache();
  const dataset = buildSceneDataset(dataSource, scenario);
  return dataset.fractures.flatMap((fracture) => [
    fracture.sensorReading,
    ...fracture.nodes.map((node) => node.sensors),
  ]);
}

function has(readings: SensorReading[], predicate: (reading: SensorReading) => boolean): boolean {
  return readings.some(predicate);
}

test('each demo scenario contains physically plausible seeded abnormalities in raw source readings', () => {
  for (const [dataSource, scenario] of scenarios) {
    const readings = allReadings(dataSource, scenario);

    if (scenario === 'coal') {
      assert.equal(has(readings, (r) => r.ch4_pct >= 1.5 && r.co_ppm >= 24), true, 'coal needs gas + CO abnormality');
    }
  }
});

test('seeded demo readings are sanitized before reaching the scene dataset', () => {
  const coal = allReadings('fracture', 'coal');
  assert.equal(coal.every((r) => r.water_saturation_pct <= 100), true);
  assert.equal(coal.every((r) => Number.isInteger(r.microseismic_count)), true);
});
