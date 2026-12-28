import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { useSceneStore } from './useSceneStore';

function resetScene() {
  useSceneStore.setState({
    dataSource: 'fracture',
    scenario: 'coal',
    gasThreshold: 1.5,
  });
}

describe('useSceneStore data source semantics', () => {
  it('keeps coal scenario semantics when setting the fracture data source', () => {
    resetScene();

    useSceneStore.getState().setDataSource('fracture');

    const state = useSceneStore.getState();
    assert.equal(state.dataSource, 'fracture');
    assert.equal(state.scenario, 'coal');
    assert.equal(state.gasThreshold, 1.5);
  });

  it('resets the safety threshold whenever the scenario is set directly', () => {
    resetScene();

    useSceneStore.getState().setGasThreshold(3);
    useSceneStore.getState().setScenario('coal');
    assert.equal(useSceneStore.getState().gasThreshold, 1.5);
  });
});
