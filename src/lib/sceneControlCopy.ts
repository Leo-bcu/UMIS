import type { ScenarioType } from '../types';
import type { Locale } from '../domain/i18nCatalog';

export interface StructureLayerCopy {
  label: string;
  desc: string;
}

const STRUCTURE_LAYER_COPY: Record<ScenarioType, StructureLayerCopy | null> = {
  coal: { label: '矿井巷道围岩', desc: '半透明矿井巷道切片与围岩边界' },
};

export function getStructureLayerCopy(scenario: ScenarioType): StructureLayerCopy | null {
  return STRUCTURE_LAYER_COPY[scenario];
}

export function getLocalizedStructureLayerCopy(
  scenario: ScenarioType,
  locale: Locale = 'zh-CN',
): StructureLayerCopy | null {
  const base = getStructureLayerCopy(scenario);
  if (!base || locale === 'zh-CN') return base;

  const translations: Record<ScenarioType, StructureLayerCopy | null> = {
    coal: { label: 'Mine Roadway Shell', desc: 'Semi-transparent mine-roadway slice and surrounding rock boundary' },
  };

  return translations[scenario];
}

export function getPhysicalTruthCopy(scenario: ScenarioType, locale: Locale = 'zh-CN'): string {
  const structure = getLocalizedStructureLayerCopy(scenario, locale);
  const structureLabel = structure?.label;
  const objectLabel: Record<ScenarioType, { zh: string; en: string }> = {
    coal: { zh: '巷道/裂隙网络', en: 'roadway and fissure network' },
  };

  const visibleLayers = locale === 'zh-CN'
    ? (structureLabel
      ? `原始点云+${structureLabel}+${objectLabel[scenario].zh}+机器人`
      : `原始点云+${objectLabel[scenario].zh}+机器人`)
    : (structureLabel
      ? `raw point cloud + ${structureLabel} + ${objectLabel[scenario].en} + robots`
      : `raw point cloud + ${objectLabel[scenario].en} + robots`);

  return locale === 'zh-CN'
    ? `合规审计模式：已关闭AI解译图层，仅显示${visibleLayers}`
    : `Compliance audit mode: AI interpretation layers are hidden; only ${visibleLayers} remain visible.`;
}
