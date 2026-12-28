/**
 * 摄像头视觉可识别风险映射规则
 *
 * 将监控识别模型（MONITOR_CLASS_MAP）可检测的 11 类视觉目标，
 * 映射到私有官方条例库（src/data/mineRegulationKB.json）中可通过画面/视频识别的
 * 风险场景、不规范行为与针对性处置措施。
 */

import type { Monitor } from '../types';
import {
  formatRegulationCitation,
  getRegulationEntryById,
  type RegulationEntry,
} from './regulationRetriever';

export interface CameraVisualRiskRule {
  classKey: string;
  labelZh: string;
  riskTitle: string;
  observableSignals: string;
  severity: 'danger' | 'warning' | 'info';
  riskIds: string[];
  entryIds: string[];
}

export const CAMERA_VISUAL_RISK_RULES: CameraVisualRiskRule[] = [
  {
    classKey: 'person',
    labelZh: '人员',
    riskTitle: '个体防护缺失与违规闯入',
    observableSignals: '未佩戴安全帽/反光服、携带烟草点火物、未携自救器/矿灯，或擅自进入停风/密闭/禁入区域',
    severity: 'danger',
    riskIds: ['R05', 'R25'],
    entryIds: ['A0001', 'A0068', 'A0103'],
  },
  {
    classKey: 'support_structure',
    labelZh: '支护结构',
    riskTitle: '空顶作业与支护失稳',
    observableSignals: '工作面空顶、支架歪倒或折损、失效单体支柱未更换、浮煤浮矸上架设支架、片帮冒顶预兆',
    severity: 'danger',
    riskIds: ['R10'],
    entryIds: ['A0037', 'A0018', 'A0038'],
  },
  {
    classKey: 'mining_machine',
    labelZh: '采掘机械',
    riskTitle: '人机交叉与机械卷入夹挤',
    observableSignals: '人员在截割臂下停留/穿越、站在机身与煤岩壁之间、进入耙斗运行区、违规乘坐刮板输送机',
    severity: 'danger',
    riskIds: ['R16', 'R10'],
    entryIds: ['A0051', 'A0050', 'A0023'],
  },
  {
    classKey: 'cable',
    labelZh: '电缆',
    riskTitle: '电缆违规敷设与带电风险',
    observableSignals: '电缆挂在管道上、受淋水浸泡、盘圈带电、被人员踩踏或骑跨、违规带电搬迁',
    severity: 'warning',
    riskIds: ['R17', 'R01'],
    entryIds: ['A0185', 'A0178'],
  },
  {
    classKey: 'electrical_device',
    labelZh: '电气设备',
    riskTitle: '带电检修与电气失爆',
    observableSignals: '人员打开防爆外壳带电检修、设备失爆或防护缺失、非本安设备在停风/超限区继续带电',
    severity: 'danger',
    riskIds: ['R17', 'R01'],
    entryIds: ['A0178', 'A0255', 'A0068'],
  },
  {
    classKey: 'tube',
    labelZh: '管道',
    riskTitle: '管路与电缆混挂及泄漏异常',
    observableSignals: '电缆与抽采管路违规同侧/接触带电体、风筒破损脱节、灌浆/注浆管路异常',
    severity: 'warning',
    riskIds: ['R01', 'R17', 'R09'],
    entryIds: ['A0185', 'A0080'],
  },
  {
    classKey: 'rail_track',
    labelZh: '轨道',
    riskTitle: '人车混行与跑车隐患',
    observableSignals: '主要绞车道兼作人行道、人员违规跨越轨道、缺少防跑车/挡车栏、躲避硐内堆积物料',
    severity: 'danger',
    riskIds: ['R14', 'R15'],
    entryIds: ['A0031', 'A0028', 'A0032'],
  },
  {
    classKey: 'door',
    labelZh: '门',
    riskTitle: '风门联锁失效与密闭敞开',
    observableSignals: '联锁风门未关闭/同时敞开导致风流短路、密闭墙前缺少栅栏警标、防火门或防坠设施缺失',
    severity: 'warning',
    riskIds: ['R26', 'R25'],
    entryIds: ['A0061', 'A0103'],
  },
  {
    classKey: 'indicator',
    labelZh: '指示器',
    riskTitle: '警示标志与避灾导向缺失',
    observableSignals: '井巷交岔点缺少路标、停风区/密闭区缺少警示牌、斜巷缺少红灯或语音提示',
    severity: 'warning',
    riskIds: ['R18', 'R25'],
    entryIds: ['A0030', 'A0068'],
  },
  {
    classKey: 'rescue_equipment',
    labelZh: '救援装备',
    riskTitle: '应急避险与灭火装备不足/被遮挡',
    observableSignals: '自救器未随身携带、压风自救装置缺失或被堆物遮挡、灭火/避难设施不可用',
    severity: 'warning',
    riskIds: ['R25', 'R05'],
    entryIds: ['A0001', 'A0213'],
  },
  {
    classKey: 'container',
    labelZh: '容器',
    riskTitle: '煤仓堵溃与杂物混入',
    observableSignals: '煤仓/溜煤眼堵塞或大块杂物进入、人员从下方进入清堵、孔口未设防坠栅栏',
    severity: 'danger',
    riskIds: ['R09', 'R18'],
    entryIds: ['A0057', 'A0017'],
  },
];

