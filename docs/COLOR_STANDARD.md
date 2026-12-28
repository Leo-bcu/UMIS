# 3D 数字孪生渲染色彩标准

> **文档级别**：强制规范（Mandatory）  
> **适用范围**：本项目所有 3D 场景渲染组件  
> **代码实现**：`src/lib/sceneColors.ts`（唯一真源 Single Source of Truth）  
> **最后更新**：2026-06-13

---

## 一、总则

1. **所有 3D 渲染颜色必须引用 `src/lib/sceneColors.ts` 中的常量**，禁止在组件中硬编码十六进制色值。
2. 本标准基于以下工业/国家标准：
   - DZ/T 0179-2025 — 地质图用色标准（国标）
   - GB/T 958-2015 — 区域地质图图例
   - Turbo Colormap — 科学可视化通用数据色图
3. 色彩分为四大体系：**结构身份色**、**科学数据色**、**状态色**、**交互色**。

---

## 二、场景着色映射

| 模拟数据 | 场景 | 结构色来源 | 裂缝渲染 | 岩体渲染 |
|---------|------|-----------|---------|---------|
| 煤矿瓦斯裂缝 | coal | `GEO_IDENTITY` | `FractureSurface` (vertexColors) | `GEO_IDENTITY.sedimentary` |

---

## 三、四大色彩体系

### 3.1 状态色 `STATUS` — 红绿灯（全局统一）

| 常量 | 色值 | 含义 |
|------|------|------|
| `STATUS.danger` | `#FF2222` 红 | 超阈值/紧急 |
| `STATUS.warning` | `#FF8844` 橙 | 接近阈值 |
| `STATUS.caution` | `#FFAA00` 黄 | 提示 |
| `STATUS.safe` | `#44DD88` 绿 | 正常/安全 |

### 3.2 交互色 `INTERACTION` — 黄色高亮（全局统一）

| 常量 | 色值 | 含义 |
|------|------|------|
| `INTERACTION.selected` | `#FFE600` | 选中 |
| `INTERACTION.hover` | `#FFCC00` | 悬停 |
| `INTERACTION.highlight` | `#FFE600` | 区域高亮 |

### 3.3 机器人状态色 `ROBOT_STATUS`

| 常量 | 色值 | 含义 |
|------|------|------|
| `ROBOT_STATUS.online` | `#00FF66` 绿 | 在线 |
| `ROBOT_STATUS.offline` | `#444444` 灰 | 离线 |
| `ROBOT_STATUS.low_battery` | `#FFA500` 橙 | 低电量 |
| `ROBOT_STATUS.error` | `#FF3333` 红 | 故障 |
| `ROBOT_STATUS.maintenance` | `#4DA6FF` 蓝 | 维护中 |

### 3.4 地质身份色 `GEO_IDENTITY`（DZ/T 0179 + GB/T 958）

| 常量 | 色值 | 含义 |
|------|------|------|
| `GEO_IDENTITY.sedimentary` | `#6B5635` | 沉积岩（砂岩/泥岩） |
| `GEO_IDENTITY.sedimentaryLight` | `#7D6645` | 沉积岩浅层 |
| `GEO_IDENTITY.igneous` | `#8B5C42` | 火成岩（花岗岩/玄武岩） |
| `GEO_IDENTITY.metamorphic` | `#5A6B5A` | 变质岩 |
| `GEO_IDENTITY.deepRock` | `#3A3028` | 深部岩体 |
| `GEO_IDENTITY.basement` | `#2A2218` | 基岩/基底 |
| `GEO_IDENTITY.fault` | `#8B2020` | 断层/裂缝 |
| `GEO_IDENTITY.vein` | `#8B7355` | 矿脉 |

### 3.5 科学数据色 — Turbo Colormap `valueToColor()`

```
低值 → 蓝(#1199E6) → 青(#11CC99) → 绿(#44DD66) → 黄(#FFDD33) → 红(#FF2211) ← 高值
```

- 超阈值区域强制偏移为红橙警告色
- 所有场景的传感器数据着色统一使用此函数
- 每个场景通过 `getSensorMetric()` 定义各自的 value/min/max/threshold

---

## 四、入口标记色 `ENTRANCE`

| 常量 | 色值 | 场景 |
|------|------|------|
| `ENTRANCE.fracture` | `#FFE600` 黄 | 裂缝入口 |

---

## 五、编码规范

1. **禁止**在 `.tsx` 组件中出现硬编码十六进制颜色（如 `color="#3A3028"`）
2. 所有颜色必须从 `src/lib/sceneColors.ts` 导入常量
3. 新增场景或新结构体时，必须先在 `sceneColors.ts` 中定义对应身份色
4. PR Review 时检查项：搜索 `#[0-9A-Fa-f]{6}` 确认无违规硬编码
