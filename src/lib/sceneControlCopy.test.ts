import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getLocalizedStructureLayerCopy, getPhysicalTruthCopy, getStructureLayerCopy } from './sceneControlCopy';

describe('scene control copy', () => {
  it('uses coal mine roadway shell copy for coal controls', () => {
    const structure = getStructureLayerCopy('coal');
    const truth = getPhysicalTruthCopy('coal');

    assert.equal(structure?.label, '矿井巷道围岩');
    assert.match(structure?.desc ?? '', /矿井巷道切片/);
    assert.match(truth, /矿井巷道围岩/);
    assert.match(truth, /巷道\/裂隙网络/);
  });

  it('localizes coal structure layer cleanly in english', () => {
    const coal = getLocalizedStructureLayerCopy('coal', 'en-US');

    assert.equal(coal?.label, 'Mine Roadway Shell');
    assert.match(coal?.desc ?? '', /mine-roadway slice/i);
  });
});