export interface CompoundVisualRisk {
  title: string;
  level: 'danger' | 'warning';
  reason: string;
  entryId: string;
}

/** 组合目标检测触发的更高优先级风险（例如：同时检测到 人员 + 采掘机械） */
export function detectCompoundVisualRisks(counts: Record<string, number>): CompoundVisualRisk[] {
  const results: CompoundVisualRisk[] = [];
  const has = (k: string) => (counts[k] ?? 0) > 0;

  if (has('person') && has('mining_machine')) {
    results.push({
      title: '人机交叉作业风险（人员 + 采掘机械同框）',
      level: 'danger',
      reason: '画面同时检测到人员与采掘机械，需重点核查截割臂下停留/穿越、机身与煤岩壁之间站人或未停电闭锁。',
      entryId: 'A0051',
    });
  }
  if (has('person') && has('rail_track')) {
    results.push({
      title: '人车混行/轨道侵入风险（人员 + 轨道同框）',
      level: 'danger',
      reason: '画面同时检测到人员与轨道，需核查是否执行“行车不行人”及躲避硐是否畅通。',
      entryId: 'A0031',
    });
  }
  if (has('cable') && has('tube')) {
    results.push({
      title: '电缆与管路违规混挂风险（电缆 + 管道同框）',
      level: 'warning',
      reason: '画面同时检测到电缆与管道，需核查是否存在电缆挂管道、受淋水或与抽采管路接触带电体。',
      entryId: 'A0185',
    });
  }
  if (has('person') && has('electrical_device')) {
    results.push({
      title: '带电作业/触电风险（人员 + 电气设备同框）',
      level: 'danger',
      reason: '画面同时检测到人员与电气设备，需核查是否执行停电闭锁、严禁带电检修搬迁。',
      entryId: 'A0178',
    });
  }
  return results;
}

export function getMonitorDetectionCounts(monitor?: Monitor | null): Record<string, number> {
  if (!monitor) return {};
  const counts: Record<string, number> = {};
  if (monitor.detectionSummary?.length) {
    for (const item of monitor.detectionSummary) {
      counts[item.labelEn] = (counts[item.labelEn] ?? 0) + item.count;
    }
    return counts;
  }
  const latest = monitor.frameHistory?.[0];
  if (latest?.detectionCounts) {
    return { ...latest.detectionCounts };
  }
  return counts;
}

