<div align="center">

<h1><img src="./public/logo-icon.png" alt="矿安智盾" width="38" height="38" align="absmiddle" />&nbsp;&nbsp;智慧矿山安全监测系统</h1>

**Smart Mine Safety Command Center · 矿安智盾**

面向煤矿地下巷道裂缝、瓦斯积聚与多机器人协同探测的数字孪生指挥平台

[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.184-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Open3D](https://img.shields.io/badge/Open3D-0.18-00A4EF?style=flat-square)](https://www.open3d.org/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

[开发背景](#-开发背景) · [界面预览](#-界面预览) · [核心功能](#-核心功能) · [技术栈与架构](#-技术栈与架构) · [快速开始](#-快速开始) · [项目结构](#-项目结构) · [规范文档](#-工程规范与文档)

</div>

---

## 🎯 开发背景

煤矿井下地质环境复杂、受限空间狭小、通信与照明条件极差，传统人工巡检与单点传感器监控面临四大突出痛点：

- **地下空间感知盲区大**：巷道顶板裂缝扩展与瓦斯（CH₄）/一氧化碳（CO）/硫化氢（H₂S）局部积聚难以在二维报表或分散监控屏上直观呈现。
- **多源异构数据割裂**：机器人集群位置与电量、固定监控点位、点云扫描数据、趋势曲线与告警信息缺乏统一的空间坐标系与联动入口。
- **AI 决策可信边界模糊**：传统大屏往往将算法推断与实测数据混为一谈，缺少“实测 / 插值 / AI 推断 / 未探明 / 人工复核”的证据链标识与操作审计。
- **交付格式难以对接工程软件**：测绘、建模与安监汇报需要直接导出符合行业标准的点云、网格、表格与 PDF 报告，而非仅停留在网页截图层面。

**智慧矿山安全监测系统（矿安智盾）** 围绕上述痛点构建了一套 **深蓝指挥舱风格的三维数字孪生平台**：通过 Three.js + Potree 点云引擎统一承载井下空间拓扑与机器人集群态势，结合可信边界管理、AI 巡检辅助与标准化数据导出，为矿山工程与安全团队提供从**感知 → 分析 → 复核 → 交付**的闭环工作台。

---

## 🖥 界面预览

### 1. 态势总览（3D 数字孪生主控舱）

> 左侧浮动 HUD 展示矿井状态总览、2.5h 瓦斯与温度趋势、实时告警动态；中央为可自由旋转缩放的三维巷道/裂缝数字孪生场景与底部工具坞（图层控制、测量工具、物理真值、任务回放、全景复位、刷新监控、应急模拟）；右侧展示机器人集群状态、设备分类环图与探测覆盖摘要。

![态势总览 — 3D 数字孪生主控舱](./docs/images/overview.png)

### 2. 工作台视图

| 设备管理（机器人集群 & 监控节点） | AI 智能巡检指挥舱 |
| :---: | :---: |
| ![设备管理](./docs/images/devices.png) | ![AI 智能巡检指挥舱](./docs/images/ai-patrol.png) |
| 支持按编号搜索与状态筛选（在线 / 低电量 / 故障 / 离线），实时查看电量、CH₄ 读数与 Mesh 组网状态，并可**一键 3D 定位**。 | 集成多模型 LLM 接入与快捷巡检指令（巷道概览、CH₄ 巡检、CO 巡检、找出最危险的点、通风盲区等），配套 **AI 操作审计与撤销** 面板。 |

### 3. 安全态势与证据链中心

> 集中管理告警分级处置（支持 3D 定位与确认/全部确认）、多角色工作台（管理 / 安全 / 数据 / 时间线），以及 **五级可信边界**（实测 / 插值 / AI 推断 / 未探明 / 人工确认）与任务交付状态追踪。

![安全态势与证据链](./docs/images/safety.png)

---

## ✨ 核心功能

### 🧊 三维数字孪生与空间分析
- **多图层场景渲染**：融合地下巷道拓扑、裂缝网络、岩体结构、机器人标记、监控点位、POI 兴趣点与瓦斯热力层，支持按需显隐切换。
- **工业级点云与热力可视化**：集成 **Potree 1.8** 八叉树 LOD 点云浏览能力，并通过 Three.js 自定义 Shader 实现 CH₄ 等空间浓度场可视化（遵循 turbo colormap 色彩标准）。
- **专业空间测量工具**：内置**剖面线**、**区域框选**、**文字标注**与**空间测距**四大工具，支持交互式吸附与场景联动。
- **任务回放与应急模拟**：支持历史任务回放控制、视角全景复位，以及应急演练弹窗演示。

### 🤖 机器人集群与监控管理
- **多构型集群态势**：支持蛇形、履带、轮式、攀爬、空中、蛛形等机器人构型分类统计与在线/低电/故障/离线/维护状态监控。
- **Mesh 组网监测**：实时追踪集群平均电量与 Mesh 连通率，联动固定监控节点列表进行统一调度。
- **双向空间联动**：从设备列表一键飞向 3D 场景中的对应机器人或监控器并高亮覆盖范围；点击场景节点即可展开详情面板。

### 🧠 AI 智能巡检与可信边界
- **多模型 LLM 兼容**：原生预设 **DeepSeek**、**OpenAI**、**通义千问（Qwen）** 及自定义 OpenAI 兼容端点，支持无 Key 的内置 Mock 演示模式。
- **快捷巡检指令与审计**：内置巷道概览、CH₄/CO 巡检、最危险点定位、通风盲区、O₂ 复核与温度分析等快捷指令，所有 AI 变更均记录于操作审计与撤销面板。
- **防幻觉与可信边界规范**：严格区分**实测 / 插值 / AI 推断 / 未探明 / 人工确认**五类证据来源，AI 推断不得直接作为安全结论。

### 🛡 安全态势与角色工作台
- **告警分级与闭环**：支持全部 / 危险 / 预警 / 提示筛选，单条确认或批量确认，点击 `3D 定位` 直达风险点。
- **四视角角色工作台**：面向**管理、安全、数据、时间线**四类角色展示高优先级风险、活跃发现、设备在线率与交付就绪度。
- **中英文双语与响应式**：内置 `zh-CN` / `en-US` 国际化词典，提供桌面指挥舱与移动端适配布局（`MobileLayout`）。

### 📦 标准化数据导出中心（Export Hub）
系统定位为数据采集与看盘工具，支持四大工业标准格式一键导出，无缝衔接下游测绘、建模与管理软件：

| 导出格式 | 遵循标准 | 目标用户 / 下游软件 |
| :--- | :--- | :--- |
| **PDF** | ISO 32000-1 | 管理层、安监部门、项目汇报（通用 PDF 阅读器） |
| **LAS 1.4** | ASPRS LAS 1.4-R15 | 测绘工程师（Trimble Business Center、AutoCAD Civil 3D、CloudCompare、ArcGIS Pro） |
| **OBJ + MTL** | Wavefront OBJ Spec | 三维建模与打印（Blender、3ds Max、AutoCAD、Cura） |
| **CSV** | RFC 4180 (UTF-8 BOM) | 矿企 IT / 自动化（Excel、WPS、SCADA、ERP、pandas） |

### ⚙ 可选后端：点云处理与视觉推理
- **FastAPI 数据服务**：实现与 [API_CONTRACT.md](./API_CONTRACT.md) 一致的全部 REST 接口，支持从 Mock 平滑切换至 Live 模式。
- **Open3D 点云管线**：提供点云去噪、法线估计、ICP 配准、Poisson 重建、RANSAC 裂缝提取与 SLAM 适配处理。
- **独立监控目标检测服务**：基于 `ultralytics`（YOLOv8）与 `Mine.pt` 权重，支持单图/批量推理、结果缓存与模型预热。

---

## 🏗 技术栈与架构

```mermaid
flowchart LR
    subgraph Client["前端指挥舱 (React 18 + TypeScript + Vite)"]
        UI["HUD / 工作台 / Radix UI + Tailwind"]
        State["Zustand 状态管理 + Zod 校验"]
        Engine3D["Three.js + R3F + Drei + Potree 1.8"]
        Export["Export Hub (PDF / LAS 1.4 / OBJ+MTL / CSV)"]
        API["src/api 统一数据层 (Mock / Live)"]
    end

    subgraph Backend["可选后端服务 (Python)"]
        FastAPI["FastAPI 数据与点云服务 (:8000)"]
        Open3D["Open3D / NumPy / SciPy / scikit-learn"]
        YOLO["Mine.pt 视觉推理服务 (:8010)"]
    end

    LLM["LLM API (DeepSeek / OpenAI / Qwen / Custom)"]

    UI --> State
    UI --> Engine3D
    UI --> Export
    State --> API
    API -->|VITE_API_MODE=live| FastAPI
    FastAPI --> Open3D
    API -->|VITE_MINE_API_BASE_URL| YOLO
    API --> LLM
```

| 层级 | 核心技术与版本 | 主要用途 |
| :--- | :--- | :--- |
| **前端框架** | React `18.3` · TypeScript `5.6` · Vite `5.4` | 组件化 UI 与工程化构建 |
| **三维渲染** | Three.js `0.184` · React Three Fiber `8.17` · Drei `9.114` | 3D 场景图、相机漫游、交互拾取与光照渲染 |
| **点云引擎** | Potree `1.8`（八叉树 LOD） | 大规模点云流式加载与多级细节渲染 |
| **热力图与噪声** | 自定义 GLSL Shader · `simplex-noise` | 瓦斯浓度空间场插值可视化与地质纹理生成 |
| **UI 与样式** | Radix UI · Tailwind CSS `3.4` · Lucide React | 无障碍基础组件、深蓝 HUD 主题与图标系统 |
| **状态与校验** | Zustand `5.0` · Zod `4.4` | 全局状态管理与运行时数据契约校验 |
| **文档与导出** | jsPDF `4.2` · `react-markdown` · `remark-gfm` | PDF 报告生成、AI Markdown 渲染、LAS/OBJ/CSV 导出 |
| **后端服务** | FastAPI `0.115` · Uvicorn `0.30` · Pydantic `2.9` | REST API 服务、静态资源托管与数据校验 |
| **点云处理** | Open3D `0.18` · NumPy `1.26` · SciPy `1.13` · scikit-learn `1.5` · laspy `2.5` | 去噪、ICP 配准、Poisson 重建、RANSAC 裂缝提取 |
| **视觉推理** | Ultralytics `8.3` · OpenCV `4.10` | 监控画面目标检测推理服务（`Mine.pt`） |
| **通信协议** | HTTP REST（默认 Mock，可切 Live）· WebSocket（预留） | 态势数据拉取、推理调用与未来实时推送 |

---

## 🚀 快速开始

### 环境要求

- **Node.js** `18+`（推荐 LTS）与 `npm`
- **Python** `3.8+`（仅在启动真实后端或视觉推理服务时需要）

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
npm test             # 运行领域模型与工具单元测试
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

> **说明**：当前后端未实现 `/api/ai/*` 与 `/ws`，AI 对话与快捷指令由前端 Mock 或直连兼容 OpenAI 格式的 LLM 接口完成；WebSocket 为预留接口。

---

## 📁 项目结构

```text
UMIS-main/
├── public/                 # 品牌 Logo（brand-logo.png / logo-icon.png）、Potree 静态资源、3D 模型
├── src/
│   ├── api/                # 统一数据请求层（Mock/Live 切换、normalizers、LLM 工具）
│   ├── components/
│   │   ├── chat/           # AI 巡检对话与快捷指令组件
│   │   ├── control-panel/  # 裂缝/监控详情、机器人列表、角色工作台、审计与趋势
│   │   ├── dashboard/      # 态势总览 HUD、设备/安全工作台、应急模拟、移动端布局
│   │   ├── findings/       # 风险发现列表、覆盖率摘要、五级可信边界组件
│   │   ├── layout/         # 顶栏导航、导出中心 ExportHub、设置弹窗、启动过渡页
│   │   ├── onboarding/     # 新手引导流程
│   │   ├── scene/          # Three.js / R3F 场景、PotreeViewer、热力图、测量工具
│   │   └── ui/             # 基于 Radix UI 的基础界面组件
│   ├── data/               # Mock 数据与拓扑生成器（仅通过 src/api 调用）
│   ├── domain/             # 业务规则、可信边界、权限控制、场景指标与国际化词典
│   ├── hooks/              # 业务数据与状态 Hooks
│   ├── lib/                # 色彩标准、LAS/OBJ/CSV/PDF 导出、拾取算法与 LLM 设置
│   └── store/              # Zustand 全局状态管理
├── backend/
│   ├── main.py             # FastAPI 数据提供与点云处理入口
│   ├── monitor_infer_service.py  # 独立 Mine.pt 视觉推理服务
│   └── processors/         # Open3D 点云处理、SLAM 适配与数据提供器
├── docs/                   # 产品标准、架构设计、竞品分析与 README 截图资源
├── scripts/                # 单元测试运行器、连通性检查与 Playwright UI 回归脚本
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
