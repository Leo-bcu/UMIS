import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { localizeTask } from './taskLocale';

describe('taskLocale', () => {
  it('translates known robot tasks to English', () => {
    assert.equal(localizeTask('主运输巷点云建图', 'en-US'), 'Main haulage roadway point-cloud mapping');
    assert.equal(localizeTask('封堵墙注浆点复核', 'en-US'), 'Seal-wall grouting point review');
  });

  it('keeps Chinese task labels in Chinese locale', () => {
    assert.equal(localizeTask('裂缝精细探测', 'zh-CN'), '裂缝精细探测');
  });
});