function getEntryMeasureSummary(entry: RegulationEntry): string {
  const candidates = entry.measurePoints.filter(
    (pt) => !/(必须遵守下列规定|应当遵守下列规定|应当符合下列要求|必须符合下列)[：:。.\s]*$/.test(pt.trim())
  );
  const picked = candidates.length > 0 ? candidates.slice(0, 2).join(' ') : (entry.measurePoints[0] ?? entry.excerpt);
  const clean = picked.replace(/\s+/g, ' ').trim();
  return clean.length > 160 ? `${clean.slice(0, 160).trim()}…` : clean;
}

export interface CameraVisualFindingItem {
  monitor: Monitor;
  label: string;
  level: 'danger' | 'warning';
  summary: string;
  detail: string;
  score: number;
}

export interface CameraVisualRiskReport {
  markdown: string;
  matchedEntryIds: string[];
  compoundRisks: CompoundVisualRisk[];
  activeRules: CameraVisualRiskRule[];
  topFindings: CameraVisualFindingItem[];
}

/**
 * 构建“摄像头能识别到的风险”报告：
 * - 若传入 selectedMonitor 且有检测结果，优先针对当前画面识别到的目标及组合风险给出处置建议；
 * - 若未选中单个摄像头但传入 monitors 列表，汇总所有摄像头实际识别到的高危/组合风险点位（如 J-002）；
 * - 否则输出完整的 11 类视觉目标可识别风险对照表与核心处置措施。
 */
