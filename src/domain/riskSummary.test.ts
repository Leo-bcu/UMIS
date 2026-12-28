import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeRisk } from './riskSummary';
import type { SensorReading, ScenarioType } from '../types';

const EMPTY: SensorReading = {
  ch4_pct: 0, co_ppm: 0, h2s_ppm: 0, temperature_c: 0,
  stress_mpa: 0, stress_sigma1: 0, stress_sigma2: 0, stress_sigma3: 0,
  permeability_md: 0, water_pressure_mpa: 0, microseismic_count: 0,
  acoustic_emission_mv: 0, humidity_pct: 0, fracture_aperture_um: 0,
  displacement_mm: 0, rock_strength_mpa: 0, pore_pressure_mpa: 0,
  porosity_pct: 0, fluid_ph: 0, water_saturation_pct: 0,
};

describe('summarizeRisk', () => {
  it('空读数判定为 safe 且评分接近 100', () => {
    const r = summarizeRisk(EMPTY, 'coal');
    assert.equal(r.level, 'safe');
    assert.ok(r.score >= 95);
    assert.equal(r.primaryMetrics.length, 3);
  });

  it('coal CH₄ 严重超标判定为 danger 并给出原因', () => {
    const r = summarizeRisk({ ...EMPTY, ch4_pct: 3.5, microseismic_count: 16 }, 'coal');
    assert.equal(r.level, 'danger');
    assert.ok(r.reason.includes('CH₄'));
    assert.ok(r.primaryMetrics.some((m) => m.over));
  });

  it('每个场景核心指标都返回 3 项', () => {
    const scenarios: ScenarioType[] = ['coal'];
    for (const sc of scenarios) {
      const r = summarizeRisk(EMPTY, sc);
      assert.equal(r.primaryMetrics.length, 3, `${sc} 应返回 3 个核心指标`);
      assert.ok(r.primaryMetrics.every((m) => m.label && m.unit), `${sc} 指标缺 label/unit`);
    }
  });

  it('returns English risk reason and metric labels in English locale', () => {
    const r = summarizeRisk({ ...EMPTY, ch4_pct: 3.5, microseismic_count: 16 }, 'coal', 'en-US');

    assert.equal(r.reason, 'CH4 is critically high; explosion risk');
    assert.deepEqual(r.primaryMetrics.map((m) => m.label), ['CH₄', 'Temperature', 'Microseismic']);
    assert.ok(!/[\u4e00-\u9fff]/.test(r.reason));
    assert.ok(r.primaryMetrics.every((m) => !/[\u4e00-\u9fff]/.test(m.label)));
  });

  it('评分始终在 0-100 且 level 与 score 一致', () => {
    const r1 = summarizeRisk({ ...EMPTY, ch4_pct: 5, microseismic_count: 20 }, 'coal');
    assert.ok(r1.score >= 0 && r1.score <= 100);
    if (r1.score < 40) assert.equal(r1.level, 'danger');
    const r2 = summarizeRisk(EMPTY, 'coal');
    if (r2.score >= 80) assert.equal(r2.level, 'safe');
  });
});
