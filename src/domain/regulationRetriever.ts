/**
 * 私有官方条例知识库检索引擎
 *
 * 数据真源: docs/地下矿井点位_生产活动_危害与风险_中国.xlsx
 * 生成产物: src/data/mineRegulationKB.json (由 scripts/build_regulation_kb.py 生成)
 *
 * 职责：
 * 1. 根据风险类型、传感器异常指标、点位名称或用户自然语言查询，检索最相关的官方条例处置措施。
 * 2. 提供可追溯的引用信息（来源文件、条款号、PDF页码、活动编号 A**** / 依据编号 E****）。
 * 3. 输出两种格式：
 *    - formatMeasuresForPrompt: 注入 Live LLM System Prompt 的紧凑上下文（防幻觉）
 *    - formatMeasuresMarkdown: 直接附加在 AI 回答中的结构化处置建议卡片/列表（Mock & Fallback 共用）
 */

import rawKB from '../data/mineRegulationKB.json';
import type { Fracture, ScenarioType } from '../types';

export interface RegulationSource {
  id: string;
  name: string;
}

export interface RegulationRisk {
  id: string;
  nature: string;
  name: string;
  aliases: string[];
  activityCount: number;
}

export interface RegulationEntry {
  id: string;
  mineType: string;
  system: string;
  area: string;
  location: string;
  activity: string;
  hazard: string;
  violation: string;
  riskIds: string[];
  evidenceId: string;
  sourceId: string;
  sourceName: string;
  page: string;
  article: string;
  excerpt: string;
  measurePoints: string[];
  note: string;
}

export interface RegulationKB {
  meta: {
    sourceFile: string;
    entryCount: number;
    riskCount: number;
    sources: RegulationSource[];
  };
  risks: RegulationRisk[];
  entries: RegulationEntry[];
}

export interface RegulationMatch {
  entry: RegulationEntry;
  score: number;
  matchedRiskIds: string[];
  matchedKeywords: string[];
}

export interface RegulationQuery {
  query?: string;
  riskIds?: string[];
  scenario?: ScenarioType;
  fractures?: Fracture[];
  gasThreshold?: number;
  limit?: number;
}

const KB = rawKB as RegulationKB;
const RISK_MAP = new Map<string, RegulationRisk>(KB.risks.map((r) => [r.id, r]));
const ENTRY_MAP = new Map<string, RegulationEntry>(KB.entries.map((e) => [e.id, e]));

export function getRegulationEntryById(entryId: string): RegulationEntry | undefined {
  return ENTRY_MAP.get(entryId);
}

/** 关键词 → 风险类别编号映射（基于 风险汇总 R01~R36） */
const KEYWORD_TO_RISK_IDS: Array<{ patterns: RegExp; riskIds: string[] }> = [
  { patterns: /瓦斯|ch4|甲烷|超限|积聚|燃爆|爆炸/, riskIds: ['R01', 'R26'] },
  { patterns: /突出|喷出|揭煤|防突/, riskIds: ['R02'] },
  { patterns: /煤尘|粉尘|防尘|尘肺|喷雾/, riskIds: ['R03', 'R21'] },
  { patterns: /自燃|发火|阴燃|自然发火|防灭火|采空区火/, riskIds: ['R04', 'R05', 'R36'] },
  { patterns: /火灾|明火|着火|点火|消防|复燃/, riskIds: ['R05', 'R36'] },
  { patterns: /co|一氧化碳|硫化氢|h2s|二氧化硫|有害气体|中毒/, riskIds: ['R06'] },
  { patterns: /o2|氧气|缺氧|窒息|二氧化碳|co2/, riskIds: ['R07', 'R06'] },
  { patterns: /突水|涌水|透水|水压|防水|排水|淹井|探放水|老空水|老空/, riskIds: ['R08', 'R09'] },
  { patterns: /溃水|溃砂|溃浆|溃仓|堵仓|跑矿/, riskIds: ['R09'] },
  { patterns: /冒顶|片帮|支护|顶板|空顶|支架|锚杆|锚索|敲帮问顶/, riskIds: ['R10'] },
  { patterns: /应力|地压|岩爆|冲击地压|微震|地震|压力/, riskIds: ['R11', 'R10'] },
  { patterns: /采空区|悬顶|放顶|垮落/, riskIds: ['R12', 'R10'] },
  { patterns: /爆破|炮眼|炸药|拒爆|早爆|雷管/, riskIds: ['R13'] },
  { patterns: /提升|坠罐|跑车|断绳|斜井|吊桶|绞车/, riskIds: ['R14'] },
  { patterns: /运输|车辆|刮板|胶轮车|人行道|躲避硐|碰撞/, riskIds: ['R15'] },
  { patterns: /机械|截割|采煤机|掘进机|断链|卷入|夹挤/, riskIds: ['R16'] },
  { patterns: /触电|漏电|电气|失爆|供电|停电|断电|电缆|变电/, riskIds: ['R17', 'R27'] },
  { patterns: /坠落|高处|保险带|锁口|孔口|坠井/, riskIds: ['R18'] },
  { patterns: /物体打击|落矸|滚落|吊装/, riskIds: ['R19'] },
  { patterns: /高温|温度|热害|地温|散热|降温/, riskIds: ['R22'] },
  { patterns: /撤离|避险|安全出口|逃生|救援|自救器|入井/, riskIds: ['R25'] },
  { patterns: /通风|风流|风速|风门|盲区|盲巷|回风|停风|串联|局部通风机|贯通/, riskIds: ['R26'] },
  { patterns: /监测|监控|定位|通信|mesh|传感器|覆盖|断线|摄像头|摄像仪|视频|监视|画面|离线/, riskIds: ['R28'] },
  { patterns: /隐蔽致灾|地质|断层|陷落柱/, riskIds: ['R29'] },
];

