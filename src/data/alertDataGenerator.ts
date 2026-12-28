/**
 * 实时告警事件 mock 数据生成器
 * 架构原则：
 * 1. 降低机器人设备类告警噪声（仅保留少量高优先级代表性告警）
 * 2. 增强摄像头视觉识别到的风险告警（关联官方条例引用与处置依据）
 */

import type { Robot, Monitor, DataSourceType, ScenarioType, AlertEvent, AlertLevel, AlertType } from '../types';
import {
  CAMERA_VISUAL_RISK_RULES,
  detectCompoundVisualRisks,
  getMonitorDetectionCounts,
} from '../domain/cameraVisualRisks';
import {
  formatRegulationCitation,
  getRegulationEntryById,
} from '../domain/regulationRetriever';
export type { AlertEvent, AlertLevel, AlertType } from '../types';

/** 场景特定告警配置 */
interface ScenarioAlertCfg {
  primaryLabel: string;     // 主监测指标名称
  primaryUnit: string;      // 单位
  primaryThreshold: number;  // 告警阈值
  primaryTitle: string;      // 告警标题
  tempLabel: string;         // 温度指标名称
  tempThreshold: number;     // 温度告警阈值(°C)
  secondaryLabel?: string;
  secondaryThreshold?: number;
  depthLabel: string;        // 距离/深度标签
  robotCount: number;        // 系统告警中的默认机器人数量
}

const SCENARIO_CFG: ScenarioAlertCfg = {
  primaryLabel: 'CH₄', primaryUnit: '%', primaryThreshold: 1.5,
  primaryTitle: 'CH₄ 浓度超标', tempLabel: '环境温度', tempThreshold: 40,
  depthLabel: 'Z', robotCount: 200,
};

/** Mock 告警中保留的机器人告警上限（降低机器人信息占比，突出摄像头视觉风险） */
const MAX_ROBOT_ALERTS = 8;

function systemAlertsFor(
  cfg: ScenarioAlertCfg,
  robotCount: number,
  monitorCount: number,
): { type: AlertType; level: AlertLevel; title: string; desc: string }[] {
  const cameraPart = monitorCount > 0 ? `，${monitorCount} 台监控摄像头已启用视觉风险识别` : '';
  return [
    {
      type: 'system',
      level: 'info',
      title: '系统启动完成',
      desc: `智慧矿山安全监测系统初始化完毕，${robotCount} 台机器人已注册${cameraPart}，Mesh 网络拓扑建立成功`,
    },
    {
      type: 'task_complete',
      level: 'info',
      title: '区域扫描完成',
      desc: `三维扫描任务完成，重建 12,000 个体素节点，点云置信度 60%，当前场景主指标为 ${cfg.primaryLabel}`,
    },
  ];
}

// 按数据源 + 子场景分别缓存。
const cache: Record<string, AlertEvent[]> = {};

function cacheKeyFor(dataSource: DataSourceType, scenario: ScenarioType): string {
  return dataSource === 'fracture' ? `fracture:${scenario}` : dataSource;
}

