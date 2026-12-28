<div align="center">

<h1><img src="./public/logo-icon.png" alt="矿安智盾" width="38" height="38" align="absmiddle" />&nbsp;&nbsp;矿安智盾 · 智慧矿山安全监测系统</h1>

**面向地下矿山安全检测方向，基于 Three.js、Potree 点云与法规增强型 AI 构建，实现三维巷道裂缝与瓦斯态势感知、多机器人协同巡检、视觉目标风险识别、官方条例条款溯源及工业标准数据导出等核心功能，构建起具备五级可信边界与全链路操作审计的智慧矿山数字孪生安全指挥平台。**

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.184-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Open3D](https://img.shields.io/badge/Open3D-0.18-00A4EF?style=flat-square)](https://www.open3d.org/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

[面向场景](#-面向场景) · [核心技术与架构](#-核心技术与架构) · [核心特色](#-核心特色) · [实现成果](#-实现成果) · [快速开始](#-快速开始) · [项目结构](#-项目结构) · [工程规范与文档](#-工程规范与文档)

</div>

---

## 🎯 面向场景

本项目面向**地下矿山安全检测与智能监测方向**，重点服务于**地下巷道裂缝演化监测、CH₄/CO/H₂S 等瓦斯与有害气体积聚预警、多构型巡检机器人集群与固定监控协同作业、井下风险复核及工程级成果交付**等核心场景。

煤矿井下地质环境复杂、受限空间狭小、通信与照明条件极差，传统人工巡检与单点监控存在四大突出痛点：

- **地下空间感知盲区大**：巷道顶板裂缝扩展与瓦斯、有害气体局部积聚难以在二维报表或分散监控屏上直观呈现，缺乏统一的三维空间视角。
- **多源异构数据割裂**：巡检机器人集群位姿与电量、固定监控点位、激光点云扫描数据、传感器趋势曲线与告警事件缺乏统一坐标系与联动入口。
- **AI 决策可信边界模糊**：传统大屏容易将算法推断与现场实测混为一谈，既缺少“实测 / 插值 / AI 推断 / 未探明 / 人工确认”的证据链分级，也缺少对应官方安全规程的条款依据与操作审计。
- **工程交付衔接困难**：测绘、三维建模与安监汇报需要直接导出符合行业标准的点云、网格、表格与 PDF 报告，而非停留在网页截图层面。

**矿安智盾**正是围绕上述痛点打造的深蓝指挥舱风格三维数字孪生平台，为矿山工程与安全团队提供从**三维感知 → 法规研判 → 人工复核 → 工业交付**的完整安全检测指挥闭环。

---

## 🛠 核心技术与架构

系统采用**前后端解耦、数据源可平滑切换（Mock / Live）**的现代全栈架构，前端统一承载三维渲染、点云浏览、法规检索与多端交互，后端按需提供点云处理与视觉目标检测推理能力。

```mermaid
flowchart LR
    subgraph Client["前端指挥舱 (React 18 + TypeScript + Vite)"]
        UI["深蓝 HUD / 多角色工作台 / 移动端布局"]
        State["Zustand 状态管理 + Zod 校验 + sceneDataset 单一真源"]
        Engine3D["Three.js + R3F + Drei + Potree 1.8 + GLSL 热力"]
        RegKB["私有矿山安全条例知识库 (397 条 / 36 类风险)"]
        VisMap["11 类视觉目标风险映射 + 五级可信边界审计"]
        Export["标准化导出中心 (PDF / LAS 1.4 / OBJ+MTL / CSV)"]
        API["src/api 统一数据层 (Mock / Live)"]
    end

    subgraph Backend["可选后端服务 (Python)"]
        FastAPI["FastAPI 数据与点云服务 (:8000)"]
        Open3D["Open3D / NumPy / SciPy / scikit-learn"]
        YOLO["YOLOv8 Mine.pt 视觉推理服务 (:8010)"]
    end

    LLM["多模型 LLM 接口 (DeepSeek / OpenAI / 通义千问 / 自定义)"]

    UI --> State
    UI --> Engine3D
    UI --> Export
    State --> API
    State --> RegKB
    State --> VisMap
    API -->|VITE_API_MODE=live| FastAPI
    FastAPI --> Open3D
    API -->|VITE_MINE_API_BASE_URL| YOLO
    API --> LLM
    LLM <-->|工具调用检索条款| RegKB
```

| 层级 | 核心技术与版本 | 主要用途 |
| :--- | :--- | :--- |
| **前端框架** | React `18.3` · TypeScript `5.6` · Vite `5.4` | 组件化 UI、类型安全保障与工程化构建 |
| **三维渲染** | Three.js `0.184` · React Three Fiber `8.17` · Drei `9.114` | 3D 巷道/裂缝场景、相机漫游、交互拾取与光照渲染 |
| **点云引擎** | Potree `1.8`（八叉树 LOD） | 大规模激光点云流式加载与多级细节浏览 |
| **热力图与噪声** | 自定义 GLSL Shader · `simplex-noise` | CH₄ 等空间浓度场插值可视化（遵循 Turbo 色彩标准）与地质纹理 |
| **智能分析与知识库** | 多模型 LLM 接入 · 工具调用 · 本地条例检索引擎 | 快捷巡检、自然语言查规、条款/页码级溯源与防幻觉策略约束 |
| **UI 与样式** | Radix UI · Tailwind CSS `3.4` · Lucide React | 无障碍基础组件、深蓝指挥舱主题、桌面与移动端双适配 |
| **状态与校验** | Zustand `5.0` · Zod `4.4` | 全局状态管理、单一真源数据派生与运行时契约校验 |
| **文档与导出** | jsPDF `4.2` · `react-markdown` · `remark-gfm` | PDF 报告生成、AI 结构化卡片渲染及 LAS/OBJ/CSV 工业导出 |
| **后端服务（可选）** | FastAPI `0.115` · Uvicorn `0.30` · Pydantic `2.9` | REST API 数据服务、静态资源托管与接口校验 |
| **点云处理（可选）** | Open3D `0.18` · NumPy `1.26` · SciPy `1.13` · scikit-learn `1.5` · laspy `2.5` | 点云去噪、法线估计、ICP 配准、Poisson 重建与 RANSAC 裂缝提取 |
| **视觉推理（可选）** | Ultralytics `8.3`（YOLOv8）· OpenCV `4.10` | 井下监控画面 11 类目标检测推理（`Mine.pt`）、结果缓存与模型预热 |
| **通信协议** | HTTP REST（默认 Mock，可切 Live）· WebSocket（预留） | 态势数据拉取、视觉推理调用与后续实时推送扩展 |

---

## 🌟 核心特色

### 1. 📜 法规增强型 AI 安全指挥（条款与页码级可追溯）
区别于通用聊天问答，系统内置基于《煤矿安全规程（2025年版）》、2026 年注安【煤矿】官方教材、2026 版中级安全工程师教材（金属非金属矿山专业实务）与《矿山重大灾害治理关键环节和风险防控重点》构建的私有官方条例知识库（共 **397 条**井下作业与危害处置条目，覆盖 **36 大风险类别 R01–R36**）。AI 支持通过工具调用自动检索匹配规程，在回答中输出精确到**来源文件、条款号、PDF 页码与依据编号**的针对性处置措施。

### 2. 🛡 工业级“五级可信边界”与防幻觉审计闭环
严格区分**实测 / 插值 / AI 推断 / 未探明 / 人工确认**五类证据来源，明确规定 AI 推断不得直接作为井下安全放行结论。内置策略门控（`aiActionPolicy`），自动拦截超出安全阈值的风险参数修改、对高危标记强制要求人工复核，并将全部 AI 触发的场景定位与标记操作记录于审计面板，支持**一键回滚撤销**。

### 3. 👁 视觉目标识别到官方条例风险闭环
结合 YOLOv8（`Mine.pt`）监控视觉推理服务，将模型可识别的 **11 类井下目标**（人员、支护结构、采掘机械、电缆、电气设备、管道等）直接映射到私有条例风险规则与可观测违章特征，并在 3D 场景中联动**告警点位叠加（`AlertPointOverlay`）**与 AI 快捷定位，打通“画面识别 → 风险定性 → 规程处置 → 空间定位”全链路。

### 4. 📐 单一事实来源与高标准工程规范
采用 `sceneDataset` 单一事实来源派生链，确保 3D 场景渲染、HUD 态势统计、AI 上下文感知与导出报表数据完全一致，彻底杜绝大屏“数据打架”。项目建立了 5 大强制工程规范（色彩标准 S1、导出标准 S2、API 契约 S3、AI Prompt 规范 S4、场景包规范 S5），并通过图论拓扑审计保证巷道/裂缝 **0 漂浮段连通**，配套 **37 个自动化单元测试套件**与 Playwright UI 回归脚本。

### 5. 🧩 零依赖静态演示与全栈平滑扩展
默认运行在纯前端 Mock 模式，零后端依赖即可完整体验 3D 态势、法规检索、AI 巡检与数据导出，支持通过 GitHub Pages 一键发布在线演示，同时提供桌面指挥舱与移动端双端适配；配置环境变量后即可无缝切换至 Live 模式，对接 FastAPI、Open3D 点云管线与 YOLOv8 视觉推理后端。

---

## ✅ 实现成果

### 界面预览

#### 1. 态势总览（3D 数字孪生主控舱）

> 左侧浮动 HUD 展示矿井状态总览、2.5h 瓦斯与温度趋势、实时告警动态；中央为可自由旋转缩放的三维巷道/裂缝数字孪生场景与底部工具坞（图层控制、测量工具、物理真值、任务回放、全景复位、刷新监控、应急模拟）；右侧展示机器人集群状态、设备分类环图与探测覆盖摘要。

![态势总览 — 3D 数字孪生主控舱](./docs/images/overview.png)

#### 2. 核心工作台视图

| 设备管理（机器人集群 & 监控节点） | AI 智能巡检指挥舱 |
| :---: | :---: |
| ![设备管理](./docs/images/devices.png) | ![AI 智能巡检指挥舱](./docs/images/ai-patrol.png) |
| 支持按编号搜索与状态筛选（在线 / 低电量 / 故障 / 离线），实时查看电量、CH₄ 读数与 Mesh 组网状态，并可**一键 3D 定位**。 | 集成多模型 LLM 接入、私有条例知识库检索与快捷巡检指令，联动 3D 标记定位，配套 **AI 操作审计与一键撤销** 面板。 |

#### 3. 安全态势与证据链中心

> 集中管理告警分级处置（支持 3D 定位与单条/全部确认）、多角色工作台（管理 / 安全 / 数据 / 时间线），以及 **五级可信边界** 与任务交付状态追踪。

![安全态势与证据链](./docs/images/safety.png)

---

### 已落地的核心功能模块

#### 🧊 三维数字孪生与空间测量
- **多图层场景渲染**：融合地下巷道拓扑、裂缝网络、岩体结构、机器人标记、监控点位、POI 兴趣点、3D 告警点位叠加层与瓦斯热力层，支持按需显隐切换。
- **工业级点云与热力可视化**：集成 **Potree 1.8** 八叉树 LOD 点云浏览能力，并通过 Three.js 自定义 Shader 实现 CH₄ 等空间浓度场可视化。
- **专业空间测量工具**：内置**剖面线**、**区域框选**、**文字标注**与**空间测距**四大工具，支持交互式吸附与场景联动。
- **任务回放与应急模拟**：支持历史任务回放控制、视角全景复位与应急演练模拟。

#### 🤖 多机器人集群与监控协同
- **多构型集群态势**：支持蛇形、履带、轮式、攀爬、空中、蛛形等机器人构型分类统计与在线/低电/故障/离线/维护状态监控。
- **Mesh 组网监测**：实时追踪集群平均电量与 Mesh 连通率，联动固定监控节点列表进行统一调度。
- **双向空间联动**：从设备列表一键飞向 3D 场景中的对应机器人或监控器并高亮覆盖范围；点击场景节点即可展开详情面板。

#### 🧠 AI 智能巡检与法规处置
- **多模型 LLM 兼容**：原生预设 **DeepSeek**、**OpenAI**、**通义千问（Qwen）** 及自定义 OpenAI 兼容端点，支持无密钥的内置 Mock 演示模式。
- **快捷巡检与规程检索**：内置巷道概览、CH₄/CO 巡检、最危险点定位、通风盲区、O₂ 复核与温度分析等快捷指令，自动检索 397 条官方条例知识库并附带条款/页码溯源。
- **视觉风险上下文联动**：结合监控识别出的 11 类井下目标，自动关联违规特征、对应风险等级与合规处置建议。

#### 🛡 安全态势、多角色工作台与移动端适配
- **告警分级与闭环**：支持全部 / 危险 / 预警 / 提示筛选，单条确认或批量确认，点击 `3D 定位` 直达风险点。
- **四视角角色工作台**：面向**管理、安全、数据、时间线**四类角色展示高优先级风险、活跃发现、设备在线率与交付就绪度。
- **双端适配与双语支持**：内置 `zh-CN` / `en-US` 国际化词典；提供桌面指挥舱与经过触控优化的移动端独立指挥舱（设备 / 风险 / 应急分栏标签页）。

#### 📦 标准化数据导出中心
系统定位为数据采集与指挥看盘工具，内置**导出前合规预检**与导出历史记录，支持四大工业标准格式一键导出，无缝衔接下游测绘、建模与管理软件：

| 导出格式 | 遵循标准 | 目标用户 / 下游软件 |
| :--- | :--- | :--- |
| **PDF** | ISO 32000-1 | 管理层、安监部门、项目汇报（通用 PDF 阅读器） |
| **LAS 1.4** | ASPRS LAS 1.4-R15 | 测绘工程师（Trimble Business Center、AutoCAD Civil 3D、CloudCompare、ArcGIS Pro） |
| **OBJ + MTL** | Wavefront OBJ Spec | 三维建模与打印（Blender、3ds Max、AutoCAD、Cura） |
| **CSV** | RFC 4180 (UTF-8 BOM) | 矿企 IT / 自动化（Excel、WPS、SCADA、ERP、pandas） |

#### ⚙ 可选后端：点云处理与视觉推理
- **FastAPI 数据服务**：实现与 [API_CONTRACT.md](./API_CONTRACT.md) 一致的全部 REST 接口，支持从 Mock 平滑切换至 Live 模式。
- **Open3D 点云管线**：提供点云去噪、法线估计、ICP 配准、Poisson 重建、RANSAC 裂缝提取与 SLAM 适配处理。
- **独立监控目标检测服务**：基于 `ultralytics`（YOLOv8）与 `Mine.pt` 权重，支持单图/批量推理、结果缓存与模型预热。

---

## 🚀 快速开始

### 环境要求

- **Node.js** `18+`（推荐 LTS）与 `npm`
- **Python** `3.8+`（仅在启动真实后端、视觉推理服务或重建条例知识库时需要）

### 1. 前端启动（默认 Mock 模式，开箱即用）

```bash
# 安装前端依赖
npm install

# 启动开发服务器
npm run dev
# 访问: http://localhost:5173
```

常用工程命令：

```bash
npm run build        # 生产构建（输出到 dist/）
npm run build:check  # TypeScript 类型检查 + 生产构建
npm run preview      # 本地预览构建产物
npm run lint         # ESLint 代码检查
npm test             # 运行 37 个领域模型、数据一致性与工具单元测试套件
```

### 2. GitHub Pages 纯前端部署

项目默认运行在 **Mock 模式**，不依赖 Python、FastAPI 或推理服务，可直接作为静态演示站发布：

1. 将代码推送到 GitHub 仓库的 `main` 分支。
2. 在仓库 `Settings > Pages > Build and deployment` 中将 Source 设为 `GitHub Actions`。
3. 推送代码或在 `Actions > Deploy frontend demo to GitHub Pages` 中手动触发工作流。

### 3. 启动后端服务（可选）

```bash
cd backend
pip install -r requirements.txt

# 启动数据与点云处理服务（端口 8000）
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
# API 文档: http://localhost:8000/docs
```

如需启动独立监控目标检测服务（端口 `8010`）：

```bash
cd backend
export MINE_WEIGHTS_PATH=../approch/Mine.pt
uvicorn monitor_infer_service:app --host 0.0.0.0 --port 8010 --reload
```

### 4. 环境变量配置（切换 Live 模式 / 预置 AI）

在项目根目录创建 `.env.local`，按需配置：

```env
# 切换数据源模式: mock（默认） | live
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8000/api
VITE_MINE_API_BASE_URL=http://127.0.0.1:8010
VITE_WS_URL=ws://localhost:8080/ws

# 可选：预置 LLM API（也可直接在系统右上角「设置」弹窗中配置）
VITE_LLM_API_KEY=your_api_key
VITE_LLM_BASE_URL=https://api.deepseek.com
VITE_LLM_MODEL=deepseek-chat
```

> **说明**：当前后端未实现 `/api/ai/*` 与 `/ws`，AI 对话、快捷巡检与条例检索由前端 Mock 或直连兼容 OpenAI 格式的 LLM 接口完成；WebSocket 为预留接口。

---

## 📁 项目结构

```text
UMIS/
├── public/                 # 品牌 Logo（brand-logo.png / logo-icon.png）、Potree 静态资源、3D 模型
├── src/
│   ├── api/                # 统一数据请求层（Mock/Live 切换、normalizers、LLM 工具定义与调用）
│   ├── components/
│   │   ├── chat/           # AI 巡检对话、条例处置卡片与快捷指令组件
│   │   ├── control-panel/  # 裂缝/监控详情、机器人列表、角色工作台、审计撤销与传感器趋势
│   │   ├── dashboard/      # 态势总览 HUD、设备/安全工作台、应急模拟、移动端布局（MobileLayout）
│   │   ├── findings/       # 风险发现列表、覆盖率摘要、五级可信边界组件
│   │   ├── layout/         # 顶栏导航、导出中心 ExportHub、设置弹窗、启动过渡页
│   │   ├── onboarding/     # 新手引导流程
│   │   ├── scene/          # Three.js / R3F 场景、PotreeViewer、热力图、告警点位叠加与测量工具
│   │   └── ui/             # 基于 Radix UI 的基础界面组件
│   ├── data/               # Mock 数据、拓扑生成器与官方条例知识库（mineRegulationKB.json）
│   ├── domain/             # 单一真源底座、条例检索引擎、11 类视觉风险映射、可信边界与权限策略
│   ├── hooks/              # 业务数据与状态 Hooks
│   ├── lib/                # 色彩标准、LAS/OBJ/CSV/PDF 导出、拾取算法与 LLM 设置
│   └── store/              # Zustand 全局状态管理
├── backend/
│   ├── main.py             # FastAPI 数据提供与点云处理入口
│   ├── monitor_infer_service.py  # 独立 Mine.pt 视觉推理服务
│   └── processors/         # Open3D 点云处理、SLAM 适配与数据提供器
├── docs/                   # 产品标准索引、架构设计、竞品分析、原始条例台账与 README 截图资源
├── scripts/                # 条例知识库构建脚本（build_regulation_kb.py）、测试运行器与 UI 回归脚本
├── API_CONTRACT.md         # 前后端数据接口契约
└── LICENSE                 # MIT 开源许可证
```

---

## 📚 工程规范与文档

项目采用统一标准索引管理，详见 [docs/README.md](./docs/README.md)：

| 规范文档 | 说明 | 对应代码真源 |
| :--- | :--- | :--- |
| [docs/COLOR_STANDARD.md](./docs/COLOR_STANDARD.md) | 3D 渲染色彩标准（身份色 / 数据色 / 状态色 / 交互色） | `src/lib/sceneColors.ts` |
| [docs/EXPORT_STANDARD.md](./docs/EXPORT_STANDARD.md) | 数据导出合规标准（PDF / LAS 1.4 / OBJ+MTL / CSV） | `src/lib/export*.ts`, `pdfExport.ts` |
| [API_CONTRACT.md](./API_CONTRACT.md) | 前后端 REST 接口对接契约 | `src/api/` |
| [docs/AI_PROMPT_STANDARD.md](./docs/AI_PROMPT_STANDARD.md) | AI Prompt 通用规则与防幻觉规范 | `src/api/aiApi.ts` |
| [docs/SCENE_PACK_STANDARD.md](./docs/SCENE_PACK_STANDARD.md) | 场景包与定制展示接入规范 | `src/lib/sceneSemantics.ts`, `src/domain/sceneDataset.ts` |
| [backend/README.md](./backend/README.md) | 后端接口与点云处理管线说明 | `backend/` |

---

## ⚠ 合规声明

> 本系统基于受限条件感知融合，所有 3D 建模、插值渲染与参数预测结果仅作工程分析与指挥参考，**严禁作为井下作业的唯一安全决策依据**。涉及 AI 推断的结论必须结合现场实测或人工复核后方可执行。

## 📄 许可证

本项目基于 [MIT License](./LICENSE) 开源。
