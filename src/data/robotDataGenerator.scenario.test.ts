import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMockRobots } from './robotDataGenerator';

test('coal fracture robots use coal gas tasks', () => {
  const robots = generateMockRobots('fracture', 'coal');
  const taskText = robots.map((robot) => robot.task).join('\n');

  assert.match(taskText, /瓦斯|巷道|采空区|CH4/);
  assert.ok(robots.every((robot) => robot.depth >= 0), 'coal depth should never be negative');
});
