import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { localizeAlertCopy } from './alertLocale';
import type { AlertEvent } from '../data/alertDataGenerator';

describe('alertLocale', () => {
  it('translates coal metric alerts into English copy', () => {
    const alert: AlertEvent = {
      id: 'a-1',
      level: 'danger',
      type: 'gas_overload',
      title: 'CH₄ 超标 — R-060',
      description: 'R-060 检测到 CH₄ 2.4%，超过安全阈值 1.5%，位置 Z=0m',
      robotId: 'R-060',
      timestamp: Date.now(),
      acknowledged: false,
    };

    const localized = localizeAlertCopy(alert, 'en-US', 'coal');
    assert.match(localized.title, /R-060/);
    assert.match(localized.description, /2\.4%/);
    assert.match(localized.description, /threshold 1\.5%/i);
    assert.match(localized.description, /Z=0m/i);
  });

  it('keeps Chinese copy unchanged in Chinese locale', () => {
    const alert: AlertEvent = {
      id: 'a-2',
      level: 'warning',
      type: 'battery_low',
      title: '电量告警 — R-024',
      description: 'R-024 电量仅剩 14%，建议尽快返回充电桩，当前任务: 采空区边界复核',
      robotId: 'R-024',
      timestamp: Date.now(),
      acknowledged: false,
    };

    const localized = localizeAlertCopy(alert, 'zh-CN', 'coal');
    assert.equal(localized.title, alert.title);
    assert.equal(localized.description, alert.description);
  });
});
