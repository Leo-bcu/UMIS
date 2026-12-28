import type { SceneAction, Fracture, ScenarioType, Monitor } from '../types';
import type { QuickCommand } from '../types/api';
import type { Locale } from '../domain/i18nCatalog';
import { getMeasureConfig } from './sceneMeasureConfig';
import { getSceneSemantics } from './sceneSemantics';
import {
  formatMeasuresMarkdown,
  retrieveRegulationMeasures,
} from '../domain/regulationRetriever';
import { buildCameraVisualRiskReport } from '../domain/cameraVisualRisks';

interface AIResponse {
  message: string;
  action?: SceneAction;
  actions?: SceneAction[];
}

function appendRegulationMeasures(
  message: string,
  params: {
    query?: string;
    riskIds?: string[];
    scenario?: ScenarioType;
    fractures?: Fracture[];
    gasThreshold?: number;
    limit?: number;
    heading?: string;
  }
): string {
  const matches = retrieveRegulationMeasures({
    query: params.query,
    riskIds: params.riskIds,
    scenario: params.scenario ?? 'coal',
    fractures: params.fractures ?? [],
    gasThreshold: params.gasThreshold ?? 1.5,
    limit: params.limit ?? 3,
  });
  return `${message}${formatMeasuresMarkdown(matches, params.heading)}`;
}

/** 计算裂缝中心点 */
function fractureCenter(f: Fracture): [number, number, number] {
  if (f.path.length === 0) return [0, 0, 0];
  const sum = f.path.reduce(
    (acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]],
    [0, 0, 0]
  );
  const n = f.path.length;
  return [sum[0] / n, sum[1] / n, sum[2] / n];
}

/** 找到 CH4 最高的裂缝 */
function findHighGasFractures(fractures: Fracture[]) {
  return fractures
    .map((f) => ({
      fracture: f,
      ch4: f.sensorReading.ch4_pct,
      temp: f.sensorReading.temperature_c,
      water: f.sensorReading.water_pressure_mpa,
      stress: f.sensorReading.stress_mpa,
      perm: f.sensorReading.permeability_md,
      micro: f.sensorReading.microseismic_count,
    }))
    .filter((x) => x.ch4 > 0)
    .sort((a, b) => b.ch4 - a.ch4);
}

