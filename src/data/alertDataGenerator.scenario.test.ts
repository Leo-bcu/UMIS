import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMockAlerts } from './alertDataGenerator';
import { generateMockRobots } from './robotDataGenerator';
import type { Robot } from '../types';

function robot(id: string): Robot {
  return {
    id,
    model: 'snake',
    status: 'online',
    position: [12, -8, -210],
    battery: 84,
    meshRole: 'relay',
    meshConnected: true,
    task: '场景探测',
    depth: 210,
    signalStrength: -58,
    sensors: {
      ch4: 3.4,
      temperature: 42,
      humidity: 68,
    },
    lastUpdate: Date.now(),
  };
}

function withDeterministicRandom<T>(fn: () => T): T {
  const originalRandom = Math.random;
  Math.random = () => 0.9;
  try {
    return fn();
  } finally {
    Math.random = originalRandom;
  }
}

test('coal fracture scenario alerts use coal gas terminology', () => {
  const alerts = withDeterministicRandom(() => generateMockAlerts([robot('R-001')], 'fracture', 'coal'));
  const text = alerts.map((alert) => `${alert.title} ${alert.description}`).join('\n');

  assert.match(text, /CH₄|CH4|瓦斯/);
});

test('system startup alert reports the actual robot list size', () => {
  const robots = generateMockRobots('fracture', 'coal');
  const alerts = withDeterministicRandom(() => generateMockAlerts(robots, 'fracture', 'coal'));
  const startup = alerts.find((alert) => alert.type === 'system' && alert.title === '系统启动完成');

  assert.ok(startup);
  assert.match(startup!.description, new RegExp(`${robots.length} 台机器人已注册`));
});
