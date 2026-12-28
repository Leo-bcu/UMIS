import type { Locale } from '../domain/i18nCatalog';

const TASK_TRANSLATIONS: Record<string, string> = {
  '裂缝精细探测': 'Detailed fracture scan',
  '瓦斯浓度巡检': 'Gas concentration patrol',
  '入口投放建图': 'Entry deployment mapping',
  '主运输巷点云建图': 'Main haulage roadway point-cloud mapping',
  '采空区边界复核': 'Goaf boundary review',
  '封堵墙注浆点复核': 'Seal-wall grouting point review',
  '暗流排水线巡测': 'Undercurrent drainage-line patrol',
  '瓦斯积聚点定位': 'Gas accumulation point localization',
  '巷道切片扫描': 'Roadway slice scan',
  'CH4巡检': 'CH4 patrol',
  'CO巡检': 'CO patrol',
  'O2巡检': 'O2 patrol',
  '风流/通风盲区排查': 'Airflow and ventilation blind-zone inspection',
  '矿压变化巡查': 'Mine pressure change patrol',
  '窄巷爬行': 'Narrow roadway crawl',
  '巷道顶板成像': 'Roadway roof imaging',
  '瓦斯局部积聚排查': 'Localized gas accumulation inspection',
  '水文异常探查': 'Hydrological anomaly survey',
  '三维扫描建图': '3D scan and mapping',
  'Mesh 中继转发': 'Mesh relay forwarding',
  '深部取样分析': 'Deep sample analysis',
  '顶板位移监测': 'Roof displacement monitoring',
  '温度梯度测绘': 'Temperature gradient mapping',
  '待命中': 'Standby',
  '狭窄裂缝爬行': 'Narrow-fracture crawl',
  '夹层结构成像': 'Interlayer imaging',
  '气体泄漏排查': 'Gas leak inspection',
  '裂隙扩张监测': 'Fracture expansion monitoring',
  '声发射信号采集': 'Acoustic emission capture',
  '水文参数探查': 'Hydrology survey',
  '微震活动监测': 'Microseismic monitoring',
  '岩爆风险复核': 'Rockburst risk review',
  '应力异常巡测': 'Stress anomaly patrol',
  '采空区稳定性评估': 'Goaf stability assessment',
};

export function localizeTask(task: string, locale: Locale = 'zh-CN'): string {
  if (locale === 'zh-CN') return task;
  return TASK_TRANSLATIONS[task] ?? task;
}
