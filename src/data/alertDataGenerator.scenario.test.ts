import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMockAlerts } from './alertDataGenerator';
import { generateMockRobots } from './robotDataGenerator';
import type { Monitor, Robot } from '../types';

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

test('mock alerts cap robot noise and include camera visual risks with citations', () => {
  const robots = generateMockRobots('fracture', 'coal');
  const monitors: Monitor[] = Array.from({ length: 10 }, (_, idx) => ({
    id: `J-${String(idx + 1).padStart(3, '0')}`,
    status: idx % 2 === 0 ? 'warning' : 'online',
    position: [idx * 2, -20, 5],
    battery: 85,
    task: '巷道巡视',
    depth: 120,
    signalStrength: -50,
    coverageRadius: 12,
    lastUpdate: Date.now(),
    detectionSummary: idx % 2 === 0
      ? [
          { labelEn: 'person', labelZh: '人员', count: 1 },
          { labelEn: 'mining_machine', labelZh: '采掘机械', count: 1 },
        ]
      : [
          { labelEn: 'support_structure', labelZh: '支护结构', count: 2 },
        ],
  }));

  const alerts = withDeterministicRandom(() => generateMockAlerts(robots, 'fracture', 'coal', monitors));
  const robotAlerts = alerts.filter((a) => Boolean(a.robotId));
  const cameraAlerts = alerts.filter((a) => a.type === 'camera_risk');

  assert.ok(robotAlerts.length <= 8, `expected <= 8 robot alerts, got ${robotAlerts.length}`);
  assert.ok(cameraAlerts.length >= 5, `expected >= 5 camera alerts, got ${cameraAlerts.length}`);
  assert.ok(cameraAlerts.every((a) => Boolean(a.monitorId) && Boolean(a.regulationRef)));
});
