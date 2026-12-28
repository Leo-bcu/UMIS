import type { ScenarioType, SensorReading } from '../types';
import type { Locale } from '../domain/i18nCatalog';

export interface SceneMetricConfig {
  key: keyof SensorReading;
  label: string;
  unit: string;
  threshold: number;
  fallbackBase: number[];
}

export interface SceneSemantics {
  objectLabel: string;
  networkLabel: string;
  nodeLabel: string;
  regionPrefix: string;
  status: {
    nodeLabel: string;
    confidenceLabel: string;
    overThresholdLabel: string;
    throughputLabel: string;
  };
  threshold: {
    label: string;
    unit: string;
    min: number;
    max: number;
    step: number;
    defaultValue: number;
    precision: number;
    tooltip: string;
  };
  trend: {
    primary: SceneMetricConfig;
    temperature: SceneMetricConfig;
    aux: SceneMetricConfig;
  };
  robotTelemetry: {
    primary: { label: string; unit: string; threshold: number };
    temperature: { label: string; unit: string };
    aux: { label: string; unit: string };
  };
  export: {
    reportAudience: string;
    objectDescription: string;
    sensorMatrixDescription: string;
  };
}

export const SCENE_SEMANTICS: Record<ScenarioType, SceneSemantics> = {
  coal: {
    objectLabel: '巷道裂隙',
    networkLabel: '煤矿巷道瓦斯巡测网络',
    nodeLabel: '巷道测点',
    regionPrefix: '巷道段',
    status: {
      nodeLabel: '气体传感节点',
      confidenceLabel: '平均置信度',
      overThresholdLabel: 'CH₄ 超标区',
      throughputLabel: '数据吞吐',
    },
    threshold: {
      label: '瓦斯报警红线',
      unit: '%',
      min: 0.5,
      max: 5,
      step: 0.1,
      defaultValue: 1.5,
      precision: 1,
      tooltip: '拖动滑块调整 CH₄ 报警阈值。3D 巷道/裂隙网络会按节点实测浓度重绘，高于阈值的区域显示为风险色。',
    },
    trend: {
      primary: { key: 'ch4_pct', label: 'CH₄ 浓度', unit: '%', threshold: 1.5, fallbackBase: [1.8, 2.6, 0.6, 1.2] },
      temperature: { key: 'temperature_c', label: '巷道温度', unit: '°C', threshold: 40, fallbackBase: [35, 40, 28, 32] },
      aux: { key: 'co_ppm', label: 'CO 浓度', unit: 'ppm', threshold: 50, fallbackBase: [8, 28, 2, 15] },
    },
    robotTelemetry: {
      primary: { label: 'CH₄', unit: '%', threshold: 1.5 },
      temperature: { label: '温度', unit: '°C' },
      aux: { label: '湿度', unit: '%' },
    },
    export: {
      reportAudience: '矿长/安监/投资人',
      objectDescription: '矿井巷道切片、细小裂隙、通风盲区与机器人路径的 3D 模型。',
      sensorMatrixDescription: '巷道测点 CH₄、CO、O₂、温度、机器人状态、Mesh 覆盖与告警事件。',
    },
  },
};

export function getSceneSemantics(scenario: ScenarioType | string): SceneSemantics {
  return SCENE_SEMANTICS[scenario as ScenarioType] ?? SCENE_SEMANTICS.coal;
}

export function getLocalizedSceneLabels(scenario: ScenarioType | string, locale: Locale = 'zh-CN') {
  const semantics = getSceneSemantics(scenario);
  if (locale === 'zh-CN') {
    return {
      status: semantics.status,
      trend: {
        primaryLabel: `平均${semantics.trend.primary.label}`,
      },
    };
  }

  const labelMap: Record<ScenarioType, {
    nodeLabel: string;
    confidenceLabel: string;
    overThresholdLabel: string;
    throughputLabel: string;
    primaryLabel: string;
  }> = {
    coal: {
      nodeLabel: 'Sensor Nodes',
      confidenceLabel: 'Avg Confidence',
      overThresholdLabel: 'CH4 Risk Zones',
      throughputLabel: 'Data Throughput',
      primaryLabel: 'Avg CH4',
    },
  };

  const localized = labelMap[scenario as ScenarioType] ?? labelMap.coal;
  return {
    status: {
      nodeLabel: localized.nodeLabel,
      confidenceLabel: localized.confidenceLabel,
      overThresholdLabel: localized.overThresholdLabel,
      throughputLabel: localized.throughputLabel,
    },
    trend: {
      primaryLabel: localized.primaryLabel,
    },
  };
}

export function getLocalizedSceneObjectLabel(scenario: ScenarioType | string, locale: Locale = 'zh-CN') {
  const semantics = getSceneSemantics(scenario);
  if (locale === 'zh-CN') return semantics.objectLabel;

  const labelMap: Record<ScenarioType, string> = {
    coal: 'Mine Roadway',
  };

  return labelMap[scenario as ScenarioType] ?? labelMap.coal;
}

export function getLocalizedNetworkLabel(scenario: ScenarioType | string, locale: Locale = 'zh-CN') {
  const semantics = getSceneSemantics(scenario);
  if (locale === 'zh-CN') return semantics.networkLabel;

  const labelMap: Record<ScenarioType, string> = {
    coal: 'Coal-Gas Roadway Network',
  };

  return labelMap[scenario as ScenarioType] ?? labelMap.coal;
}

export function getLocalizedThresholdCopy(scenario: ScenarioType | string, locale: Locale = 'zh-CN') {
  const semantics = getSceneSemantics(scenario);
  if (locale === 'zh-CN') {
    return semantics.threshold;
  }

  const copyMap: Record<ScenarioType, { label: string; tooltip: string; unit?: string }> = {
    coal: {
      label: 'CH4 Alarm Threshold',
      tooltip: 'Adjust the CH4 alarm threshold. The 3D roadway and fissure network is recolored from measured node values, and regions above the threshold are highlighted as risk zones.',
    },
  };

  return {
    ...semantics.threshold,
    ...copyMap[scenario as ScenarioType],
  };
}

export function getLocalizedTrendLabels(scenario: ScenarioType | string, locale: Locale = 'zh-CN') {
  const semantics = getSceneSemantics(scenario);
  if (locale === 'zh-CN') {
    return semantics.trend;
  }

  const labelMap: Record<ScenarioType, { primary: string; temperature: string; aux: string; primaryUnit?: string; auxUnit?: string; temperatureUnit?: string }> = {
    coal: { primary: 'CH4 Concentration', temperature: 'Roadway Temperature', aux: 'CO Concentration' },
  };

  const localized = labelMap[scenario as ScenarioType] ?? labelMap.coal;
  return {
    ...semantics.trend,
    primary: { ...semantics.trend.primary, label: localized.primary, unit: localized.primaryUnit ?? semantics.trend.primary.unit },
    temperature: { ...semantics.trend.temperature, label: localized.temperature, unit: localized.temperatureUnit ?? semantics.trend.temperature.unit },
    aux: { ...semantics.trend.aux, label: localized.aux, unit: localized.auxUnit ?? semantics.trend.aux.unit },
  };
}