/** 可直接用于原文/字段细粒度匹配的领域词 */
const DOMAIN_TOKENS = [
  '甲烷', '瓦斯', 'CH4', '一氧化碳', 'CO', '二氧化碳', '氧气', '缺氧', '硫化氢',
  '回风巷', '进风巷', '回风隅角', '采空区', '盲巷', '揭煤', '老空区', '掘进工作面', '采煤工作面',
  '通风', '停风', '局部通风机', '风门', '串联通风', '全风压', '风流', '风速', '风筒',
  '支护', '空顶', '冒顶', '片帮', '锚杆', '锚索', '敲帮问顶', '液压支架', '顶板',
  '冲击地压', '岩爆', '微震', '应力', '卸压', '煤柱',
  '探放水', '突水', '涌水', '注浆', '水压', '防水', '排水',
  '自燃', '防灭火', '灭火', '高温', '热害', '火区', '复燃',
  '煤尘', '粉尘', '喷雾', '防尘',
  '爆破', '炸药', '停电', '断电', '闭锁', '撤人', '撤出人员',
  '监控', '监测', '传感器', '通信', '定位', '自救器', '安全出口', '避险',
  '摄像头', '摄像仪', '视频', '视频监视', '异物识别', '画面', '充电硐室',
  '煤仓', '溜煤眼', '斜井', '立井', '刮板输送机', '掘进机', '采煤机',
];

export function getRegulationKBMeta() {
  return KB.meta;
}

export function getRiskCategoryById(riskId: string): RegulationRisk | undefined {
  return RISK_MAP.get(riskId);
}

/** 从用户自然语言查询中推断关联的风险类别编号 */
export function inferRiskIdsFromText(text: string): string[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const ids = new Set<string>();
  for (const rule of KEYWORD_TO_RISK_IDS) {
    if (rule.patterns.test(lower)) {
      for (const id of rule.riskIds) ids.add(id);
    }
  }
  return Array.from(ids);
}

/** 从实时传感器读数中推断当前场景触发的风险类别编号 */
export function inferRiskIdsFromFractures(fractures: Fracture[], gasThreshold = 1.5): string[] {
  if (fractures.length === 0) return [];
  const ids = new Set<string>();
  for (const f of fractures) {
    const s = f.sensorReading;
    if (s.ch4_pct >= gasThreshold || s.ch4_pct >= 1.0) {
      ids.add('R01');
      ids.add('R26');
    }
    if (s.co_ppm >= 24) {
      ids.add('R06');
      ids.add('R04');
    }
    if (s.temperature_c > 38) {
      ids.add('R22');
      ids.add('R04');
    }
    if (s.water_pressure_mpa > 3) {
      ids.add('R08');
    }
    if (s.stress_mpa > 8 || s.microseismic_count > 10) {
      ids.add('R11');
      ids.add('R10');
    }
    if (f.connectivity <= 1) {
      ids.add('R26');
      ids.add('R28');
    }
  }
  return Array.from(ids);
}

