import type { ScenarioType, DataSourceType } from '../types';
import type { Locale } from '../domain/i18nCatalog';

interface DataSourceOptionLike {
  key: DataSourceType;
  icon?: string;
  scenario?: ScenarioType;
}

export function getFractureScenarioLabel(key: ScenarioType, locale: Locale) {
  const labels: Record<'coal', { zh: string; en: string }> = {
    coal: { zh: '煤矿瓦斯', en: 'Coal Gas' },
  };

  return labels[key]?.[locale === 'zh-CN' ? 'zh' : 'en'] ?? key;
}

export function getDataSourceCopy(option: DataSourceOptionLike, locale: Locale) {
  const map: Record<DataSourceType, { label: string; desc: string; shortLabel: string }> = {
    fracture: {
      label: locale === 'zh-CN' ? '模拟数据一·煤矿瓦斯巡测' : 'Mock Scene 1 · Coal Gas Swarm',
      shortLabel: locale === 'zh-CN' ? '煤矿瓦斯' : 'Coal Gas',
      desc: locale === 'zh-CN' ? '矿井巷道切片·微型集群瓦斯/CO/O₂巡测' : 'Mine roadway slice with micro-swarm CH4/CO/O2 patrol',
    },
  };

  return {
    ...option,
    ...map[option.key],
  };
}
