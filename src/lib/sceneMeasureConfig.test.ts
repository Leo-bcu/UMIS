import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getLocalizedMeasureCopy } from './sceneMeasureConfig';

describe('sceneMeasureConfig localization', () => {
  it('returns fully localized English copy for area and profile workflows', () => {
    const coal = getLocalizedMeasureCopy('coal', 'en-US', 1.5);

    assert.equal(coal.areaTitle, 'Coal gas patrol analysis');
    assert.equal(coal.profileTitle, 'Roadway cross-section');
    assert.equal(coal.densityLabel, 'roadway density');
    assert.equal(coal.secondaryLabel, 'avg CO');
    assert.equal(coal.slopeAngleLabel, 'slope angle');
  });

  it('keeps original Chinese copy in zh locale', () => {
    const coal = getLocalizedMeasureCopy('coal', 'zh-CN', 1.5);

    assert.equal(coal.profileTitle, '巷道剖面分析');
    assert.equal(coal.densityLabel, '巷道密度');
  });
});