function extractQueryTokens(query: string): string[] {
  if (!query) return [];
  const lower = query.toLowerCase();
  const tokens = new Set<string>();
  for (const tok of DOMAIN_TOKENS) {
    if (lower.includes(tok.toLowerCase())) tokens.add(tok);
  }
  // 常见缩写展开
  if (lower.includes('ch4')) tokens.add('甲烷');
  if (/\bco\b|一氧化碳/i.test(query)) tokens.add('一氧化碳');
  if (lower.includes('o2')) tokens.add('氧气');
  if (lower.includes('co2')) tokens.add('二氧化碳');
  if (lower.includes('mesh')) tokens.add('通信');
  if (lower.includes('盲区')) tokens.add('通风');
  if (lower.includes('岩爆')) tokens.add('冲击地压');
  if (lower.includes('温度') || lower.includes('高温')) tokens.add('高温');
  if (lower.includes('摄像头') || lower.includes('监控画面') || lower.includes('视频监控')) {
    tokens.add('摄像仪');
    tokens.add('视频');
    tokens.add('视频监视');
  }
  return Array.from(tokens);
}

/**
 * 核心检索函数：综合风险编号、领域关键词、矿井类型和法规权威度排序
 */
export function retrieveRegulationMeasures(params: RegulationQuery): RegulationMatch[] {
  const {
    query = '',
    riskIds = [],
    scenario = 'coal',
    fractures = [],
    gasThreshold = 1.5,
    limit = 4,
  } = params;

  const explicitRiskIds = new Set(riskIds.map((r) => r.trim().toUpperCase()).filter(Boolean));
  const textRiskIds = inferRiskIdsFromText(query);
  const sensorRiskIds = explicitRiskIds.size === 0 && textRiskIds.length === 0
    ? inferRiskIdsFromFractures(fractures, gasThreshold)
    : [];

  const targetRiskIds = new Set<string>([...explicitRiskIds, ...textRiskIds, ...sensorRiskIds]);
  const tokens = extractQueryTokens(query);

  // 如果没有任何线索（无关键词、无风险编号、无异常读数），默认返回煤矿核心通风/瓦斯/监测条目
  if (targetRiskIds.size === 0 && tokens.length === 0) {
    targetRiskIds.add('R01');
    targetRiskIds.add('R26');
    targetRiskIds.add('R28');
  }

  const matches: RegulationMatch[] = [];

  for (const entry of KB.entries) {
    let score = 0;
    const matchedRiskIds: string[] = [];
    const matchedKeywords: string[] = [];

    // 1. 风险类别匹配
    for (const rid of entry.riskIds) {
      if (explicitRiskIds.has(rid)) {
        score += 18;
        matchedRiskIds.push(rid);
      } else if (targetRiskIds.has(rid)) {
        score += 12;
        matchedRiskIds.push(rid);
      }
    }

    // 2. 关键词匹配（标题/点位/活动字段权重高于长文本摘录）
    const metaText = `${entry.system} ${entry.area} ${entry.location} ${entry.activity} ${entry.hazard} ${entry.violation}`.toLowerCase();
    const excerptLower = entry.excerpt.toLowerCase();
    for (const tok of tokens) {
      const tokLower = tok.toLowerCase();
      if (metaText.includes(tokLower)) {
        score += 8;
        matchedKeywords.push(tok);
      } else if (excerptLower.includes(tokLower)) {
        score += 3;
        matchedKeywords.push(tok);
      }
    }

    if (score === 0) continue;

    // 3. 矿井类型匹配（当前系统为煤矿场景，优先命中煤矿条例）
    if (scenario === 'coal') {
      if (entry.mineType.includes('煤')) {
        score += 10;
      } else {
        score -= 12;
      }
    }

    // 4. 来源权威度微调：优先《煤矿安全规程（2025年版）》S01，其次治理重点 S04
    if (entry.sourceId === 'S01') score += 4;
    else if (entry.sourceId === 'S04') score += 2;

    // 5. 视频/摄像仪专项加权：确保问及摄像头/视频监视时置顶第五百四十八条与第五百二十五条
    const wantsVideo = /摄像头|摄像仪|视频|监视|画面/.test(query);
    if (wantsVideo && /摄像|视频/.test(`${entry.area} ${entry.location} ${entry.activity} ${entry.violation} ${entry.excerpt}`)) {
      score += 14;
    }

    if (score > 0) {
      matches.push({ entry, score, matchedRiskIds, matchedKeywords });
    }
  }

  matches.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));

  // 去重同一条法规（避免同一 evidenceId 重复出现）
  const deduped: RegulationMatch[] = [];
  const seenEvidence = new Set<string>();
  for (const m of matches) {
    const key = m.entry.evidenceId || m.entry.id;
    if (seenEvidence.has(key)) continue;
    seenEvidence.add(key);
    deduped.push(m);
    if (deduped.length >= limit) break;
  }
  return deduped;
}