export function generateMockAIResponse(
  input: string,
  sceneContext?: {
    fractures: Fracture[];
    scenario: ScenarioType;
    gasThreshold: number;
    selectedMonitor?: Monitor | null;
    monitors?: Monitor[];
  }
): AIResponse {
  const lowerInput = input.toLowerCase();
  const fractures = sceneContext?.fractures ?? [];
  const scenario = sceneContext?.scenario ?? 'coal';
  const gasThreshold = sceneContext?.gasThreshold ?? 1.5;
  const semantics = getSceneSemantics(scenario);
  const measureConfig = getMeasureConfig(scenario, gasThreshold);
  const isTemperatureRequest = lowerInput.includes('温度') || lowerInput.includes('高温') || lowerInput.includes('温度热力图') || lowerInput.includes('热力图') || lowerInput.includes('temperature');

  // ========== 综合安全巡检（联动监控视觉 + 瓦斯/CO/温度传感器 + 处置措施） ==========
  if (/综合(安全)?巡检|全面巡检|联合巡检/.test(lowerInput)) {
    const monitors = sceneContext?.monitors ?? [];
    const camReport = buildCameraVisualRiskReport(sceneContext?.selectedMonitor ?? null, monitors);
    const highGas = findHighGasFractures(fractures).filter((x) => x.ch4 >= gasThreshold).slice(0, 3);
    const highCo = fractures
      .map((f) => ({ f, co: f.sensorReading.co_ppm }))
      .filter((x) => x.co >= 24)
      .sort((a, b) => b.co - a.co)
      .slice(0, 3);
    const highTemp = fractures
      .map((f) => ({ f, temp: f.sensorReading.temperature_c }))
      .filter((x) => x.temp > 38)
      .sort((a, b) => b.temp - a.temp)
      .slice(0, 2);

    const actions: SceneAction[] = [{ type: 'clearMarkers' }];
    const points: NonNullable<SceneAction['points']> = [];

    for (const item of camReport.topFindings.slice(0, 3)) {
      points.push({
        position: item.monitor.position,
        label: item.label,
        level: item.level,
        detail: item.detail,
        source: '摄像头视觉识别',
      });
    }
    for (const g of highGas.slice(0, 2)) {
      points.push({
        position: fractureCenter(g.fracture),
        label: `${g.fracture.id} CH₄=${g.ch4.toFixed(2)}%`,
        level: g.ch4 >= 1.5 ? 'danger' : 'warning',
        detail: `瓦斯浓度 ${g.ch4.toFixed(2)}%，超过报警阈值 ${gasThreshold.toFixed(1)}%`,
        source: '气体传感器',
      });
    }

    if (points.length > 0) {
      actions.push({ type: 'markPoints', points });
      actions.push({ type: 'flyTo', position: points[0].position, region: `综合巡检重点: ${points[0].label}` });
    } else {
      actions.push({ type: 'fitAll' });
    }

    const camSummaryLines = camReport.topFindings.length > 0
      ? camReport.topFindings.slice(0, 3).map((item) => `- ${item.level === 'danger' ? '🔴' : '⚠️'} **${item.monitor.id}**：${item.label.replace(`${item.monitor.id} `, '')}（${item.summary}）`)
      : ['- 🟢 当前未检测到高危组合画面'];

    const sensorLines: string[] = [];
    if (highGas.length > 0) {
      sensorLines.push(`- 🔴 **瓦斯超限**：${highGas.map((x) => `${x.fracture.id}（${x.ch4.toFixed(2)}%）`).join('、')}`);
    }
    if (highCo.length > 0) {
      sensorLines.push(`- ⚠️ **CO 异常**：${highCo.map((x) => `${x.f.id}（${x.co.toFixed(1)}ppm）`).join('、')}`);
    }
    if (highTemp.length > 0) {
      sensorLines.push(`- ⚠️ **温度偏高**：${highTemp.map((x) => `${x.f.id}（${x.temp.toFixed(1)}°C）`).join('、')}`);
    }
    if (sensorLines.length === 0) {
      sensorLines.push('- 🟢 当前关键气体与温度指标均在安全阈值内');
    }

    const riskIds = new Set<string>(['R26', 'R28']);
    if (highGas.length > 0) riskIds.add('R01');
    if (highCo.length > 0) riskIds.add('R06');
    if (highTemp.length > 0) riskIds.add('R22');

    const body = [
      '## 矿井综合安全巡检报告',
      '',
      `已联合扫描 **${monitors.length}** 台监控摄像头与 **${fractures.length}** 条巷道/裂隙测点${points.length > 0 ? `，并在 3D 场景标记 **${points.length}** 处重点风险点` : ''}。`,
      '',
      '### 1. 监控视觉异常',
      ...camSummaryLines,
      '',
      '### 2. 环境传感器异常',
      ...sensorLines,
    ].join('\n');

    return {
      message: appendRegulationMeasures(body, {
        query: '瓦斯超限 人机交叉 人车混行 一氧化碳 高温 通风',
        riskIds: Array.from(riskIds),
        scenario,
        fractures,
        gasThreshold,
        limit: 3,
      }),
      actions,
    };
  }

  // ========== 摄像头可识别风险分析（基于视觉检测目标 + 官方条例） ==========
  if (
    /摄像头|摄像仪|视频|监视|监控画面|监控识别|视觉|画面风险|camera/i.test(lowerInput) ||
    (lowerInput.includes('监控') && lowerInput.includes('风险'))
  ) {
    const selectedMonitor = sceneContext?.selectedMonitor ?? null;
    const monitors = sceneContext?.monitors ?? [];
    const report = buildCameraVisualRiskReport(selectedMonitor, monitors);
    const wantsInstallRules = /布设|漏装|必设|安装|离线|篡改|屏蔽|盲区/.test(lowerInput);

    let message = report.markdown;
    if (wantsInstallRules) {
      message = appendRegulationMeasures(message, {
        query: '摄像仪 视频监视 系统 数据 过滤 篡改 屏蔽',
        riskIds: ['R28'],
        scenario,
        fractures,
        gasThreshold,
        limit: 2,
        heading: '补充：视频监视系统与必设摄像仪规定',
      });
    }

    const actions: SceneAction[] = [];
    if (selectedMonitor) {
      actions.push({ type: 'clearMarkers' });
      actions.push({
        type: 'markPoints',
        points: [
          {
            position: selectedMonitor.position,
            label: `${selectedMonitor.id} 视觉识别复核`,
            level: report.compoundRisks.some((r) => r.level === 'danger') ? 'danger' : 'warning',
            detail: report.compoundRisks[0]?.reason ?? '点击查看该摄像头画面与识别结果',
            source: '摄像头视觉识别',
          },
        ],
      });
      actions.push({
        type: 'flyTo',
        position: selectedMonitor.position,
        region: `摄像头画面: ${selectedMonitor.id}`,
      });
    } else if (report.topFindings.length > 0) {
      const top = report.topFindings;
      actions.push({ type: 'clearMarkers' });
      actions.push({
        type: 'markPoints',
        points: top.map((item) => ({
          position: item.monitor.position,
          label: item.label,
          level: item.level,
          detail: item.detail,
          source: '摄像头视觉识别',
        })),
      });
      actions.push({
        type: 'flyTo',
        position: top[0].monitor.position,
        region: `摄像头异常: ${top[0].monitor.id}`,
      });
    } else {
      actions.push({ type: 'fitAll' });
      actions.push({ type: 'toggleLayer', layer: 'robots', visible: true });
    }

    return { message, actions };
  }

  // ========== 煤矿通风盲区 / Mesh 覆盖 ==========
  if (lowerInput.includes('通风') || lowerInput.includes('盲区') || lowerInput.includes('mesh') || lowerInput.includes('覆盖')) {
    const candidates = fractures
      .map((f) => ({
        f,
        ch4: f.sensorReading.ch4_pct,
        co: f.sensorReading.co_ppm,
        temp: f.sensorReading.temperature_c,
        conn: f.connectivity,
        score: (f.connectivity <= 1 ? 35 : 0)
          + (f.sensorReading.ch4_pct >= gasThreshold ? 35 : f.sensorReading.ch4_pct * 10)
          + (f.sensorReading.co_ppm >= 24 ? 15 : 0)
          + (f.sensorReading.temperature_c > 38 ? 10 : 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    const blindSpots = candidates.filter((x) => x.conn <= 1 || x.ch4 >= gasThreshold || x.co >= 24 || x.temp > 38);
    const rows = candidates
      .map((x) => `| ${x.f.id} (${x.f.name}) | ${x.conn} | ${x.ch4.toFixed(2)}% | ${x.co.toFixed(1)}ppm | ${x.temp.toFixed(1)}°C | ${x.score >= 45 ? '🔴 盲区复核' : x.score >= 25 ? '⚠️ 关注' : '🟢 正常'} |`)
      .join('\n');
    const actions: SceneAction[] = [
      { type: 'fitAll' },
      { type: 'clearMarkers' },
      { type: 'toggleLayer', layer: 'mesh', visible: true },
      { type: 'toggleLayer', layer: 'robots', visible: true },
      { type: 'toggleLayer', layer: 'pointCloud', visible: true },
    ];
    if (blindSpots.length > 0) {
      actions.push({
        type: 'markPoints',
        points: blindSpots.map((x) => ({
          position: fractureCenter(x.f),
          label: `${x.f.id} 通风/Mesh复核 CH₄=${x.ch4.toFixed(2)}% CO=${x.co.toFixed(0)}ppm`,
          level: x.score >= 45 ? 'danger' as const : 'warning' as const,
        })),
      });
      actions.push({ type: 'flyTo', position: fractureCenter(blindSpots[0].f), region: `通风盲区: ${blindSpots[0].f.id}` });
    }

    return {
      message: appendRegulationMeasures(
        `## 通风盲区与 Mesh 覆盖分析\n\n已展开全景视角，并打开 Mesh、机器人和点云图层。以下结果由当前巷道节点原始读数和连通性计算得出：\n\n| 区域 | 连通性 | CH₄ | CO | 温度 | 状态 |\n|------|-------|-----|----|------|------|\n${rows}\n\n> 判据：连通性≤1、CH₄ 接近/超过阈值、CO≥24ppm、温度>38°C 的区域优先纳入通风复核和 Mesh 补点。${blindSpots.length > 0 ? `\n\n已标记 **${blindSpots.length}** 个疑似通风/Mesh 薄弱点。` : ''}`,
        { query: `${input} 通风 盲区 局部通风机 监控 通信`, riskIds: ['R26', 'R28'], scenario, fractures, gasThreshold }
      ),
      actions,
    };
  }

  // ========== 找出最危险的点 ==========
  if (!isTemperatureRequest && (
    lowerInput.includes('最危险') ||
    lowerInput.includes('危险点') ||
    lowerInput.includes('最危险的地方') ||
    lowerInput.includes('哪里危险') ||
    lowerInput.includes('异常')
  )) {
    return findDangerousPoints(input, sceneContext);
  }

  // ========== 测距/剖面/框选 ==========
  const areaTitle = measureConfig.areaTitle;
  const profileTitle = measureConfig.profileTitle;

  if (lowerInput.includes('测距') || lowerInput.includes('测量距离')) {
    const slopeLabel = measureConfig.slopeAngleLabel;
    return {
      message: `## 已激活测距工具\n\n请在3D场景中点击两个点进行距离测量。\n\n测量结果将包含：\n- 三维直线距离\n- 水平距离\n- 垂直高差（带方向）\n- ${slopeLabel}\n- 方位角（含罗盘方位）`,
      actions: [{ type: 'activateTool', tool: 'distance' }],
    };
  }
  if (lowerInput.includes('剖面') || lowerInput.includes('截面')) {
    const pointLabel = measureConfig.pointLabel;
    return {
      message: `## 已激活剖面线工具\n\n请在3D场景中点击两点绘制剖面线。\n\n将生成专业${profileTitle}，包含：\n- ${pointLabel}投影分布\n- 10段密度热力带\n- 风险分级`,
      actions: [{ type: 'activateTool', tool: 'profile' }],
    };
  }
  if (lowerInput.includes('框选') || lowerInput.includes('区域分析') || lowerInput.includes('体积') || lowerInput.includes('区域地质')) {
    const features = '裂缝密度 & 渗透率\n- RQD 岩质分级\n- 风险等级评估';
    return {
      message: `## 已激活区域框选工具\n\n请在3D场景中拖拽选择一个立方体区域。\n\n将生成完整${areaTitle}报告，包含：\n- ${features}`,
      actions: [{ type: 'activateTool', tool: 'area' }],
    };
  }

  // ========== 全景/重置 ==========
  if (lowerInput.includes('全景') || lowerInput.includes('重置') || lowerInput.includes('全图') || lowerInput.includes('home')) {
    const sceneLabel = '煤矿巷道/裂隙网络';
    return {
      message: `## 已重置到全景视角\n\n当前场景展示全部${sceneLabel}。`,
      actions: [
        { type: 'fitAll' },
        { type: 'clearMarkers' },
      ],
    };
  }

  // ========== 清除标记 ==========
  if (lowerInput.includes('清除标记') || lowerInput.includes('清掉')) {
    return {
      message: `已清除3D场景中所有AI标记。`,
      actions: [{ type: 'clearMarkers' }],
    };
  }

  // ========== 切换场景 ==========
  if (lowerInput.includes('煤矿') || lowerInput.includes('切到煤矿')) {
    return {
      message: `## 已切换到煤矿瓦斯巡测场景\n\n当前监测矿井巷道切片和微型机器人集群，重点关注 CH₄、CO、O₂、温度和通风盲区。`,
      actions: [{ type: 'switchScenario', scenario: 'coal' }],
    };
  }

  // ========== 裂缝分布概览 ==========
  if ((lowerInput.includes('裂缝') || lowerInput.includes('暗流') || lowerInput.includes('通道')) && (lowerInput.includes('分布') || lowerInput.includes('概览') || lowerInput.includes('多少条') || lowerInput.includes('网络'))) {
    if (fractures.length === 0) {
      return {
        message: `当前场景尚未加载${semantics.networkLabel}数据，请稍候。`,
        actions: [{ type: 'fitAll' }],
      };
    }

    const mainFractures = fractures.filter((f) => f.type === 'main');
    const branchFractures = fractures.filter((f) => f.type === 'branch');
    const avgConn = fractures.reduce((s, f) => s + f.connectivity, 0) / fractures.length;
    const avgFractal = fractures.reduce((s, f) => s + f.fractal_dim, 0) / fractures.length;

    return {
      message: `## 裂缝网络分布概览\n\n当前探测区域共识别 **${fractures.length} 条裂缝**：\n\n| 类型 | 数量 | 平均长度 | 平均开度 |\n|------|------|---------|--------|\n| 主裂缝 | ${mainFractures.length} 条 | ${Math.round(mainFractures.reduce((s, f) => s + f.length, 0) / Math.max(mainFractures.length, 1))}m | ${Math.round(mainFractures.reduce((s, f) => s + f.aperture_um, 0) / Math.max(mainFractures.length, 1))}µm |\n| 分支裂缝 | ${branchFractures.length} 条 | ${Math.round(branchFractures.reduce((s, f) => s + f.length, 0) / Math.max(branchFractures.length, 1))}m | ${Math.round(branchFractures.reduce((s, f) => s + f.aperture_um, 0) / Math.max(branchFractures.length, 1))}µm |\n\n裂缝网络分形维数 **${avgFractal.toFixed(2)}**，平均连通性 **${avgConn.toFixed(2)}**。\n\n已展开全景视角，所有裂缝网络已高亮。`,
      actions: [
        { type: 'fitAll' },
        { type: 'clearMarkers' },
      ],
    };
  }

  // ========== CO 浓度分析（煤矿专用，必须先于"浓度/气体"泛化分支） ==========
  if (lowerInput.includes('co') || lowerInput.includes('一氧化碳') || lowerInput.includes('阴燃')) {
    const sorted = fractures
      .map((f) => ({ fracture: f, co: f.sensorReading.co_ppm, ch4: f.sensorReading.ch4_pct, temp: f.sensorReading.temperature_c }))
      .sort((a, b) => b.co - a.co);
    const top = sorted.slice(0, 6);
    const warning = top.filter((x) => x.co >= 24);
    const danger = top.filter((x) => x.co >= 50);

    const rows = top
      .map((x) => {
        const status = x.co >= 50 ? '🔴 高风险' : x.co >= 24 ? '⚠️ 关注' : '🟢 正常';
        return `| ${x.fracture.id} (${x.fracture.name}) | ${x.co.toFixed(1)}ppm | ${x.ch4.toFixed(2)}% | ${x.temp.toFixed(1)}°C | ${status} |`;
      })
      .join('\n');

    const actions: SceneAction[] = [
      { type: 'fitAll' },
      { type: 'clearMarkers' },
    ];
    if (warning.length > 0) {
      actions.push({
        type: 'markPoints',
        points: warning.map((x) => ({
          position: fractureCenter(x.fracture),
          label: `${x.fracture.id} CO=${x.co.toFixed(1)}ppm`,
          level: x.co >= 50 ? 'danger' : 'warning',
        })),
      });
      actions.push({
        type: 'flyTo',
        position: fractureCenter(warning[0].fracture),
        region: `CO最高: ${warning[0].fracture.id}`,
      });
    }

    return {
      message: appendRegulationMeasures(
        `## CO 浓度分析\n\n已展开全景视角，并标记 CO 高值测点。当前版本尚未接入独立 CO 连续热力图层，因此不使用 CH₄ 热力图冒充 CO；以下分布来自巷道节点 CO 原始读数聚合。\n\n| 巷道/测点 | CO | CH₄ | 温度 | 状态 |\n|------|----|-----|------|------|\n${rows}\n\n**判据**：CO 24-50ppm 需关注，>50ppm 需复核通风、阴燃和人员进入边界。\n\n${danger.length > 0 ? `🔴 共 **${danger.length}** 处 CO 高风险点，已标记并聚焦最高值区域。` : warning.length > 0 ? `⚠️ 共 **${warning.length}** 处 CO 关注点，已标记供复核。` : '当前 CO 浓度未超过关注阈值。'}`,
        { query: `${input} 一氧化碳 有害气体 缺氧 自燃`, riskIds: ['R06', 'R04'], scenario, fractures, gasThreshold }
      ),
      actions,
    };
  }

  // ========== 瓦斯浓度分析 ==========
  if (lowerInput.includes('瓦斯') || lowerInput.includes('ch4') || lowerInput.includes('气体') || lowerInput.includes('甲烷') || lowerInput.includes('浓度')) {
    const sorted = findHighGasFractures(fractures);
    const dangerous = sorted.filter((x) => x.ch4 >= gasThreshold).slice(0, 5);
    const allAbove = sorted.filter((x) => x.ch4 >= gasThreshold);

    const tableRows = sorted.slice(0, 6)
      .map((x) => {
        const status = x.ch4 >= 1.5 ? '🔴 危险' : x.ch4 >= gasThreshold ? '⚠️ 超标' : '🟢 正常';
        return `| ${x.fracture.id} (${x.fracture.name}) | ${x.ch4.toFixed(2)}% | ${status} |`;
      })
      .join('\n');

    const actions: SceneAction[] = [
      { type: 'clearMarkers' },
      { type: 'toggleLayer', layer: 'gasHeatmap', visible: true },
    ];

    // 标记危险裂缝
    if (dangerous.length > 0) {
      actions.push({
        type: 'markPoints',
        points: dangerous.map((x) => ({
          position: fractureCenter(x.fracture),
          label: `${x.fracture.id} CH4=${x.ch4.toFixed(2)}% ${x.ch4 >= 1.5 ? '🔴' : '⚠️'}`,
          level: (x.ch4 >= 1.5 ? 'danger' : 'warning') as 'danger' | 'warning',
        })),
      });
      // 飞到最危险的
      actions.push({
        type: 'flyTo',
        position: fractureCenter(dangerous[0].fracture),
        region: `最高瓦斯: ${dangerous[0].fracture.id}`,
      });
    }

    return {
      message: appendRegulationMeasures(
        `## 瓦斯浓度分析\n\n已开启瓦斯热力图，数据来自裂缝节点传感器。\n\n| 裂缝 | CH₄浓度 | 状态 |\n|------|---------|------|\n${tableRows}\n\n**安全阈值**: ${gasThreshold.toFixed(1)}% (报警) / 1.5% (断电)\n\n${allAbove.length > 0 ? `⚠️ 共 **${allAbove.length}** 处裂缝瓦斯超标，已标记并飞行到最高浓度区域。` : '✅ 当前所有裂缝瓦斯浓度在安全范围内。'}`,
        { query: `${input} 瓦斯 甲烷 超限 回风巷 断电 撤人`, riskIds: ['R01', 'R26'], scenario, fractures, gasThreshold }
      ),
      actions,
    };
  }

  // ========== 应力场分析 ==========
  if (lowerInput.includes('应力') || lowerInput.includes('压力') || lowerInput.includes('stress') || lowerInput.includes('稳定性') || lowerInput.includes('岩爆')) {
    const stressSorted = fractures
      .filter((f) => f.sensorReading.stress_mpa > 0)
      .map((f) => ({ f, stress: f.sensorReading.stress_mpa, sigma1: f.sensorReading.stress_sigma1, sigma3: f.sensorReading.stress_sigma3, micro: f.sensorReading.microseismic_count }))
      .sort((a, b) => b.stress - a.stress);
    const top = stressSorted.slice(0, 5);

    const tableRows = top
      .map((x) => {
        const ratio = x.sigma3 > 0 ? (x.sigma1 / x.sigma3).toFixed(2) : '—';
        const risk = x.stress > 12 ? '🔴 高' : x.stress > 8 ? '⚠️ 中' : '🟢 低';
        return `| ${x.f.id} | ${x.stress.toFixed(1)} | ${x.sigma1.toFixed(1)} | ${x.sigma3.toFixed(1)} | ${ratio} | ${x.micro}/h | ${risk} |`;
      })
      .join('\n');

    const actions: SceneAction[] = [{ type: 'clearMarkers' }];

    // 标记应力集中区
    if (top.length > 0) {
      const stressPoints = top
        .filter((x) => x.stress > 8)
        .map((x) => ({
          position: fractureCenter(x.f),
          label: `${x.f.id} σ₁=${x.stress.toFixed(1)}MPa ${x.micro > 15 ? '微震活跃' : ''}`,
          level: (x.stress > 12 ? 'danger' : 'warning') as 'danger' | 'warning',
        }));
      if (stressPoints.length > 0) {
        actions.push({ type: 'markPoints', points: stressPoints });
      }
      // 切换裂缝着色为应力模式
      actions.push({ type: 'setColorMode', mode: 'stress' });
      actions.push({
        type: 'flyTo',
        position: fractureCenter(top[0].f),
        region: `应力集中: ${top[0].f.id}`,
      });
    }

    return {
      message: appendRegulationMeasures(
        `## 地应力场分析\n\n基于三轴应力测量数据，已标记应力集中区域：\n\n| 裂缝 | 最大主应力 σ₁ (MPa) | σ₁ 值 | σ₃ 值 | σ₁/σ₃ | 微震/h | 岩爆风险 |\n|------|-------|-------|-------|-------|--------|--------|\n${tableRows}\n\n### 岩爆判据\n- σ₁/σ₃ > 2.0 → 需关注岩爆风险\n- 微震事件 > 15次/h → 需撤离\n\n${top[0] && top[0].micro > 15 ? `⚠️ **${top[0].f.id}** 微震事件 ${top[0].micro}/h 超过警戒线！` : '当前微震活动处于关注级别。'}`,
        { query: `${input} 冲击地压 岩爆 应力 支护 微震`, riskIds: ['R11', 'R10'], scenario, fractures, gasThreshold }
      ),
      actions,
    };
  }

  // ========== 渗透率评估 ==========
  if (lowerInput.includes('渗透') || lowerInput.includes('permeability') || lowerInput.includes('抽采')) {
    const permSorted = fractures
      .filter((f) => f.sensorReading.permeability_md > 0)
      .map((f) => ({
        f,
        perm: f.sensorReading.permeability_md,
        aperture: f.aperture_um,
        conn: f.connectivity,
      }))
      .sort((a, b) => b.perm - a.perm);
    const top = permSorted.slice(0, 6);

    const tableRows = top
      .map((x) => {
        const quality = x.perm > 2.0 ? '🟢 高（适合抽采）' : x.perm > 0.5 ? '🟡 中' : '🔴 低';
        return `| ${x.f.id} (${x.f.name}) | ${x.perm.toFixed(2)} | ${x.aperture.toFixed(0)}µm | ${x.conn.toFixed(2)} | ${quality} |`;
      })
      .join('\n');

    const actions: SceneAction[] = [{ type: 'clearMarkers' }];

    // 标记高渗透率裂缝（适合抽采）
    const highPerm = top.filter((x) => x.perm > 1.0);
    if (highPerm.length > 0) {
      actions.push({
        type: 'markPoints',
        points: highPerm.map((x) => ({
          position: fractureCenter(x.f),
          label: `${x.f.id} 渗透率=${x.perm.toFixed(2)}mD 抽采通道`,
          level: 'info' as const,
        })),
      });
      // 切换裂缝着色模式为渗透率（不用热力图，用裂缝面颜色映射）
      actions.push({ type: 'setColorMode', mode: 'permeability' });
    }
    if (top.length > 0) {
      actions.push({
        type: 'flyTo',
        position: fractureCenter(top[0].f),
        region: `最高渗透率: ${top[0].f.id}`,
      });
    }

    return {
      message: `## 渗透率评估\n\n基于应力-渗透率耦合分析（SD模型），已标记高渗透率裂缝：\n\n| 裂缝 | 渗透率 (mD) | 开度 | 连通性 | 评价 |\n|------|-----------|------|--------|------|\n${tableRows}\n\n> 渗透率 > 1.0 mD 的裂缝可作为瓦斯抽采通道。\n\n${highPerm.length > 0 ? `✅ 已标记 **${highPerm.length}** 条高渗透率裂缝，建议在这些位置布置抽采钻孔。已飞行到渗透率最高区域。` : '当前裂缝渗透率普遍偏低。'}`,
      actions,
    };
  }

  // ========== 温度分析 ==========
  if (isTemperatureRequest || lowerInput.includes('热')) {
    const tempSorted = fractures
      .filter((f) => f.sensorReading.temperature_c > 0)
      .map((f) => ({ f, temp: f.sensorReading.temperature_c }))
      .sort((a, b) => b.temp - a.temp);
    const top = tempSorted.slice(0, 5);

    const actions: SceneAction[] = [
      { type: 'fitAll' },
      { type: 'clearMarkers' },
      { type: 'toggleLayer', layer: 'tempHeatmap', visible: true },
    ];
    const hot = top.filter((x) => x.temp > 38);
    if (hot.length > 0) {
      actions.push({
        type: 'markPoints',
        points: hot.map((x) => ({
          position: fractureCenter(x.f),
          label: `${x.f.id} 温度=${x.temp.toFixed(1)}°C`,
          level: x.temp > 45 ? 'danger' as const : 'warning' as const,
        })),
      });
    }
    if (top.length > 0) {
      actions.push({
        type: 'flyTo',
        position: fractureCenter(top[0].f),
        region: `最高温度: ${top[0].f.id}`,
      });
    }

    const tableRows = top.map((x) => `| ${x.f.id} | ${x.temp.toFixed(1)}°C | ${x.temp > 45 ? '🔴 高温危险' : x.temp > 38 ? '⚠️ 异常' : '🟢 正常'} |`).join('\n');

    return {
      message: appendRegulationMeasures(
        `## 温度场分析\n\n已展开全景视角、开启温度热力图，并标记高温危险点位：\n\n| 裂缝 | 温度 | 状态 |\n|------|------|------|\n${tableRows}\n\n> 地温梯度约 3.0°C/100m，属于正常地温带。温度异常区需结合 CH₄、CO 和通风状态复核。${hot.length > 0 ? `\n\n已标记 **${hot.length}** 个高温异常点。` : ''}`,
        { query: `${input} 高温 热害 自燃 防灭火`, riskIds: ['R22', 'R04'], scenario, fractures, gasThreshold }
      ),
      actions,
    };
  }

  // ========== 突水预警 ==========
  if (lowerInput.includes('突水') || lowerInput.includes('涌水') || lowerInput.includes('water')) {
    const waterSorted = fractures
      .filter((f) => f.sensorReading.water_pressure_mpa > 0)
      .map((f) => ({ f, water: f.sensorReading.water_pressure_mpa }))
      .sort((a, b) => b.water - a.water);
    const top = waterSorted.slice(0, 5);

    const actions: SceneAction[] = [{ type: 'clearMarkers' }];
    const danger = top.filter((x) => x.water > 5);
    if (danger.length > 0) {
      actions.push({
        type: 'markPoints',
        points: danger.map((x) => ({
          position: fractureCenter(x.f),
          label: `${x.f.id} 水压=${x.water.toFixed(1)}MPa 🔴`,
          level: 'danger' as const,
        })),
      });
    }
    if (top.length > 0) {
      actions.push({
        type: 'flyTo',
        position: fractureCenter(top[0].f),
        region: `最高水压: ${top[0].f.id}`,
      });
    }

    const tableRows = top.map((x) => `| ${x.f.id} | ${x.water.toFixed(1)} | ${x.water > 5 ? '🔴 危险' : x.water > 3 ? '⚠️ 关注' : '🟢 正常'} |`).join('\n');

    return {
      message: appendRegulationMeasures(
        `## 突水预警分析\n\n当前水压监测数据：\n\n| 裂缝 | 水压 (MPa) | 风险等级 |\n|------|----------|--------|\n${tableRows}\n\n${danger.length > 0 ? `🔴 **${danger.length}** 处裂缝水压接近临界值，存在突水风险！` : '✅ 当前水压数据正常。'}`,
        { query: `${input} 探放水 突水 涌水 注浆 老空水`, riskIds: ['R08', 'R09'], scenario, fractures, gasThreshold }
      ),
      actions,
    };
  }

  // ========== 特定裂缝风险评估 (F-xxx) ==========
  const fractureMatch = fractures.find(
    (f) => lowerInput.includes(f.id.toLowerCase()) || lowerInput.includes(f.name.toLowerCase())
  );
  if (fractureMatch && (lowerInput.includes('风险') || lowerInput.includes('评估') || lowerInput.includes('分析'))) {
    return analyzeFracture(fractureMatch, gasThreshold);
  }

  // ========== 官方条例 / 针对性处置措施直接查询 ==========
  if (
    lowerInput.includes('措施') ||
    lowerInput.includes('怎么处理') ||
    lowerInput.includes('如何处理') ||
    lowerInput.includes('怎么办') ||
    lowerInput.includes('处置') ||
    lowerInput.includes('条例') ||
    lowerInput.includes('规程') ||
    lowerInput.includes('规定') ||
    lowerInput.includes('防治')
  ) {
    const matches = retrieveRegulationMeasures({
      query: input,
      scenario,
      fractures,
      gasThreshold,
      limit: 4,
    });
    if (matches.length > 0) {
      return {
        message: `## 官方条例针对性处置措施检索\n\n已根据您的描述「${input}」从私有官方条例库中匹配到 **${matches.length}** 条最相关依据：${formatMeasuresMarkdown(matches, '推荐处置措施与依据')}`,
        actions: [],
      };
    }
  }

  // ========== 实验指令 ==========
  if (lowerInput.includes('实验') || lowerInput.includes('测试') || lowerInput.includes('模拟') || lowerInput.includes('压裂')) {
    return {
      message: `## 可用虚拟实验\n\n请在3D场景中选中裂缝后，在右侧面板执行实验：\n\n| 实验 | 描述 |\n|------|------|\n| 瓦斯扩散模拟 | 预测CH₄扩散路径 |\n| 稳定性评估 | 评估围岩稳定性 |\n| 突水预警 | 计算突水风险等级 |\n| 岩爆预测 | 基于微震和应力 |\n| 渗透率评估 | 计算等效渗透率 |\n| 裂缝连通性 | 分析网络连通性 |\n\n> 提示：点击3D场景中的裂缝线可选中并查看详情面板。`,
      actions: [],
    };
  }

  // ========== 机器人状态 ==========
  if (lowerInput.includes('机器人') || lowerInput.includes('状态') || lowerInput.includes('群智') || lowerInput.includes('设备')) {
    return {
      message: `## 机器人集群状态\n\n当前部署的仿生探测机器人沿${semantics.networkLabel}分布，实时回传传感器数据。\n\n左侧"机器人集群"面板可查看完整列表，点击告警可飞行到对应机器人位置。`,
      actions: [],
    };
  }

  // ========== 兜底 ==========
  return {
    message: `我已收到您的指令："${input}"\n\n当前场景共 **${fractures.length}** 条裂缝，可通过以下指令分析：\n- 裂缝分布概览\n- 瓦斯浓度分析\n- 摄像头/视频监视风险\n- 应力场分析\n- 渗透率评估\n- 温度场分析\n- 突水预警\n- 找出最危险的点\n- F-xxx 风险评估（如 F-003风险评估）\n\n请问还需要分析什么？`,
  };
}

/** 分析单条裂缝的综合风险 */
function analyzeFracture(f: Fracture, gasThreshold: number): AIResponse {
  const s = f.sensorReading;
  const risks: string[] = [];
  const markers: { position: [number, number, number]; label: string; level: 'danger' | 'warning' | 'info' }[] = [];

  if (s.ch4_pct >= gasThreshold) {
    risks.push(`- **CH₄浓度**: ${s.ch4_pct.toFixed(2)}% ${s.ch4_pct >= 1.5 ? '🔴 超标' : '⚠️ 超标'}`);
    markers.push({
      position: fractureCenter(f),
      label: `${f.id} CH₄=${s.ch4_pct.toFixed(1)}%`,
      level: s.ch4_pct >= 1.5 ? 'danger' : 'warning',
    });
  }
  if (s.temperature_c > 38) {
    risks.push(`- **温度**: ${s.temperature_c.toFixed(1)}°C ⚠️ 异常偏高`);
    markers.push({ position: fractureCenter(f), label: `${f.id} 温度=${s.temperature_c.toFixed(0)}°C`, level: 'warning' });
  }
  if (s.water_pressure_mpa > 5) {
    risks.push(`- **水压**: ${s.water_pressure_mpa.toFixed(1)} MPa 🔴 接近临界值`);
    markers.push({ position: fractureCenter(f), label: `${f.id} 水压=${s.water_pressure_mpa.toFixed(1)}MPa`, level: 'danger' });
  }
  if (s.microseismic_count > 15) {
    risks.push(`- **微震**: ${s.microseismic_count} 次/h ⚠️ 超过警戒线`);
    markers.push({ position: fractureCenter(f), label: `${f.id} 微震=${s.microseismic_count}/h`, level: 'warning' });
  }
  if (s.stress_mpa > 12) {
    risks.push(`- **应力**: σ₁=${s.stress_mpa.toFixed(1)} MPa ⚠️ 应力集中`);
    markers.push({ position: fractureCenter(f), label: `${f.id} σ₁=${s.stress_mpa.toFixed(0)}MPa`, level: 'warning' });
  }

  const overallRisk = risks.length >= 3 ? '🔴 **高风险**' : risks.length >= 1 ? '⚠️ **中风险**' : '🟢 **低风险**';

  const actions: SceneAction[] = [
    { type: 'clearMarkers' },
    { type: 'selectFracture', fractureId: f.id },
  ];
  if (markers.length > 0) {
    actions.push({ type: 'markPoints', points: markers });
  }

  const triggeredRiskIds: string[] = [];
  if (s.ch4_pct >= gasThreshold) {
    triggeredRiskIds.push('R01', 'R26');
  }
  if (s.co_ppm >= 24) {
    triggeredRiskIds.push('R06', 'R04');
  }
  if (s.temperature_c > 38) {
    triggeredRiskIds.push('R22', 'R04');
  }
  if (s.water_pressure_mpa > 5) {
    triggeredRiskIds.push('R08');
  }
  if (s.microseismic_count > 15 || s.stress_mpa > 12) {
    triggeredRiskIds.push('R11', 'R10');
  }

  return {
    message: appendRegulationMeasures(
      `## ${f.id} (${f.name}) 风险评估\n\n已自动选中该裂缝并展开详情。\n\n### 基础参数\n- 类型: ${f.type === 'main' ? '主裂缝' : '分支裂缝'}\n- 长度: ${f.length.toFixed(1)}m\n- 开度: ${f.aperture_um.toFixed(0)}µm\n- 倾角: ${f.dip_angle.toFixed(1)}°\n- 连通性: ${f.connectivity.toFixed(2)}\n- 渗透率: ${s.permeability_md.toFixed(2)} mD\n\n### 风险因素\n${risks.length > 0 ? risks.join('\n') : '- 未检测到明显异常'}\n\n### 综合评估\n该裂缝为${overallRisk}区域。`,
      { query: f.name, riskIds: Array.from(new Set(triggeredRiskIds)), scenario: 'coal', fractures: [f], gasThreshold }
    ),
    actions,
  };
}

/**
 * 分析裂缝数据找出最危险的点
 */
function findDangerousPoints(
  input: string,
  sceneContext?: { fractures: Fracture[]; scenario: ScenarioType; gasThreshold: number }
): AIResponse {
  if (!sceneContext || sceneContext.fractures.length === 0) {
    const semantics = getSceneSemantics(sceneContext?.scenario ?? 'coal');
    return {
      message: `当前场景尚未加载${semantics.networkLabel}数据。`,
    };
  }

  const { fractures, scenario, gasThreshold } = sceneContext;
  const semantics = getSceneSemantics(scenario);
  const lowerInput = input.toLowerCase();

  const allNodes = fractures.flatMap((f) =>
    f.nodes.map((n) => {
      const ch4 = n.sensors.ch4_pct;
      const temp = n.sensors.temperature_c;
      const stress = n.sensors.stress_mpa;
      const micro = n.sensors.microseismic_count;
      const water = n.sensors.water_pressure_mpa;
      const h2s = n.sensors.h2s_ppm;
      const perm = n.sensors.permeability_md;

      const score = ch4 * 25 + (ch4 > gasThreshold ? 30 : 0) + (temp > 38 ? 10 : 0) + (micro > 15 ? 20 : 0);

      return {
        position: n.position,
        fractureId: f.id,
        fractureName: f.name,
        ch4, temp, stress, micro, water, h2s, perm,
        score,
      };
    })
  );

  const sorted = allNodes.sort((a, b) => b.score - a.score);
  const requestedTop = lowerInput.includes('top5') || lowerInput.includes('top 5') || lowerInput.includes('前5') || lowerInput.includes('五个') || lowerInput.includes('5个')
    ? 5
    : 3;
  const top = sorted.filter((x) => x.score > 0).slice(0, requestedTop);

  if (top.length === 0) {
    return {
      message: `当前场景未检测到异常数据。`,
    };
  }

  // 风险因子描述
  const points = top.map((n, i) => {
    const factors: string[] = [];
    if (n.ch4 > gasThreshold) factors.push(`CH₄=${n.ch4.toFixed(1)}%`);
    if (n.temp > 38) factors.push(`温度=${n.temp.toFixed(0)}°C`);
    if (n.micro > 15) factors.push(`微震=${n.micro}次/h`);
    if (n.water > 5) factors.push(`水压=${n.water.toFixed(1)}MPa`);

    return {
      position: n.position as [number, number, number],
      label: `${n.fractureId} ${factors.join(' ')}`,
      level: (i === 0 ? 'danger' : 'warning') as 'danger' | 'warning',
    };
  });

  // 风险表格
  const tableRows = top
    .map((n, i) => {
      const level = i === 0 ? '🔴 危险' : '⚠️ 警告';
      return `| ${i + 1} | ${n.fractureId} (${n.fractureName}) | CH₄=${n.ch4}%, 温度=${n.temp.toFixed(0)}°C, 微震=${n.micro}/h | ${level} |`;
    })
    .join('\n');

  const title = '最危险区域分析';
  const topRiskIds = new Set<string>();
  for (const n of top) {
    if (n.ch4 > gasThreshold) {
      topRiskIds.add('R01');
      topRiskIds.add('R26');
    }
    if (n.temp > 38) {
      topRiskIds.add('R22');
      topRiskIds.add('R04');
    }
    if (n.micro > 15 || n.stress > 12) {
      topRiskIds.add('R11');
      topRiskIds.add('R10');
    }
    if (n.water > 5) {
      topRiskIds.add('R08');
    }
  }

  return {
    message: appendRegulationMeasures(
      `## ${title}\n\n根据实时传感器数据综合评分，标记了 ${top.length} 个高风险点位：\n\n| 编号 | ${semantics.objectLabel} | 关键指标 | 等级 |\n|------|---------|---------|------|\n${tableRows}\n\n已自动飞行到最危险区域（${top[0].fractureId}），脉冲标记已标注在3D场景中。`,
      { query: `${top[0].fractureName} ${input}`, riskIds: Array.from(topRiskIds), scenario, fractures, gasThreshold, limit: 3 }
    ),
    actions: [
      { type: 'clearMarkers' },
      { type: 'markPoints', points },
      { type: 'flyTo', position: top[0].position as [number, number, number], region: `${title}: ${top[0].fractureId}` },
    ],
  };
}

export const quickCommands = [
  { label: '裂缝分布概览', command: '裂缝网络分布情况' },
  { label: '瓦斯浓度分析', command: '分析当前瓦斯浓度' },
  { label: '应力场分析', command: '分析地应力场分布' },
  { label: '找出最危险的点', command: '找出最危险的点并标记' },
  { label: '渗透率评估', command: '渗透率评估分析' },
  { label: '突水预警', command: '突水风险预警' },
  { label: '温度场分析', command: '分析温度场分布' },
];

// ==================== 场景特定快捷指令 ====================

const QUICK_COMMANDS: Record<string, QuickCommand[]> = {
  // 煤矿瓦斯场景
  fracture: [
    { label: '综合巡检', command: '执行矿井综合安全巡检' },
    { label: '巷道概览', command: '煤矿巷道瓦斯网络概览' },
    { label: 'CH4巡检', command: '分析当前CH4浓度' },
    { label: 'CO巡检', command: '分析当前CO浓度' },
    { label: '找出最危险的点', command: '找出最危险的点并标记' },
    { label: '通风盲区', command: '分析通风盲区和Mesh覆盖' },
    { label: '监控风险', command: '检查监控摄像头里的异常风险' },
    { label: 'O2复核', command: '分析当前O2浓度' },
    { label: '温度分析', command: '分析温度场分布' },
  ],
};

export function getQuickCommands(_scenario: string, locale: Locale = 'zh-CN'): QuickCommand[] {
  const commands = QUICK_COMMANDS.fracture;

  if (locale === 'zh-CN') return commands;

  const labels = ['Full Patrol', 'Roadway Overview', 'CH4 Review', 'CO Review', 'Find Dangerous Zones', 'Ventilation Blind Spots', 'Monitor Risk', 'O2 Review', 'Temperature Review'];

  return commands.map((command, index) => ({
    ...command,
    label: labels[index] ?? command.label,
  }));
}
