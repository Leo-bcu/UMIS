import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateMockSensorTrend } from './sensorTrendGenerator';
import type { Fracture, SensorReading } from '../types';

const coalReading: SensorReading = {
  ch4_pct: 1.8,
  co_ppm: 28,
  h2s_ppm: 4,
  temperature_c: 34,
  stress_mpa: 14,
  stress_sigma1: 18,
  stress_sigma2: 11,
  stress_sigma3: 8,
  permeability_md: 1.4,
  water_pressure_mpa: 2.4,
  microseismic_count: 6,
  acoustic_emission_mv: 600,
  humidity_pct: 72,
  fracture_aperture_um: 52,
  displacement_mm: 0.6,
  rock_strength_mpa: 45,
  pore_pressure_mpa: 3.2,
  porosity_pct: 12,
  fluid_ph: 7.0,
  water_saturation_pct: 38,
};

function coalFracture(id: string, x: number, z: number): Fracture {
  return {
    id,
    name: id,
    type: id.endsWith('0') ? 'main' : 'branch',
    path: [[x, -10, z], [x + 6, -14, z + 4], [x + 14, -18, z + 12]],
    length: 28,
    aperture_um: 52,
    porosity: 0.12,
    fractal_dim: 1.2,
    tortuosity: 1.4,
    dip_angle: 18,
    azimuth_angle: 45,
    roughness_coeff: 0.2,
    connectivity: 2,
    sensorReading: coalReading,
    nodes: [
      { id: `${id}-N1`, position: [x, -10, z], sensors: coalReading, timestamp: 1, robotId: 'R-083' },
      { id: `${id}-N2`, position: [x + 6, -14, z + 4], sensors: coalReading, timestamp: 2, robotId: 'R-084' },
    ],
    parentFractureId: null,
  };
}

describe('generateMockSensorTrend', () => {
  it('generates coal trend labels and values from coal source data', () => {
    const trend = generateMockSensorTrend(8, [
      coalFracture('F-010', -30, -30),
      coalFracture('F-011', 30, 30),
    ], 'coal');

    assert.ok(trend.source.length > 0);
    assert.ok(trend.ch4.some((value) => value > 0), 'primary coal trend should reflect CH4 source data');
    assert.ok(trend.pressure.some((value) => value > 0), 'aux trend should reflect CO source data');
    assert.equal(trend.regions.reduce((sum, region) => sum + region.nodeCount, 0), 8);
  });
});
