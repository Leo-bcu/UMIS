import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getLocalizedNetworkLabel, getLocalizedSceneObjectLabel, getLocalizedTrendLabels, getSceneSemantics, SCENE_SEMANTICS } from './sceneSemantics';
import type { ScenarioType } from '../types';

const SCENARIOS: ScenarioType[] = ['coal'];

describe('scene semantics', () => {
  it('defines trend and threshold semantics for every scenario', () => {
    for (const scenario of SCENARIOS) {
      const semantics = getSceneSemantics(scenario);
      assert.equal(semantics, SCENE_SEMANTICS[scenario]);
      assert.ok(semantics.objectLabel.length > 0);
      assert.ok(semantics.trend.primary.label.length > 0);
      assert.ok(semantics.threshold.label.length > 0);
      assert.ok(semantics.export.objectDescription.length > 0);
    }
  });

  it('uses coal roadway object and network labels in english', () => {
    assert.equal(getLocalizedSceneObjectLabel('coal', 'en-US'), 'Mine Roadway');
    assert.equal(getLocalizedNetworkLabel('coal', 'en-US'), 'Coal-Gas Roadway Network');
    assert.equal(getLocalizedNetworkLabel('coal', 'zh-CN'), '煤矿巷道瓦斯巡测网络');
  });

  it('localizes trend labels without Chinese fragments in English mode', () => {
    for (const scenario of SCENARIOS) {
      const labels = getLocalizedTrendLabels(scenario, 'en-US');
      const copy = `${labels.primary.label} ${labels.primary.unit} ${labels.temperature.label} ${labels.temperature.unit} ${labels.aux.label} ${labels.aux.unit}`;
      assert.doesNotMatch(copy, /[\u4e00-\u9fff]/, `${scenario} trend labels and units should be fully English`);
    }
  });
});