/** 格式化单条条例引用 */
export function formatRegulationCitation(entry: RegulationEntry): string {
  const pagePart = entry.page && !entry.page.includes('不编造') ? `PDF第${entry.page}页` : '见条目定位';
  return `${entry.sourceName} ${entry.article}（${pagePart} | ${entry.id}/${entry.evidenceId}）`;
}

/** 生成用于展示给用户的简洁 Markdown 针对性措施区块（Mock & 降级共用） */
export function formatMeasuresMarkdown(matches: RegulationMatch[], heading = '针对性处置措施'): string {
  if (matches.length === 0) return '';

  const blocks = matches.map((m, idx) => {
    const e = m.entry;
    const riskLabels = e.riskIds
      .map((id) => RISK_MAP.get(id)?.name ?? id)
      .slice(0, 2)
      .join('、');

    // 跳过“必须遵守下列规定:”这类空标题引导句，直接提取可执行条款
    const actionable = e.measurePoints.filter(
      (pt) => !/(必须遵守下列规定|应当遵守下列规定|应当符合下列要求|必须符合下列)[：:。.\s]*$/.test(pt.trim())
    );
    const chosen = (actionable.length > 0 ? actionable[0] : (e.measurePoints[0] ?? e.excerpt))
      .replace(/^[（(]?[一二三四五六七八九十]+[）)]?/, '')
      .trim();
    const actionLine = truncateText(chosen, 140);
    const violationPart = e.violation ? `\n  - **禁止红线**：${truncateText(e.violation, 72)}` : '';

    return `${idx + 1}. **${e.area} · ${e.activity}**（${riskLabels || '综合安全'}）\n  - **处置要求**：${actionLine}${violationPart}`;
  });

  return `\n\n### ${heading}\n\n${blocks.join('\n\n')}`;
}

/** 生成回传给大模型的结构化 tool result（供第二轮 LLM 总结使用，不直接暴露给用户） */
export function formatMeasuresForToolResult(matches: RegulationMatch[]): string {
  const payload = matches.map((m) => ({
    id: m.entry.id,
    evidenceId: m.entry.evidenceId,
    area: m.entry.area,
    activity: m.entry.activity,
    riskIds: m.entry.riskIds,
    hazard: m.entry.hazard,
    prohibition: m.entry.violation,
    keyMeasures: m.entry.measurePoints.slice(0, 3).map((p) => truncateText(p, 180)),
    citation: formatRegulationCitation(m.entry),
  }));
  return JSON.stringify({ count: payload.length, measures: payload });
}

/** 生成注入 Live LLM System Prompt 的紧凑 RAG 上下文 */
export function formatMeasuresForPrompt(matches: RegulationMatch[]): string {
  if (matches.length === 0) return '';

  const items = matches.map((m, idx) => {
    const e = m.entry;
    const citation = formatRegulationCitation(e);
    const body = truncateText(e.excerpt, 320);
    return `[措施${idx + 1}] ${e.system} > ${e.area} > ${e.activity} | 风险:${e.riskIds.join(',')} | 禁止事项:${e.violation || '详见原文'}\n  条例原文: ${body}\n  引用: ${citation}`;
  });

  return `## 私有官方条例措施库检索结果（引用处置措施时必须优先依据下列条目，并保留条款编号与PDF页码）\n${items.join('\n\n')}`;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trim()}…`;
}