export function buildCameraVisualRiskReport(
  selectedMonitor?: Monitor | null,
  monitors: Monitor[] = [],
): CameraVisualRiskReport {
  const counts = getMonitorDetectionCounts(selectedMonitor);
  const detectedKeys = Object.keys(counts).filter((k) => counts[k] > 0);
  const compoundRisks = detectCompoundVisualRisks(counts);

  // 未选中单个摄像头时，优先汇总真实 monitors 画面中检测到的风险
  const fleetFindings = !selectedMonitor && monitors.length > 0
    ? monitors
        .map((m) => {
          const mCounts = getMonitorDetectionCounts(m);
          const mKeys = Object.keys(mCounts).filter((k) => mCounts[k] > 0);
          if (mKeys.length === 0) return null;
          const mCompounds = detectCompoundVisualRisks(mCounts);
          const mRules = CAMERA_VISUAL_RISK_RULES.filter((r) => mKeys.includes(r.classKey));
          const topCompound = mCompounds[0] ?? null;
          const topRule = mRules[0] ?? null;
          return {
            monitor: m,
            counts: mCounts,
            summary: mRules.map((r) => `${r.labelZh}×${mCounts[r.classKey]}`).join('、'),
            topCompound,
            topRule,
            score: (topCompound ? (topCompound.level === 'danger' ? 100 : 70) : 40) + (m.status === 'warning' ? 15 : 0),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => b.score - a.score)
    : [];

  const topFindings: CameraVisualFindingItem[] = fleetFindings.slice(0, 5).map((item) => {
    const riskLabel = item.topCompound
      ? item.topCompound.title.split('（')[0]
      : item.topRule?.riskTitle ?? '视觉异常复核';
    const level: 'danger' | 'warning' =
      item.topCompound?.level === 'danger' || (!item.topCompound && item.topRule?.severity === 'danger')
        ? 'danger'
        : 'warning';
    return {
      monitor: item.monitor,
      label: `${item.monitor.id} ${riskLabel}`,
      level,
      summary: item.summary,
      detail: item.topCompound?.reason ?? item.topRule?.observableSignals ?? '点击查看摄像头画面详情',
      score: item.score,
    };
  });

  const activeRules = detectedKeys.length > 0
    ? CAMERA_VISUAL_RISK_RULES.filter((r) => detectedKeys.includes(r.classKey))
    : CAMERA_VISUAL_RISK_RULES;

  const entryIdSet = new Set<string>();
  if (selectedMonitor && detectedKeys.length > 0) {
    for (const cr of compoundRisks) entryIdSet.add(cr.entryId);
    for (const rule of activeRules) {
      if (rule.entryIds[0]) entryIdSet.add(rule.entryIds[0]);
    }
  } else if (fleetFindings.length > 0) {
    for (const f of fleetFindings.slice(0, 8)) {
      if (f.topCompound) entryIdSet.add(f.topCompound.entryId);
      else if (f.topRule?.entryIds[0]) entryIdSet.add(f.topRule.entryIds[0]);
    }
  } else {
    for (const rule of activeRules) {
      if (rule.entryIds[0]) entryIdSet.add(rule.entryIds[0]);
    }
  }
  const matchedEntryIds = Array.from(entryIdSet).slice(0, 4);

  const lines: string[] = ['## 摄像头视觉识别风险分析', ''];

  if (selectedMonitor && detectedKeys.length > 0) {
    const detectedSummary = activeRules
      .map((r) => `${r.labelZh} ×${counts[r.classKey]}`)
      .join('、');
    lines.push(
      `当前分析摄像头 **${selectedMonitor.id}** 最新画面识别目标：${detectedSummary}。`,
      ''
    );

    if (compoundRisks.length > 0) {
      lines.push('### 组合目标高危预警', '');
      for (const cr of compoundRisks) {
        const icon = cr.level === 'danger' ? '🔴' : '⚠️';
        lines.push(`- ${icon} **${cr.title}**：${cr.reason}`);
      }
      lines.push('');
    }
  } else if (fleetFindings.length > 0) {
    const topTable = fleetFindings.slice(0, 6);
    const compoundCount = fleetFindings.filter((f) => Boolean(f.topCompound)).length;
    lines.push(
      `共扫描 **${monitors.length}** 台井下摄像头画面，其中 **${compoundCount}** 台检测到组合高危同框风险，已为您飞到最高风险摄像头 **${topTable[0].monitor.id}** 并标记异常点位：`,
      '',
      '| 摄像头 | 识别目标 | 主要视觉风险 | 等级 |',
      '|-------|---------|-------------|------|'
    );
    for (const item of topTable) {
      const riskLabel = item.topCompound
        ? item.topCompound.title.split('（')[0]
        : item.topRule?.riskTitle ?? '视觉异常复核';
      const level = item.topCompound?.level === 'danger' || (!item.topCompound && item.topRule?.severity === 'danger')
        ? '🔴 高危'
        : '⚠️ 关注';
      lines.push(`| ${item.monitor.id} | ${item.summary} | ${riskLabel} | ${level} |`);
    }
    lines.push('');
  } else {
    lines.push(
      '以下为井下摄像头视觉识别模型（11 类目标）**可直接识别的典型风险**：',
      ''
    );
  }

  if (fleetFindings.length === 0) {
    lines.push(
      '| 识别目标 | 可识别风险 | 画面典型异常表现 | 等级 |',
      '|---------|-----------|-----------------|------|'
    );

    for (const rule of activeRules) {
      const badge = rule.severity === 'danger' ? '🔴 高风险' : rule.severity === 'warning' ? '⚠️ 关注' : 'ℹ️ 提示';
      lines.push(
        `| ${rule.labelZh} (\`${rule.classKey}\`) | ${rule.riskTitle} | ${rule.observableSignals} | ${badge} |`
      );
    }
    lines.push('');
  }

  lines.push('### 针对性处置措施', '');
  matchedEntryIds.forEach((eid, idx) => {
    const entry = getRegulationEntryById(eid);
    if (!entry) return;
    const summary = getEntryMeasureSummary(entry);
    lines.push(
      `${idx + 1}. **${entry.area} · ${entry.activity}**`,
      `  - **要求**：${summary}`,
      entry.violation ? `  - **禁止红线**：${entry.violation}` : '',
      ''
    );
  });

  return {
    markdown: lines.filter((line, i, arr) => !(line === '' && arr[i - 1] === '')).join('\n').trim(),
    matchedEntryIds,
    compoundRisks,
    activeRules,
    topFindings,
  };
}

/**
 * 为 Live LLM System Prompt 构建紧凑的摄像头视觉风险上下文。
 * 确保真实大模型在分析风险时能直接引用真实摄像头画面识别结果、组合预警及对应官方条例。
 */
export function formatCameraVisualPromptContext(
  selectedMonitor?: Monitor | null,
  monitors: Monitor[] = [],
): string {
  const counts = getMonitorDetectionCounts(selectedMonitor);
  const detectedKeys = Object.keys(counts).filter((k) => counts[k] > 0);
  const compoundRisks = detectCompoundVisualRisks(counts);

  const lines: string[] = ['## 摄像头视觉风险识别上下文（用户询问摄像头/视频/画面风险时必须优先依据此区块）'];

  if (selectedMonitor && detectedKeys.length > 0) {
    const activeRules = CAMERA_VISUAL_RISK_RULES.filter((r) => detectedKeys.includes(r.classKey));
    const summary = activeRules.map((r) => `${r.labelZh}×${counts[r.classKey]}`).join('、');
    lines.push(`当前选中摄像头: ${selectedMonitor.id}（状态: ${selectedMonitor.status}）`);
    lines.push(`最新画面识别目标: ${summary}`);

    if (compoundRisks.length > 0) {
      lines.push('组合高危预警:');
      for (const cr of compoundRisks) {
        const entry = getRegulationEntryById(cr.entryId);
        const cite = entry ? ` [${formatRegulationCitation(entry)}]` : '';
        lines.push(`- ${cr.title}: ${cr.reason}${cite}`);
      }
    }

    lines.push('对应单类视觉风险与依据:');
    for (const rule of activeRules) {
      const entry = getRegulationEntryById(rule.entryIds[0]);
      const cite = entry ? ` | 引用: ${formatRegulationCitation(entry)}` : '';
      lines.push(`- ${rule.labelZh}: ${rule.riskTitle}（${rule.observableSignals}）${cite}`);
    }
  } else if (monitors.length > 0) {
    const items = monitors
      .map((m) => {
        const mCounts = getMonitorDetectionCounts(m);
        const mKeys = Object.keys(mCounts).filter((k) => mCounts[k] > 0);
        if (mKeys.length === 0) return null;
        const mCompounds = detectCompoundVisualRisks(mCounts);
        const mRules = CAMERA_VISUAL_RISK_RULES.filter((r) => mKeys.includes(r.classKey));
        const risk = mCompounds[0]
          ? `${mCompounds[0].title} [${mCompounds[0].entryId}]`
          : mRules[0]
            ? `${mRules[0].riskTitle} [${mRules[0].entryIds[0]}]`
            : '常规画面';
        const score = mCompounds[0] ? (mCompounds[0].level === 'danger' ? 100 : 70) : 40;
        return {
          id: m.id,
          status: m.status,
          pos: `[${m.position.map((v) => v.toFixed(1)).join(', ')}]`,
          targets: mRules.map((r) => `${r.labelZh}×${mCounts[r.classKey]}`).join(','),
          risk,
          score,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    lines.push(`共 ${monitors.length} 台监控摄像头，以下为最优先风险画面（调用 mark_dangerous_points / fly_to_location 时必须使用下列真实坐标）：`);
    for (const it of items) {
      lines.push(`- ${it.id} (${it.status}) 坐标=${it.pos} | 目标: ${it.targets} | 风险: ${it.risk}`);
    }
  } else {
    lines.push('当前未选中单个摄像头；以下为平台摄像头可识别的核心视觉风险与条例映射：');
    for (const rule of CAMERA_VISUAL_RISK_RULES.slice(0, 6)) {
      const entry = getRegulationEntryById(rule.entryIds[0]);
      const cite = entry ? ` [${entry.sourceName} ${entry.article} ${entry.id}/${entry.evidenceId}]` : '';
      lines.push(`- ${rule.labelZh}(${rule.classKey}): ${rule.riskTitle}${cite}`);
    }
  }

  return lines.join('\n');
}
