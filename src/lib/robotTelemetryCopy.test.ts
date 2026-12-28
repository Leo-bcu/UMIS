import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getRobotTelemetryCopy } from './robotTelemetryCopy';

describe('robot telemetry copy', () => {
  it('keeps robot telemetry labels truthful for the coal scenario', () => {
    const coal = getRobotTelemetryCopy('coal');

    assert.equal(coal.primary.label, 'CH₄');
    assert.equal(coal.primary.unit, '%');
    assert.equal(coal.aux.label, '湿度');
    assert.equal(coal.depthLabel, '深度');
  });
});
