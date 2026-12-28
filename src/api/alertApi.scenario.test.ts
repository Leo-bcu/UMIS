import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAlerts } from './alertApi';

test('fetchAlerts returns coal scenario alerts', async () => {
  const alerts = await fetchAlerts(undefined, 'fracture', 'coal');
  const text = alerts.map((alert) => `${alert.title} ${alert.description}`).join('\n');

  assert.ok(alerts.length > 0);
  assert.match(text, /瓦斯|顶板|CH₄|CO|煤矿|巷道|通风|巡检/);
});
