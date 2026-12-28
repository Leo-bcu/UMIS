import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatMeasuresForPrompt,
  formatMeasuresForToolResult,
  formatMeasuresMarkdown,
  getRegulationEntryById,
  getRegulationKBMeta,
  inferRiskIdsFromText,
  retrieveRegulationMeasures,
} from './regulationRetriever';
import {
  CAMERA_VISUAL_RISK_RULES,
  buildCameraVisualRiskReport,
  formatCameraVisualPromptContext,
} from './cameraVisualRisks';
import { generateMockAIResponse, getQuickCommands } from '../lib/mockAI';
import type { Monitor } from '../types';

describe('regulationRetriever', () => {
  it('loads the extracted official regulation knowledge base', () => {
    const meta = getRegulationKBMeta();
    assert.equal(meta.riskCount, 36);
    assert.ok(meta.entryCount >= 390);
    assert.match(meta.sourceFile, /地下矿井点位_生产活动_危害与风险_中国\.xlsx/);
  });

  it('infers risk categories from Chinese and English mining terms', () => {
    assert.ok(inferRiskIdsFromText('回风巷瓦斯超限').includes('R01'));
    assert.ok(inferRiskIdsFromText('分析当前CO浓度').includes('R06'));
    assert.ok(inferRiskIdsFromText('突水风险预警').includes('R08'));
    assert.ok(inferRiskIdsFromText('冲击地压与冒顶').includes('R11'));
    assert.ok(inferRiskIdsFromText('通风盲区和Mesh覆盖').includes('R26'));
  });

  it('retrieves coal-mine gas exceedance measures with traceable citations', () => {
    const matches = retrieveRegulationMeasures({
      query: '回风巷瓦斯超限怎么办',
      scenario: 'coal',
      limit: 3,
    });
    assert.ok(matches.length > 0);
    assert.ok(matches.some((m) => m.entry.sourceId === 'S01' && m.entry.riskIds.includes('R01')));

    const md = formatMeasuresMarkdown(matches);
    assert.match(md, /针对性处置措施/);
    assert.match(md, /处置要求/);
    assert.doesNotMatch(md, /PDF第\d+页\s*\|\s*A\d{4}\/E\d{4}/);
  });

  it('formats compact RAG context for LLM system prompt injection', () => {
    const matches = retrieveRegulationMeasures({
      query: '探放水 老空水 涌水',
      scenario: 'coal',
      limit: 2,
    });
    const promptBlock = formatMeasuresForPrompt(matches);
    assert.match(promptBlock, /私有官方条例措施库检索结果/);
    assert.match(promptBlock, /\[措施1\]/);
    assert.match(promptBlock, /引用:/);
  });

  it('ranks camera/video surveillance regulations (A0200, A0193) at the top', () => {
    assert.ok(inferRiskIdsFromText('分析摄像头与视频监视风险').includes('R28'));
    const matches = retrieveRegulationMeasures({
      query: '摄像头 摄像仪 视频监视 监控画面',
      riskIds: ['R28'],
      scenario: 'coal',
      limit: 4,
    });
    const ids = matches.map((m) => m.entry.id);
    assert.ok(ids.includes('A0200'), `expected A0200 in ${ids.join(',')}`);
    assert.ok(ids.includes('A0193'), `expected A0193 in ${ids.join(',')}`);
  });

  it('maps all 11 camera detection classes to valid official regulation entries', () => {
    assert.equal(CAMERA_VISUAL_RISK_RULES.length, 11);
    for (const rule of CAMERA_VISUAL_RISK_RULES) {
      assert.ok(rule.entryIds.length > 0, `missing entryIds for ${rule.classKey}`);
      for (const eid of rule.entryIds) {
        assert.ok(getRegulationEntryById(eid), `entry ${eid} not found for ${rule.classKey}`);
      }
    }
  });

  it('detects compound visual risks for a selected monitor in mockAI', () => {
    const monitor: Monitor = {
      id: 'M-001',
      status: 'warning',
      position: [10, -20, 5],
      battery: 88,
      signalStrength: -62,
      coverageRadius: 15,
      task: '巷道巡视',
      lastUpdate: Date.now(),
      detectionSummary: [
        { labelEn: 'person', labelZh: '人员', count: 2 },
        { labelEn: 'mining_machine', labelZh: '采掘机械', count: 1 },
        { labelEn: 'cable', labelZh: '电缆', count: 2 },
        { labelEn: 'tube', labelZh: '管道', count: 1 },
      ],
    };

    const report = buildCameraVisualRiskReport(monitor);
    assert.ok(report.compoundRisks.some((r) => r.title.includes('人机交叉')));
    assert.ok(report.compoundRisks.some((r) => r.title.includes('电缆与管路违规混挂')));

    const resp = generateMockAIResponse('分析摄像头能识别到的风险', {
      fractures: [],
      scenario: 'coal',
      gasThreshold: 1.5,
      selectedMonitor: monitor,
    });
    assert.match(resp.message, /摄像头视觉识别风险分析/);
    assert.match(resp.message, /M-001/);
    assert.match(resp.message, /人机交叉作业风险/);
    assert.match(resp.message, /针对性处置措施/);
    assert.doesNotMatch(resp.message, /PDF第\d+页\s*\|\s*A\d{4}\/E\d{4}/);
    assert.ok(resp.actions?.some((a) => a.type === 'flyTo'));
    assert.ok(resp.actions?.some((a) => a.type === 'markPoints'));
  });

  it('returns the full visual risk matrix when no monitor is selected', () => {
    const resp = generateMockAIResponse('摄像头能识别到哪些风险', {
      fractures: [],
      scenario: 'coal',
      gasThreshold: 1.5,
    });
    assert.match(resp.message, /摄像头视觉识别风险分析/);
    assert.match(resp.message, /支护结构/);
    assert.match(resp.message, /采掘机械/);
    assert.match(resp.message, /轨道/);
    assert.match(resp.message, /入井检查与个体防护/);
  });

  it('formats camera visual risk context for Live LLM prompt injection', () => {
    const monitor: Monitor = {
      id: 'J-002',
      status: 'warning',
      position: [4, -22, 8],
      battery: 90,
      signalStrength: -55,
      coverageRadius: 12,
      task: '采掘面监视',
      lastUpdate: Date.now(),
      detectionSummary: [
        { labelEn: 'person', labelZh: '人员', count: 1 },
        { labelEn: 'rail_track', labelZh: '轨道', count: 1 },
      ],
    };
    const promptCtx = formatCameraVisualPromptContext(monitor);
    assert.match(promptCtx, /摄像头视觉风险识别上下文/);
    assert.match(promptCtx, /J-002/);
    assert.match(promptCtx, /人车混行/);
    assert.match(promptCtx, /A0031\/E0031/);
  });

  it('summarizes actual fleet monitors when checking camera risks without a selected camera', () => {
    const monitors: Monitor[] = [
      {
        id: 'J-002',
        status: 'warning',
        position: [2, -20, 4],
        battery: 80,
        signalStrength: -50,
        coverageRadius: 12,
        task: '采掘面监视',
        lastUpdate: Date.now(),
        detectionSummary: [
          { labelEn: 'person', labelZh: '人员', count: 1 },
          { labelEn: 'mining_machine', labelZh: '采掘机械', count: 1 },
        ],
      },
      {
        id: 'J-004',
        status: 'online',
        position: [6, -24, 10],
        battery: 92,
        signalStrength: -48,
        coverageRadius: 12,
        task: '运输巷监视',
        lastUpdate: Date.now(),
        detectionSummary: [
          { labelEn: 'person', labelZh: '人员', count: 2 },
          { labelEn: 'rail_track', labelZh: '轨道', count: 1 },
        ],
      },
    ];

    const resp = generateMockAIResponse('检查摄像头检查到的风险', {
      fractures: [],
      scenario: 'coal',
      gasThreshold: 1.5,
      monitors,
    });
    assert.match(resp.message, /摄像头视觉识别风险分析/);
    assert.match(resp.message, /J-002/);
    assert.match(resp.message, /J-004/);
    assert.match(resp.message, /人机交叉/);
    assert.match(resp.message, /人车混行/);
    assert.ok(resp.actions?.some((a) => a.type === 'flyTo'));
    assert.ok(resp.actions?.some((a) => a.type === 'markPoints'));

    const promptCtx = formatCameraVisualPromptContext(null, monitors);
    assert.match(promptCtx, /J-002/);
    assert.match(promptCtx, /J-004/);
    assert.match(promptCtx, /坐标=\[2\.0, -20\.0, 4\.0\]/);

    const toolJson = formatMeasuresForToolResult(retrieveRegulationMeasures({ query: '人机交叉', limit: 2 }));
    const parsed = JSON.parse(toolJson) as { count: number; measures: Array<{ id: string; citation: string }> };
    assert.ok(parsed.count > 0);
    assert.ok(parsed.measures[0].id);
    assert.ok(parsed.measures[0].citation);
  });

  it('provides 综合巡检 and 监控风险 quick commands and executes combined patrol', () => {
    const cmds = getQuickCommands('coal', 'zh-CN');
    const labels = cmds.map((c) => c.label);
    assert.ok(labels.includes('综合巡检'));
    assert.ok(labels.includes('监控风险'));
    assert.ok(!labels.includes('摄像头风险'));

    const monitors: Monitor[] = [
      {
        id: 'J-003',
        status: 'warning',
        position: [1, -20, 3],
        battery: 85,
        signalStrength: -52,
        coverageRadius: 12,
        task: '采掘面监视',
        lastUpdate: Date.now(),
        detectionSummary: [
          { labelEn: 'person', labelZh: '人员', count: 1 },
          { labelEn: 'mining_machine', labelZh: '采掘机械', count: 1 },
        ],
      },
    ];

    const resp = generateMockAIResponse('执行矿井综合安全巡检', {
      fractures: [],
      scenario: 'coal',
      gasThreshold: 1.5,
      monitors,
    });
    assert.match(resp.message, /矿井综合安全巡检报告/);
    assert.match(resp.message, /J-003/);
    assert.match(resp.message, /针对性处置措施/);
    assert.ok(resp.actions?.some((a) => a.type === 'markPoints'));
    assert.ok(resp.actions?.some((a) => a.type === 'flyTo'));
  });
});
