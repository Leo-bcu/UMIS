import type { Locale } from './i18nCatalog';
import type { ScenarioType, SensorReading } from '../types';

// 4 色语义体系 — 与 FractureDetailPanel RISK_COLORS 对齐
export type RiskLevel = 'safe' | 'caution' | 'warning' | 'danger';

export interface PrimaryMetric {
  label: string;
  value: number;
  unit: string;
  /** 该指标是否已超阈值（决定是否标红） */
  over: boolean;
}

export interface RiskSummary {
  /** 0-100 综合安全评分 */
  score: number;
  level: RiskLevel;
  /** 一句话人话解释，场景化 */
  reason: string;
  /** 该场景下最该关注的 3 个核心指标 */
  primaryMetrics: PrimaryMetric[];
}

interface ScenarioRiskRule {
  evaluate: (sr: SensorReading) => { deductions: number; reasons: string[]; dangerHit: boolean };
  primaryMetrics: (sr: SensorReading) => PrimaryMetric[];
}

const RULES: Record<ScenarioType, ScenarioRiskRule> = {
  coal: {
    evaluate: (sr) => {
      const deductions: number[] = [];
      const reasons: string[] = [];
      let dangerHit = false;
      if (sr.ch4_pct > 3.0) { deductions.push(40); reasons.push('CH₄ 严重超标，存在爆炸风险'); dangerHit = true; }
      else if (sr.ch4_pct > 1.5) { deductions.push(25); reasons.push('CH₄ 浓度超标，建议加强通风'); }
      else if (sr.ch4_pct > 1.0) deductions.push(10);
      if (sr.co_ppm > 24) { deductions.push(15); reasons.push('CO 浓度偏高，警惕阴燃'); }
      if (sr.h2s_ppm > 10) { deductions.push(15); reasons.push('H₂S 超标，有毒有害'); }
      if (sr.water_pressure_mpa > 5) { deductions.push(20); reasons.push('水压偏高，警惕突水'); }
      if (sr.microseismic_count > 15) { deductions.push(20); reasons.push('微震活动剧烈，岩爆风险'); dangerHit = true; }
      else if (sr.microseismic_count > 10) deductions.push(10);
      if (sr.temperature_c > 35) deductions.push(5);
      return { deductions: deductions.reduce((a, b) => a + b, 0), reasons, dangerHit };
    },
    primaryMetrics: (sr) => [
      { label: 'CH₄', value: sr.ch4_pct, unit: '%', over: sr.ch4_pct > 1.5 },
      { label: '温度', value: sr.temperature_c, unit: '°C', over: sr.temperature_c > 35 },
      { label: '微震', value: sr.microseismic_count, unit: '次/h', over: sr.microseismic_count > 15 },
    ],
  },
};

const REASON_EN: Record<string, string> = {
  'CH₄ 严重超标，存在爆炸风险': 'CH4 is critically high; explosion risk',
  'CH₄ 浓度超标，建议加强通风': 'CH4 exceeds the limit; increase ventilation',
  'CO 浓度偏高，警惕阴燃': 'CO is elevated; watch for smoldering',
  'H₂S 超标，有毒有害': 'H2S exceeds the limit; toxic hazard',
  '水压偏高，警惕突水': 'Water pressure is high; inrush risk',
  '微震活动剧烈，岩爆风险': 'Microseismic activity is intense; rockburst risk',
  '各项指标在安全范围内': 'All indicators are within the safe range',
};

const METRIC_LABEL_EN: Record<string, string> = {
  '温度': 'Temperature',
  '微震': 'Microseismic',
};

function localizeSummary(summary: RiskSummary, locale: Locale): RiskSummary {
  if (locale === 'zh-CN') return summary;
  return {
    ...summary,
    reason: REASON_EN[summary.reason] ?? summary.reason,
    primaryMetrics: summary.primaryMetrics.map((metric) => ({
      ...metric,
      label: METRIC_LABEL_EN[metric.label] ?? metric.label,
    })),
  };
}

export function summarizeRisk(sr: SensorReading, scenario: ScenarioType, locale: Locale = 'zh-CN'): RiskSummary {
  const rule = RULES[scenario] ?? RULES.coal;
  const { deductions, reasons, dangerHit } = rule.evaluate(sr);
  const score = Math.max(0, Math.min(100, Math.round(100 - deductions)));
  const level: RiskLevel = dangerHit || score < 40 ? 'danger' : score < 60 ? 'warning' : score < 80 ? 'caution' : 'safe';
  // 取最关键的一条原因；无问题时给正常文案
  const reason = reasons[0] ?? '各项指标在安全范围内';
  return localizeSummary({ score, level, reason, primaryMetrics: rule.primaryMetrics(sr) }, locale);
}
