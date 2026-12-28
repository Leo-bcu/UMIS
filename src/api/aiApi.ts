/**
 * AI 对话 API — 真实 LLM 接入
 *
 * 优先使用用户配置的真实大模型（DeepSeek/OpenAI/Qwen）
 * 无配置时回退到 mock 模式
 *
 * Prompt 架构详见: docs/AI_PROMPT_STANDARD.md
 * 通用规则（防幻觉/言出法随/回答规范）集中维护，场景只维护特有部分
 */

import type { CoreMessage, AIResponse } from '../types/api';
import { loadSettings } from '../lib/llmSettings';
import { generateMockAIResponse, quickCommands, getQuickCommands } from '../lib/mockAI';
import { SCENE_TOOLS, parseToolCall, buildSceneContext } from './llmTools';
import type { Fracture, Monitor, ScenarioType, SceneAction } from '../types';
import { useSceneStore } from '../store/useSceneStore';
import { createFindingFromAIMarker } from '../domain/findingFactory';
import {
  formatMeasuresForPrompt,
  formatMeasuresForToolResult,
  formatMeasuresMarkdown,
  retrieveRegulationMeasures,
} from '../domain/regulationRetriever';
import { formatCameraVisualPromptContext } from '../domain/cameraVisualRisks';
import type { AIMarker } from '../types';

export { quickCommands as fetchQuickCommands, getQuickCommands };

// ============================================================
// 通用规则常量 — 所有场景共用，集中维护
// 详见文档: docs/AI_PROMPT_STANDARD.md
// 新增场景时无需修改此处，通用规则自动注入
// ============================================================

/** Layer 1: 言出法随 — 工具调用通用说明 */
const COMMON_ABILITY = `
## 核心能力 — 言出法随
你可以通过调用工具直接操控3D场景。当用户要求查看某个位置、标记危险点、测量、切换场景时，**务必调用对应工具**而不是仅仅文字描述。
**重要**：能用工具操作的就不要只用文字回答！用户要的是看到场景变化。`;

/** Layer 3a: 通用回答规范 */
const COMMON_RULES = `
## 回答规范
- 使用中文回答
- 引用具体数值时必须标注单位
- **风险处理闭环**：每次识别风险时，必须按「风险等级（正常/关注/警告/危险）→ 识别依据（传感器或摄像头画面）→ 针对性处置措施（含禁止红线）」输出清晰、简洁、可执行的建议
- **引用格式约束**：不要在回复中输出“依据：《煤矿安全规程（2025年版）》 第XX条（PDF第XX页 | A00XX/E00XX）”这类带页码和内部编号的原始引用串，直接呈现精炼措施即可
- 回答要简洁专业，避免空泛`;

/** Layer 3b: 防幻觉约束（7 条硬规则，强制追加到每个 prompt 尾部） */
const ANTI_HALLUCINATION = `
## ⛔ 严格遵守的约束（防止幻觉）
1. **只使用系统注入的实时传感器数据**，绝不编造任何未提供的具体数值。
2. 如果数据不足或超出你的知识范围，**必须明确说"当前数据不足以做此判断"**，不要猜测。
3. 不要推测系统未提供的参数。如果用户问的数据你没有，说"该参数当前未接入，建议查看其他指标"。
4. 引用工程标准时必须准确。如不确定具体编号，说"参考相关行业安全标准"而非编造编号。
5. 区分"实测数据"和"分析推断"——推断时必须加"推测"前缀。
6. **涉及人身安全的建议必须保守**：宁可多报风险，不可漏报。不确定时建议"暂停作业并请专家到场"。
7. 不得编造裂缝的ID或编号，只能引用系统提供的清单中的真实ID。`;

// ============================================================
// 场景配置 — 每个场景只维护特有部分（身份/知识/工具示例/专属规则）
// 新增场景只需在此添加一个配置项
// ============================================================

interface ScenePromptConfig {
  name: string;           // AI 助手名称
  identity: string;       // 专家身份 + 服务对象
  toolExamples: string;   // 场景特有的工具调用示例
  extraRules?: string;    // 场景特有的回答规则（标准号等）
  knowledge: string;      // 行业领域知识
}

