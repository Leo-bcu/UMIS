import type { Robot, RobotModel, RobotStatus, MeshRole, DataSourceType, ScenarioType, Monitor, MonitorStatus, MonitorFrame } from '../types';
import { getCoalMineDeploymentPathPoints, generateFractureNetwork } from './fractureDataGenerator';

const MONITOR_IMAGE_MODULES = import.meta.glob('../../approch/camera/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;
const MONITOR_IMAGE_POOL = Object.entries(MONITOR_IMAGE_MODULES)
  .map(([path, url]) => ({ path, url }))
  .sort((a, b) => a.path.localeCompare(b.path));
const DEMO_FALLBACK_IMAGE = `${import.meta.env.BASE_URL}robot.svg`;

function toPublicCameraPath(fileUrl: string): string {
  return fileUrl;
}

// Seeded random
let seed = 7777;
function sr(): number {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function rand(min: number, max: number): number {
  return min + sr() * (max - min);
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(sr() * arr.length)];
}

const TOTAL_ROBOTS = 200;
const TOTAL_MONITORS = 32;

// 型号权重分布（煤矿瓦斯巡测：蛇形+履带混合，更像矿井窄巷和交错支巷）
const MODEL_WEIGHTS_FRACTURE: { model: RobotModel; weight: number }[] = [
  { model: 'snake', weight: 62 },
  { model: 'tracked', weight: 28 },
  { model: 'climbing', weight: 10 },
];

// 任务池（煤矿瓦斯巡测场景）
const TASKS_FRACTURE = [
  '入口投放建图',
  '主运输巷点云建图',
  '采空区边界复核',
  '封堵墙注浆点复核',
  '暗流排水线巡测',
  '瓦斯积聚点定位',
  '巷道切片扫描',
  'CH4巡检',
  'CO巡检',
  'O2巡检',
  '风流/通风盲区排查',
  'Mesh 中继转发',
  '矿压变化巡查',
  '温度梯度测绘',
  '待命中',
  '窄巷爬行',
  '巷道顶板成像',
  '瓦斯局部积聚排查',
  '裂隙扩张监测',
  '声发射信号采集',
  '水文异常探查',
];

// 状态权重（地下恶劣环境，故障率偏高）
const STATUS_WEIGHTS: { status: RobotStatus; weight: number }[] = [
  { status: 'online', weight: 60 },
  { status: 'low_battery', weight: 15 },
  { status: 'offline', weight: 12 },
  { status: 'maintenance', weight: 8 },
  { status: 'error', weight: 5 },
];

const MONITOR_STATUS_WEIGHTS: { status: MonitorStatus; weight: number }[] = [
  { status: 'online', weight: 72 },
  { status: 'warning', weight: 12 },
  { status: 'offline', weight: 10 },
  { status: 'maintenance', weight: 6 },
];

function weightedPick<T extends { weight: number }>(items: T[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = sr() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[0];
}

/**
 * 获取机器人在煤矿巷道网络中的部署位置
 * - 使用路径点（密集），确保机器人始终在巷道线上
 * - 偏移 ±0.5 以内，视觉上紧贴
 */
function getRobotPosition(index: number): [number, number, number] {
  const pathPoints = getCoalMineDeploymentPathPoints();

  if (pathPoints.length > 0) {
    const progress = Math.min(1, index / (TOTAL_ROBOTS - 1));
    const idx = Math.min(pathPoints.length - 1, Math.floor(progress * (pathPoints.length - 1)));
    const basePos = pathPoints[idx];
    const lateral = (index % 5 - 2) * 0.06;
    return [
      Math.round((basePos[0] + lateral) * 10) / 10,
      Math.round(basePos[1] * 10) / 10,
      Math.round((basePos[2] - lateral) * 10) / 10,
    ];
  }

  // 兜底
  return [
    Math.round(rand(-45, 45) * 10) / 10,
    Math.round(rand(-15, 15) * 10) / 10,
    Math.round(rand(-35, 35) * 10) / 10,
  ];
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function generateMonitorPosition(index: number): [number, number, number] {
  const pathPoints = getCoalMineDeploymentPathPoints();

  if (pathPoints.length === 0) return [0, 0, 0];
  const coalStructureIds = ['G-000', 'G-001', 'G-002', 'G-003', 'G-004'];
  const structureId = coalStructureIds[index % coalStructureIds.length];
  const pathAnchors: Record<string, [number, number, number][]> = {
    'G-000': [[-46, 11, -25], [-44, 5, -23], [-40, 0, -21], [-36, -5, -19], [-30, -12, -16], [-24, -19, -13]],
    'G-001': [[-20, -22, -12], [-10, -24, -10], [0, -25, -9], [10, -26, -7], [22, -29, -4], [34, -31, 2], [46, -34, 8]],
    'G-002': [[-24, -18, 4], [-12, -21, 6], [0, -24, 8], [12, -27, 12], [24, -31, 18], [36, -35, 24], [46, -38, 30]],
    'G-003': [[0, -26, -8], [-3, -33, 0], [-6, -40, 10], [-8, -47, 20], [-4, -52, 27], [0, -56, 34], [4, -59, 38]],
    'G-004': [[18, -36, 18], [24, -42, 24], [30, -48, 30], [38, -52, 36], [46, -56, 36]],
  };
  const anchors = pathAnchors[structureId];
  const anchor = anchors[index % anchors.length];
  const lateral = ((index % 5) - 2) * 0.22;
  const vertical = ((index % 3) - 1) * 0.08;
  return [
    round(anchor[0] + lateral, 2),
    round(anchor[1] + vertical, 2),
    round(anchor[2] - lateral * 0.3, 2),
  ];
}

function generateRobot(index: number): Robot {
  const position = getRobotPosition(index);
  const modelWeights = MODEL_WEIGHTS_FRACTURE;
  const tasks = TASKS_FRACTURE;
  const model = weightedPick(modelWeights).model;
  const status = weightedPick(STATUS_WEIGHTS).status;

  const meshRole: MeshRole = index < 8 ? 'gateway' : index < 46 ? 'relay' : index < 118 ? 'edge' : 'leaf';

  const meshConnected = status === 'online' || status === 'low_battery'
    ? sr() > 0.05
    : sr() > 0.7;

  let battery: number;
  if (status === 'low_battery') battery = Math.floor(rand(3, 20));
  else if (status === 'offline') battery = Math.floor(rand(0, 15));
  else if (status === 'maintenance') battery = Math.floor(rand(50, 100));
  else battery = Math.floor(rand(25, 100));

  // 煤矿：地表投放点 y≈18，实际深度按井下垂深折算，越深入巷道越大。
  const depth = Math.max(0, Math.round((18 - position[1]) * 10));

  const signalStrength = Math.round(-40 - depth * 0.3 + rand(-8, 8));

  // 煤矿瓦斯：主指标 / 温度 / 辅助读数
  const ch4 = round(rand(0.1, 4.5), 2);
  const temperature = round(22 + depth * 0.15 + rand(-3, 8), 1);
  const humidity = Math.round(rand(45, 95));

  return {
    id: `R-${String(index + 1).padStart(3, '0')}`,
    model,
    status,
    position,
    battery,
    meshRole,
    meshConnected,
    task: pick(tasks),
    depth,
    signalStrength,
    sensors: { ch4, temperature, humidity },
    lastUpdate: Date.now() - Math.floor(rand(0, 300000)),
  };
}

let cachedRobots: Robot[] | null = null;
let cachedMonitors: Monitor[] | null = null;
let monitorFrameCursor = 0;

function pickMonitorImage(index: number): string {
  if (MONITOR_IMAGE_POOL.length === 0) return DEMO_FALLBACK_IMAGE;
  const item = MONITOR_IMAGE_POOL[index % MONITOR_IMAGE_POOL.length] ?? null;
  return item ? toPublicCameraPath(item.url) : DEMO_FALLBACK_IMAGE;
}

function buildMonitorFrames(monitorId: string, labels: string[], baseIndex: number): MonitorFrame[] {
  const now = Date.now();
  const primaryImage = pickMonitorImage(baseIndex);
  return Array.from({ length: 4 }, (_, i) => ({
    index: i + 1,
    imageUrl: i === 0 ? primaryImage : primaryImage,
    capturedAt: now - i * 1000,
    recognizedLabels: i === 0 ? labels : [],
  }));
}

function generateMonitor(index: number): Monitor {
  const position = generateMonitorPosition(index);
  const status = weightedPick(MONITOR_STATUS_WEIGHTS).status;
  const battery = status === 'offline' ? Math.floor(rand(0, 20)) : Math.floor(rand(20, 100));
  const tasks = ['巷道温湿度监测', '瓦斯扩散监测', '风流状态采集', '结构位移预警', '设备振动监听', '边界环境巡查'];
  const coalStructureIds = ['G-000', 'G-001', 'G-002', 'G-003', 'G-004'];
  const relatedCoalStructureId = coalStructureIds[index % coalStructureIds.length];
  const labelPools: Record<string, Array<{ labelEn: string; labelZh: string; count: number }>> = {
    'G-000': [
      { labelEn: 'support_structure', labelZh: '支护结构', count: 2 },
      { labelEn: 'cable', labelZh: '电缆', count: 2 },
      { labelEn: 'tube', labelZh: '管道', count: 1 },
    ],
    'G-001': [
      { labelEn: 'person', labelZh: '人员', count: 1 },
      { labelEn: 'mining_machine', labelZh: '采掘机械', count: 1 },
      { labelEn: 'container', labelZh: '容器', count: 1 },
    ],
    'G-002': [
      { labelEn: 'electrical_device', labelZh: '电气设备', count: 1 },
      { labelEn: 'indicator', labelZh: '指示器', count: 1 },
      { labelEn: 'door', labelZh: '门', count: 1 },
    ],
    'G-003': [
      { labelEn: 'person', labelZh: '人员', count: 2 },
      { labelEn: 'rail_track', labelZh: '轨道', count: 1 },
      { labelEn: 'rescue_equipment', labelZh: '救援装备', count: 1 },
    ],
    'G-004': [
      { labelEn: 'support_structure', labelZh: '支护结构', count: 1 },
      { labelEn: 'cable', labelZh: '电缆', count: 1 },
      { labelEn: 'tube', labelZh: '管道', count: 2 },
    ],
  };
  const detectionSummary = labelPools[relatedCoalStructureId];
  const recognizedLabels = detectionSummary.map((item) => item.labelZh);
  return {
    id: `J-${String(index + 1).padStart(3, '0')}`,
    status,
    position,
    battery,
    task: pick(tasks),
    depth: Math.max(0, Math.round((18 - position[1]) * 10)),
    signalStrength: Math.round(-35 - index * 0.4 + rand(-4, 4)),
    coverageRadius: round(rand(6, 14), 1),
    relatedCoalStructureId,
    recognizedLabels,
    detectionSummary,
    frameHistory: buildMonitorFrames(`J-${String(index + 1).padStart(3, '0')}`, recognizedLabels, index),
    sensors: { ch4: round(rand(0.1, 4.2), 2), temperature: round(rand(18, 34), 1), humidity: round(rand(45, 92), 1) },
    lastUpdate: Date.now() - Math.floor(rand(0, 180000)),
  };
}

export function generateMockRobots(_dataSource: DataSourceType = 'fracture', _scenario: ScenarioType = 'coal'): Robot[] {
  if (cachedRobots) return cachedRobots;
  generateFractureNetwork('coal');
  seed = 7777;
  cachedRobots = [];
  for (let i = 0; i < TOTAL_ROBOTS; i++) cachedRobots.push(generateRobot(i));
  return cachedRobots;
}

export function generateMockMonitors(_dataSource: DataSourceType = 'fracture', scenario: ScenarioType = 'coal'): Monitor[] {
  if (cachedMonitors) return cachedMonitors;
  generateFractureNetwork(scenario);
  seed = 9127;
  cachedMonitors = [];
  for (let i = 0; i < TOTAL_MONITORS; i++) cachedMonitors.push(generateMonitor(i));
  return cachedMonitors;
}

export function getMockRobotStats(dataSource: DataSourceType = 'fracture', scenario: ScenarioType = 'coal') {
  const robots = generateMockRobots(dataSource, scenario);
  const online = robots.filter(r => r.status === 'online').length;
  const offline = robots.filter(r => r.status === 'offline').length;
  const lowBattery = robots.filter(r => r.status === 'low_battery').length;
  const error = robots.filter(r => r.status === 'error').length;
  const maintenance = robots.filter(r => r.status === 'maintenance').length;
  const meshConnected = robots.filter(r => r.meshConnected).length;
  const avgBattery = Math.round(robots.reduce((s, r) => s + r.battery, 0) / robots.length);
  return { total: robots.length, online, offline, lowBattery, error, maintenance, meshConnected, avgBattery };
}

export function getMockMonitorStats(dataSource: DataSourceType = 'fracture', scenario: ScenarioType = 'coal') {
  const monitors = generateMockMonitors(dataSource, scenario);
  const online = monitors.filter((m) => m.status === 'online').length;
  const offline = monitors.filter((m) => m.status === 'offline').length;
  const warning = monitors.filter((m) => m.status === 'warning').length;
  const maintenance = monitors.filter((m) => m.status === 'maintenance').length;
  const avgBattery = Math.round(monitors.reduce((sum, monitor) => sum + monitor.battery, 0) / monitors.length);
  return { total: monitors.length, online, offline, warning, maintenance, avgBattery };
}
