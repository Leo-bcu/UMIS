/**
 * 测量工具场景化配置 — 煤矿瓦斯巡测场景的标题、传感器字段和标签
 */

export type MeasureScenarioType = 'coal';

export interface SceneMeasureConfig {
  /** 框选面板标题 */
  areaTitle: string;
  /** 剖面面板标题 */
  profileTitle: string;
  /** 区域内测点称谓 */
  pointLabel: string;       // "裂缝测点" / "管段测点" / "设备测点"
  /** 密度标签 */
  densityLabel: string;     // "裂缝密度" / "管段密度" / "通道密度"

  /** 主传感器 */
  primaryKey: string;       // SensorReading 字段名
  primaryLabel: string;     // "CH₄" / "剂量率" / "壁厚减薄"
  primaryUnit: string;      // "%" / "mSv/h"
  primaryThreshold: number | ((gasThreshold: number) => number);

  /** 次传感器（框选第二行、剖面第六列） */
  secondaryKey: string;
  secondaryLabel: string;
  secondaryUnit: string;

  /** 温度标签（剖面用） */
  tempLabel: string;        // "温度(均)" / "操作温度(均)" / "冷却剂温度(均)"

  /** 是否显示 RQD + 岩质等级（地质场景 true，工业场景 false） */
  showRockGrade: boolean;

  /** 测距"坡角"的替代标签 */
  slopeAngleLabel: string;  // "坡角" / "倾斜角"
}

export interface LocalizedSceneMeasureCopy {
  areaTitle: string;
  profileTitle: string;
  pointLabel: string;
  densityLabel: string;
  primaryLabel: string;
  secondaryLabel: string;
  tempLabel: string;
  slopeAngleLabel: string;
}

export const SCENE_MEASURE_CONFIG: Record<MeasureScenarioType, SceneMeasureConfig> = {
  coal: {
    areaTitle: '煤矿瓦斯分析',
    profileTitle: '巷道剖面分析',
    pointLabel: '巷道测点',
    densityLabel: '巷道密度',
    primaryKey: 'ch4_pct',
    primaryLabel: 'CH₄',
    primaryUnit: '%',
    primaryThreshold: (gt) => gt,
    secondaryKey: 'co_ppm',
    secondaryLabel: 'CO(均)',
    secondaryUnit: 'ppm',
    tempLabel: '巷道温度(均)',
    showRockGrade: true,
    slopeAngleLabel: '坡角',
  },
};

/** 根据场景字符串获取测量配置（兼容 store 的 scenario 字段类型） */
export function getMeasureConfig(scenario: string, gasThreshold: number): SceneMeasureConfig {
  const cfg = SCENE_MEASURE_CONFIG[scenario as MeasureScenarioType] ?? SCENE_MEASURE_CONFIG.coal;
  return {
    ...cfg,
    primaryThreshold:
      typeof cfg.primaryThreshold === 'function'
        ? cfg.primaryThreshold(gasThreshold)
        : cfg.primaryThreshold,
  };
}

const ENGLISH_MEASURE_COPY: Record<MeasureScenarioType, LocalizedSceneMeasureCopy> = {
  coal: {
    areaTitle: 'Coal gas patrol analysis',
    profileTitle: 'Roadway cross-section',
    pointLabel: 'roadway checkpoints',
    densityLabel: 'roadway density',
    primaryLabel: 'CH4',
    secondaryLabel: 'avg CO',
    tempLabel: 'avg roadway temperature',
    slopeAngleLabel: 'slope angle',
  },
};

export function getLocalizedMeasureCopy(
  scenario: string,
  locale: 'zh-CN' | 'en-US',
  gasThreshold: number,
): LocalizedSceneMeasureCopy {
  const cfg = getMeasureConfig(scenario, gasThreshold);
  if (locale === 'zh-CN') {
    return {
      areaTitle: cfg.areaTitle,
      profileTitle: cfg.profileTitle,
      pointLabel: cfg.pointLabel,
      densityLabel: cfg.densityLabel,
      primaryLabel: cfg.primaryLabel,
      secondaryLabel: cfg.secondaryLabel,
      tempLabel: cfg.tempLabel,
      slopeAngleLabel: cfg.slopeAngleLabel,
    };
  }

  return ENGLISH_MEASURE_COPY[scenario as MeasureScenarioType] ?? ENGLISH_MEASURE_COPY.coal;
}