export function generateMockAlerts(
  robots?: Robot[],
  dataSource: DataSourceType = 'fracture',
  scenario: ScenarioType = 'coal',
  monitors?: Monitor[],
): AlertEvent[] {
  const cacheKey = cacheKeyFor(dataSource, scenario);
  const canUseCache = !monitors && (robots?.length ?? 0) === SCENARIO_CFG.robotCount;
  if (canUseCache && cache[cacheKey]) return cache[cacheKey]!;
  if (!robots) return [];

  const cfg = SCENARIO_CFG;
  const alerts: AlertEvent[] = [];
  let counter = 0;

  // 1. System alerts（使用真实传入数量）
  for (const sys of systemAlertsFor(cfg, robots.length, monitors?.length ?? 0)) {
    alerts.push({
      id: `alert-${String(++counter).padStart(4, '0')}`,
      level: sys.level,
      type: sys.type,
      title: sys.title,
      description: sys.desc,
      timestamp: Date.now() - Math.floor(Math.random() * 3600000 * 2),
      acknowledged: false,
    });
  }

  // 2. Camera visual risk alerts（核心风险来源：组合风险优先，其次单类高危视觉风险）
  if (monitors && monitors.length > 0) {
    for (const m of monitors) {
      const counts = getMonitorDetectionCounts(m);
      const detectedKeys = Object.keys(counts).filter((k) => counts[k] > 0);
      if (detectedKeys.length === 0) continue;

      const compoundRisks = detectCompoundVisualRisks(counts);
      if (compoundRisks.length > 0) {
        const cr = compoundRisks[0];
        const entry = getRegulationEntryById(cr.entryId);
        const cite = entry ? formatRegulationCitation(entry) : cr.entryId;
        const measure = entry?.measurePoints?.[0]?.replace(/\s+/g, ' ').trim();
        alerts.push({
          id: `alert-${String(++counter).padStart(4, '0')}`,
          level: cr.level,
          type: 'camera_risk',
          title: `视觉识别高危 — ${m.id} ${cr.title.split('（')[0]}`,
          description: `${cr.reason}${measure ? ` 处置建议：${measure.slice(0, 80)}${measure.length > 80 ? '…' : ''}` : ''}`,
          monitorId: m.id,
          regulationRef: cite,
          position: m.position,
          timestamp: Date.now() - Math.floor(Math.random() * 900000),
          acknowledged: Math.random() > 0.75,
        });
        continue;
      }

      const matchedRule = CAMERA_VISUAL_RISK_RULES.find((r) => detectedKeys.includes(r.classKey));
      if (matchedRule && (m.status === 'warning' || m.status === 'offline' || Math.random() > 0.55)) {
        const entry = getRegulationEntryById(matchedRule.entryIds[0]);
        const cite = entry ? formatRegulationCitation(entry) : matchedRule.entryIds[0];
        const measure = entry?.measurePoints?.[0]?.replace(/\s+/g, ' ').trim();
        alerts.push({
          id: `alert-${String(++counter).padStart(4, '0')}`,
          level: matchedRule.severity === 'danger' ? 'danger' : 'warning',
          type: 'camera_risk',
          title: `视觉识别风险 — ${m.id} ${matchedRule.riskTitle}`,
          description: `识别目标：${matchedRule.labelZh}。${matchedRule.observableSignals}${measure ? ` 处置建议：${measure.slice(0, 70)}${measure.length > 70 ? '…' : ''}` : ''}`,
          monitorId: m.id,
          regulationRef: cite,
          position: m.position,
          timestamp: Date.now() - Math.floor(Math.random() * 1200000),
          acknowledged: Math.random() > 0.7,
        });
      }
    }
  }

  // 3. Robot-based alerts（降噪处理：优先保留气体/高温/硬件故障等关键告警，并限制总量）
  const robotCandidates: AlertEvent[] = [];
  for (const r of robots) {
    let triggered = false;
    let level: AlertLevel = 'warning';
    let title = '';
    let desc = '';
    let type: AlertType = 'system';
    let emitThreshold = 0.85;

    if (r.sensors.ch4 > cfg.primaryThreshold) {
      const primaryReading = r.sensors.ch4;
      triggered = true; level = 'danger'; type = 'gas_overload';
      title = `${cfg.primaryTitle} — ${r.id}`;
      desc = `${r.id} 检测到 ${cfg.primaryLabel} ${primaryReading}${cfg.primaryUnit}，超过安全阈值 ${cfg.primaryThreshold}${cfg.primaryUnit}，位置 ${cfg.depthLabel}=${r.depth}m`;
      emitThreshold = 0.5;
    } else if (r.status === 'error') {
      triggered = true; level = 'danger'; type = 'robot_error';
      title = `设备故障 — ${r.id}`;
      desc = `${r.id} 报告硬件异常，型号 ${r.model}，需要人工介入检查`;
      emitThreshold = 0.75;
    } else if (r.sensors.temperature > cfg.tempThreshold) {
      triggered = true; level = 'danger'; type = 'temp_anomaly';
      title = `${cfg.tempLabel}异常 — ${r.id}`;
      desc = `${r.id} ${cfg.tempLabel} ${r.sensors.temperature}°C，超出正常范围，位置 ${cfg.depthLabel}=${r.depth}m`;
      emitThreshold = 0.75;
    } else if (r.status === 'offline') {
      triggered = true; level = 'warning'; type = 'robot_offline';
      title = `机器人离线 — ${r.id}`;
      desc = `${r.id} 已失联，最后位置 [${r.position.map(v => v.toFixed(1)).join(', ')}]，${cfg.depthLabel}=${r.depth}m`;
    } else if (r.status === 'low_battery') {
      triggered = true; level = 'warning'; type = 'battery_low';
      title = `电量告警 — ${r.id}`;
      desc = `${r.id} 电量仅剩 ${r.battery}%，建议尽快返回充电桩，当前任务: ${r.task}`;
    } else if (!r.meshConnected && r.status !== 'maintenance') {
      triggered = true; level = 'warning'; type = 'mesh_disconnect';
      title = `Mesh 组网中断 — ${r.id}`;
      desc = `${r.id} 从 Mesh 网络掉线，角色 ${r.meshRole}，影响区域 ${cfg.depthLabel}=${r.depth}m 通信链路`;
    } else if (cfg.secondaryLabel && cfg.secondaryThreshold !== undefined && r.sensors.humidity > cfg.secondaryThreshold) {
      triggered = true; level = 'warning'; type = 'temp_anomaly';
      title = `${cfg.secondaryLabel} 异常 — ${r.id}`;
      desc = `${r.id} 检测到 ${cfg.secondaryLabel} 超过 ${cfg.secondaryThreshold}，位置 ${cfg.depthLabel}=${r.depth}m`;
    }

    if (triggered && Math.random() > emitThreshold) {
      robotCandidates.push({
        id: `alert-robot-${r.id}`,
        level, type, title, description: desc,
        robotId: r.id, position: r.position,
        timestamp: Date.now() - Math.floor(Math.random() * 1800000),
        acknowledged: Math.random() > 0.6,
      });
    }
  }

  // 机器人告警按严重程度优先排序并限量截取
  robotCandidates.sort((a, b) => (a.level === 'danger' ? 0 : 1) - (b.level === 'danger' ? 0 : 1));
  for (const rc of robotCandidates.slice(0, MAX_ROBOT_ALERTS)) {
    alerts.push({
      ...rc,
      id: `alert-${String(++counter).padStart(4, '0')}`,
    });
  }

  alerts.sort((a, b) => b.timestamp - a.timestamp);
  if (canUseCache) cache[cacheKey] = alerts;
  return alerts;
}