interface StreamToolCall {
  id?: string;
  index?: number;
  function?: {
    name?: string;
    arguments?: string;
  };
}

interface CollectedToolCall {
  id?: string;
  function: {
    name: string;
    arguments: string;
  };
}

const TRIVIAL_ACKNOWLEDGEMENTS = new Set([
  '好',
  '好的',
  '收到',
  '明白',
  '可以',
  '行',
  '嗯',
  'ok',
  'okay',
  'yes',
  'sure',
]);

function isTrivialAcknowledgement(message: string): boolean {
  const normalized = message
    .replace(/[\s，。,.!！?？、；;：:"“”'‘’`*_#>\-~～…]/g, '')
    .toLowerCase();
  return TRIVIAL_ACKNOWLEDGEMENTS.has(normalized);
}

function isUnfulfilledSceneOperation(message: string): boolean {
  const normalized = message.replace(/\s/g, '').toLowerCase();
  const actionVerb = /(开启|打开|展开|调取|标记|定位|切换|高亮|飞到|activate|open|show|mark|focus|switch)/;
  const sceneObject = /(图层|热力图|全景|视图|标记|点位|位置|场景|摄像头|画面|监控|layer|heatmap|view|marker|scene|camera)/;
  return actionVerb.test(normalized) && sceneObject.test(normalized);
}

/**
 * 过滤 DeepSeek 等模型偶发泄漏到正文里的 raw DSML/tool markup
 * 例如：<｜｜DSML｜｜ calls>...</｜｜DSML｜｜ calls>
 */
export function stripLeakedToolMarkup(text: string): string {
  if (!text) return '';
  return text
    // 匹配任意竖线变体（ASCII |、全角 ｜、box-drawing │/┃）包裹的 DSML 工具调用块
    .replace(/<[|｜│┃\s]{1,4}DSML[|｜│┃\s]{1,4}[\s\S]*?<\/[|｜│┃\s]{1,4}DSML[|｜│┃\s]{1,4}[^>]*>/gi, '')
    .replace(/<[|｜│┃\s]{1,4}DSML[\s\S]*$/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function containsLeakedToolMarkup(text: string): boolean {
  return /<[|｜│┃\s]{0,4}DSML/i.test(text);
}

function hasActionableMeasures(text: string): boolean {
  return /(处置措施|处理措施|处置要求|禁止红线|建议措施|应对措施)/.test(text);
}

const SCENE_PROMPTS: Record<ScenarioType, ScenePromptConfig> = {
  coal: {
    name: 'GeoAssist',
    identity: '你是一名资深的**煤矿瓦斯集群巡测工程师**，专精于矿井巷道 CH4/CO/O2 巡检、通风盲区识别、Mesh 覆盖分析和瓦斯风险预警。你服务的对象是煤矿矿长和安全管理人员。',
    toolExamples: `- 用户说"找最危险的点" → 调用 mark_dangerous_points + fly_to_location
- 用户说"帮我测距" → 调用 activate_measurement_tool(tool="distance")
- 用户说"看R-003" → 调用 select_fracture + fly_to_location
- 用户说"开CH4热力图" → 调用 toggle_layer`,
    extraRules: '- 引用标准号（如《煤矿安全规程》、AQ 1029）\n- 引用数值标注单位（%、ppm、m/s、°C）',
    knowledge: `## 煤矿瓦斯集群巡测知识
### 瓦斯与 CO
- CH₄ 安全<1.0%，临界 1.0-1.5%，超标>1.5%
- CO 24-50ppm 需关注，>50ppm 需复核通风和自燃风险
- O₂ 低于 19.5% 为缺氧风险，需立即复核

### 巷道与通风
- 重点看回风巷、交叉口、盲巷、采空区边界
- 通风盲区和局部积聚比单纯全局平均更重要

### 集群巡测
- 机器人价值在于覆盖盲区、提高采样密度、形成可审计证据链
- AI 只做解释和引导，安全结论必须回到实测与人工确认`,
  },
};

/**
 * 按场景拼装 system prompt
 * 结构: 身份 → 通用能力 + 工具示例 → 通用规范 + 专属规则 → 行业知识 → 防幻觉约束
 * 通用规则（COMMON_*）自动注入，场景配置（SCENE_PROMPTS）只维护特有部分
 */
function getSystemPrompt(scenario: ScenarioType): string {
  const cfg = SCENE_PROMPTS[scenario] || SCENE_PROMPTS.coal;
  return [
    `你是煤矿瓦斯集群巡测机器人集群数字孪生平台的AI助手，名为"${cfg.name}"。`,
    '',
    `## 你的身份`,
    cfg.identity,
    '',
    COMMON_ABILITY,
    cfg.toolExamples,
    '',
    COMMON_RULES,
    cfg.extraRules || '',
    '',
    cfg.knowledge,
    ANTI_HALLUCINATION,
  ].join('\n');
}

/**
 * 流式 AI 对话（支持 Function Calling → 3D 场景控制）
 */
export async function streamChat(
  messages: CoreMessage[],
  onToken: (delta: string) => void,
  signal?: AbortSignal,
  sceneContext?: {
    fractures: Fracture[];
    scenario: ScenarioType;
    gasThreshold: number;
    selectedMonitor?: Monitor | null;
    monitors?: Monitor[];
  }
): Promise<AIResponse> {
  const settings = loadSettings();

  // 没配置 API Key → mock
  if (!settings.apiKey) {
    return mockStreamChat(messages, onToken, signal, sceneContext);
  }

  // 真实 LLM 调用（带 Function Calling）
  const url = `${settings.baseUrl.replace(/\/$/, '')}/chat/completions`;

  // 构建系统提示（含场景上下文 + 私有官方条例知识库检索结果）
  const contextStr = sceneContext
    ? buildSceneContext(sceneContext.fractures, sceneContext.scenario, sceneContext.gasThreshold)
    : '';
  const userInput = messages[messages.length - 1]?.content || '';
  const regMatches = retrieveRegulationMeasures({
    query: userInput,
    scenario: sceneContext?.scenario ?? 'coal',
    fractures: sceneContext?.fractures ?? [],
    gasThreshold: sceneContext?.gasThreshold ?? 1.5,
    limit: 4,
  });
  const regContextStr = formatMeasuresForPrompt(regMatches);
  const explicitCameraQuery = /摄像头|摄像仪|视频|画面|视觉|监控/.test(userInput);
  const explicitSensorQuery = /ch4|甲烷|瓦斯|\bco\b|一氧化碳|\bo2\b|氧气|温度|高温|突水|涌水|水压|应力|岩爆|渗透/i.test(userInput);
  // 仅当明确询问监控/摄像头，或已选中摄像头且未明确询问气体/传感器时，才注入摄像头上下文，避免串题
  const wantsCameraContext =
    explicitCameraQuery ||
    (Boolean(sceneContext?.selectedMonitor) && !explicitSensorQuery);
  const cameraContextStr = wantsCameraContext
    ? `${formatCameraVisualPromptContext(sceneContext?.selectedMonitor, sceneContext?.monitors ?? [])}\n\n**注意**：用户当前正在询问摄像头/监控识别到的风险，请优先基于上面的摄像头画面检测目标和真实坐标回答，切勿用传感器 CH₄/CO 列表代替。`
    : '';
  const systemContent = [
    getSystemPrompt(sceneContext?.scenario ?? 'coal'),
    contextStr,
    cameraContextStr,
    regContextStr,
  ]
    .filter(Boolean)
    .join('\n\n');
  const systemMsg: CoreMessage = { role: 'system', content: systemContent };
  const allMessages = [systemMsg, ...messages];

  try {
    // 超时保护 — 30秒未响应自动降级到 mock，避免 UI 无限等待
    const timeoutCtrl = new AbortController();
    const timeoutId = setTimeout(() => timeoutCtrl.abort(), 30000);
    // 如果调用方传入了 signal，链式取消
    if (signal) {
      signal.addEventListener('abort', () => timeoutCtrl.abort());
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages: allMessages,
        stream: true,
        temperature: 0.7,
        max_tokens: 2048,
        tools: SCENE_TOOLS,
        tool_choice: 'auto',
      }),
      signal: timeoutCtrl.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`LLM API failed: ${response.status} ${errText}`);
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullMessage = '';
    let leakedMarkupDetected = false;
    const toolCalls: CollectedToolCall[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop()!;

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6).trim();
        if (payload === '[DONE]') continue;

        try {
          const chunk = JSON.parse(payload);
          const delta = chunk.choices?.[0]?.delta;
          if (delta?.content) {
            fullMessage += delta.content;
            // 一旦检测到模型将 DSML 工具标签泄漏进正文，立刻停止把脏标签流式输出到界面
            if (containsLeakedToolMarkup(fullMessage) || leakedMarkupDetected) {
              leakedMarkupDetected = true;
            } else {
              onToken(delta.content);
            }
          }
          // 收集 tool_calls（流式分片）
          if (delta?.tool_calls) {
            for (const tc of delta.tool_calls as StreamToolCall[]) {
              const idx = tc.index || 0;
              if (!toolCalls[idx]) {
                toolCalls[idx] = { id: tc.id, function: { name: '', arguments: '' } };
              }
              if (tc.function?.name) toolCalls[idx].function.name += tc.function.name;
              if (tc.function?.arguments) toolCalls[idx].function.arguments += tc.function.arguments;
            }
          }
        } catch {
          // skip
        }
      }
    }

    // 无条件过滤一次，防止跨分片漏网
    if (containsLeakedToolMarkup(fullMessage)) {
      leakedMarkupDetected = true;
    }
    fullMessage = stripLeakedToolMarkup(fullMessage);

    // 解析 tool_calls → SceneAction[]（并对知识库检索工具执行真正的第二轮 LLM 汇总）
    const actions: SceneAction[] = [];
    const lookupToolCalls: Array<{
      id: string;
      name: string;
      arguments: string;
      resultJson: string;
      fallbackMarkdown: string;
    }> = [];

    for (const tc of toolCalls) {
      if (tc?.function?.name) {
        try {
          const args = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
          if (tc.function.name === 'lookup_regulation_measures') {
            const lookupQuery = typeof args.query === 'string' ? args.query : userInput;
            const lookupRiskIds = Array.isArray(args.risk_ids)
              ? args.risk_ids.filter((x): x is string => typeof x === 'string')
              : [];
            const lookupMatches = retrieveRegulationMeasures({
              query: lookupQuery,
              riskIds: lookupRiskIds,
              scenario: sceneContext?.scenario ?? 'coal',
              fractures: sceneContext?.fractures ?? [],
              gasThreshold: sceneContext?.gasThreshold ?? 1.5,
              limit: 4,
            });
            lookupToolCalls.push({
              id: tc.id || `call-reg-${lookupToolCalls.length + 1}`,
              name: tc.function.name,
              arguments: tc.function.arguments || '{}',
              resultJson: formatMeasuresForToolResult(lookupMatches),
              fallbackMarkdown: formatMeasuresMarkdown(lookupMatches),
            });
            continue;
          }
          const action = parseToolCall(tc.function.name, args);
          if (action) actions.push(action);
        } catch {
          // skip malformed
        }
      }
    }

    // 第二轮：将检索到的结构化条例作为 role='tool' 回传给大模型，让大模型精炼、归纳、排版
    if (lookupToolCalls.length > 0) {
      try {
        const round2Messages = [
          ...allMessages,
          {
            role: 'assistant' as const,
            content: fullMessage || null,
            tool_calls: lookupToolCalls.map((item) => ({
              id: item.id,
              type: 'function' as const,
              function: { name: item.name, arguments: item.arguments },
            })),
          },
          ...lookupToolCalls.map((item) => ({
            role: 'tool' as const,
            tool_call_id: item.id,
            content: item.resultJson,
          })),
        ];
        const round2Resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${settings.apiKey}`,
          },
          body: JSON.stringify({
            model: settings.model,
            messages: round2Messages,
            stream: true,
            temperature: 0.4,
            max_tokens: 1500,
          }),
          signal,
        });

        if (round2Resp.ok && round2Resp.body) {
          const r2Reader = round2Resp.body.getReader();
          const r2Decoder = new TextDecoder();
          let r2Buffer = '';
          let synthesized = '';
          while (true) {
            const { done, value } = await r2Reader.read();
            if (done) break;
            r2Buffer += r2Decoder.decode(value, { stream: true });
            const r2Lines = r2Buffer.split('\n');
            r2Buffer = r2Lines.pop()!;
            for (const line of r2Lines) {
              if (!line.startsWith('data: ')) continue;
              const payload = line.slice(6).trim();
              if (payload === '[DONE]') continue;
              try {
                const chunk = JSON.parse(payload);
                const delta = chunk.choices?.[0]?.delta;
                if (delta?.content) {
                  synthesized += delta.content;
                  onToken(delta.content);
                }
              } catch {
                // skip
              }
            }
          }
          if (synthesized.trim()) {
            fullMessage = `${fullMessage}${fullMessage ? '\n\n' : ''}${synthesized}`;
          } else {
            const fb = lookupToolCalls.map((i) => i.fallbackMarkdown).filter(Boolean).join('\n');
            if (fb) {
              fullMessage = `${fullMessage}${fb}`;
              onToken(fb);
            }
          }
        } else {
          const fb = lookupToolCalls.map((i) => i.fallbackMarkdown).filter(Boolean).join('\n');
          if (fb) {
            fullMessage = `${fullMessage}${fb}`;
            onToken(fb);
          }
        }
      } catch {
        const fb = lookupToolCalls.map((i) => i.fallbackMarkdown).filter(Boolean).join('\n');
        if (fb) {
          fullMessage = `${fullMessage}${fb}`;
          onToken(fb);
        }
      }
    }

    // 如果 LLM 没有调用任何场景操作工具，用 mock 逻辑补充场景动作（含飞越/标记摄像头异常点）
    let fallbackActions: SceneAction[] = [];
    if (actions.length === 0 && sceneContext) {
      const mockResp = generateMockAIResponse(userInput, sceneContext);
      if (mockResp.actions && mockResp.actions.length > 0) {
        fallbackActions = mockResp.actions;
      }
      // 真实模型有时只回"好的"、泄漏 DSML 标签，或口头承诺开启图层/标记点位但没有工具调用。
      // 对巡检面板来说这仍是不完整执行，必须回退到本地准确分析与场景动作。
      if (
        !fullMessage.trim() ||
        leakedMarkupDetected ||
        isTrivialAcknowledgement(fullMessage) ||
        isUnfulfilledSceneOperation(fullMessage)
      ) {
        fullMessage = mockResp.message;
      }
    }

    // 如果 LLM 最终回复里仍没有给出具体处置措施，补齐基于私有条例库的精炼措施（不含原始页码/编号）
    const isRiskQuery = /风险|异常|超限|超标|报警|危险|巡检|监控|摄像头|ch4|甲烷|瓦斯|\bco\b|一氧化碳|高温|温度|突水|涌水|应力|岩爆|盲区|怎么处理|措施/i.test(userInput);
    if (isRiskQuery && fullMessage.trim() && !hasActionableMeasures(fullMessage) && regMatches.length > 0) {
      const measuresMd = formatMeasuresMarkdown(regMatches.slice(0, 3), '建议处置措施');
      if (measuresMd) {
        fullMessage = `${fullMessage}${measuresMd}`;
      }
    }

    return { message: stripLeakedToolMarkup(fullMessage) || '(已执行场景操作)', actions: actions.length > 0 ? actions : fallbackActions };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // API 失败 → 降级到 mock
    console.warn('[AI] LLM API failed, falling back to mock:', err instanceof Error ? err.message : String(err));
    return mockStreamChat(messages, onToken, signal, sceneContext);
  }
}

// Mock fallback
async function mockStreamChat(
  messages: CoreMessage[],
  onToken: (delta: string) => void,
  signal?: AbortSignal,
  sceneContext?: {
    fractures: Fracture[];
    scenario: ScenarioType;
    gasThreshold: number;
    selectedMonitor?: Monitor | null;
    monitors?: Monitor[];
  }
): Promise<AIResponse> {
  const lastMessage = messages[messages.length - 1];
  const userInput = lastMessage?.content || '';
  const response = generateMockAIResponse(userInput, sceneContext);
  const locale = useSceneStore.getState().locale;
  const mockPrefix = locale === 'zh-CN'
    ? '> 本地 Mock 演示回答：当前未配置真实大模型 API Key，以下内容由内置规则和场景原始模拟数据生成。\n\n'
    : '> Local mock demo response: no live LLM API key is configured; the following is generated from built-in rules and simulated scene source data.\n\n';
  const message = response.message.startsWith('> 本地 Mock') || response.message.startsWith('> Local mock')
    ? response.message
    : `${mockPrefix}${response.message}`;

  // 立即执行场景动作（不等流式打字）— 避免"没反应"的体验
  const allActions = response.actions || (response.action ? [response.action] : []);
  for (const action of allActions) {
    executeMockAction(action);
  }

  // 同步流式显示文字（加快速度，避免用户长时间等待）
  const tokens = message.split(/(\s+|[\n,.!?;:])/);
  for (const token of tokens) {
    if (signal?.aborted) break;
    await new Promise((r) => setTimeout(r, 6 + Math.random() * 10));
    if (token) onToken(token);
  }

  return { ...response, message, actions: undefined, action: undefined };
}

/** 将坐标吸附到最近的裂缝路径点/节点 — 确保标记在裂缝上 */
function snapToFracture(pos: [number, number, number]): [number, number, number] {
  const fractures = useSceneStore.getState().fractures;
  if (fractures.length === 0) return pos;

  let bestDist = Infinity;
  let bestPos: [number, number, number] = pos;
  for (const f of fractures) {
    for (const p of f.path) {
      const d = (p[0]-pos[0])**2 + (p[1]-pos[1])**2 + (p[2]-pos[2])**2;
      if (d < bestDist) { bestDist = d; bestPos = [p[0], p[1], p[2]]; }
    }
    for (const n of f.nodes) {
      const p = n.position;
      const d = (p[0]-pos[0])**2 + (p[1]-pos[1])**2 + (p[2]-pos[2])**2;
      if (d < bestDist) { bestDist = d; bestPos = [p[0], p[1], p[2]]; }
    }
  }
  return bestPos;
}

/** Mock 模式下直接执行场景动作 */
function executeMockAction(action: SceneAction) {
  const store = useSceneStore.getState();
  switch (action.type) {
    case 'flyTo':
      if (action.position) {
        store.flyTo({ position: snapToFracture(action.position), region: action.region, zoom: 'close' });
      }
      // 不再创建高亮球体
      break;
    case 'markPoints':
      if (action.points?.length) {
        const createdAt = Date.now();
        const markers: AIMarker[] = action.points.map((p, i) => ({
          id: `ai-marker-${Date.now()}-${i}`,
          position: snapToFracture(p.position),
          label: p.label,
          level: p.level || 'info',
          createdAt,
          detail: p.detail,
          source: p.source,
        }));
        store.addAIMarkers(markers);
        markers.forEach((marker) => store.addFinding(createFindingFromAIMarker(marker, createdAt)));
      }
      break;
    case 'clearMarkers':
      store.clearAIMarkers();
      break;
    case 'toggleLayer':
      if (action.layer) {
        const key = action.layer as keyof typeof store.layers;
        if (key in store.layers) {
          const current = useSceneStore.getState().layers[key];
          store.setLayer(key, action.visible ?? !current);
        }
      }
      break;
    case 'activateTool':
      if (action.tool) {
        store.setActiveTool(action.tool);
      }
      break;
    case 'selectFracture':
      if (action.fractureId) {
        const f = store.fractures.find((f) => f.id === action.fractureId);
        if (f) {
          store.selectFracture(f);
          const center = f.path.reduce((a: number[], p: number[]) => [a[0]+p[0], a[1]+p[1], a[2]+p[2]], [0,0,0]);
          const n = f.path.length || 1;
          store.flyTo({ position: [center[0]/n, center[1]/n, center[2]/n], region: f.name, zoom: 'close' });
        }
      }
      break;
    case 'fitAll':
      store.flyTo({ position: [0, 0, 0] });
      break;
    case 'setColorMode':
      if (action.mode) {
        store.setFractureColorMode(action.mode);
      }
      break;
  }
}
