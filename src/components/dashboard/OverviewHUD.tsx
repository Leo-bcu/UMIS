import { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronRight,
  Cpu,
  Gauge,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useSceneStats } from '../../hooks/useSceneStats';
import { useSensorTrend } from '../../hooks/useSensorTrend';
import { useAlerts } from '../../hooks/useAlerts';
import { useAllRobots, useMonitorStats, useRobotStats } from '../../hooks/useRobots';
import { useSceneStore } from '../../store/useSceneStore';
import { buildSceneMetricSummary } from '../../domain/sceneMetricSummary';
import { summarizeExplorationCoverage } from '../../domain/findingCoverage';
import { localizeAlertCopy } from '../../lib/alertLocale';
import { isMockMode } from '../../api/config';
import { EMERGENCY_SCENARIOS } from './MockEmergencyOverlay';

const MODEL_META: Record<string, { zh: string; en: string; color: string }> = {
  snake: { zh: '蛇形', en: 'Snake', color: '#00D4FF' },
  tracked: { zh: '履带', en: 'Tracked', color: '#10E896' },
  wheeled: { zh: '轮式', en: 'Wheeled', color: '#3B82F6' },
  climbing: { zh: '攀爬', en: 'Climbing', color: '#FFAE33' },
  aerial: { zh: '空中', en: 'Aerial', color: '#A78BFA' },
  spider: { zh: '蛛形', en: 'Spider', color: '#FF6B6B' },
};

/** 左侧 3 个浮动 HUD 面板：矿井状态 / 瓦斯与温度趋势 / 实时告警 */
export function OverviewLeftHUD() {
  return (
    <div className="flex flex-col gap-3 h-full min-h-0 overflow-hidden">
      <MineStatusCard />
      <GasTrendCard />
      <LiveAlertCard />
    </div>
  );
}

/** 右侧 3 个浮动 HUD 面板：机器人集群 / 设备分类环图 / 探测覆盖摘要 */
export function OverviewRightHUD() {
  return (
    <div className="flex flex-col gap-3 h-full min-h-0 overflow-hidden">
      <RobotFleetStatusCard />
      <DeviceDonutCard />
      <CoverageRiskCard />
    </div>
  );
}

/* ===================================================================
 * 左 1：矿井状态总览
 * =================================================================== */
function MineStatusCard() {
  const { data: stats } = useSceneStats();
  const scenario = useSceneStore((s) => s.scenario);
  const locale = useSceneStore((s) => s.locale);
  const gasThreshold = useSceneStore((s) => s.gasThreshold);
  const fractures = useSceneStore((s) => s.fractures);

  const summary = useMemo(
    () => buildSceneMetricSummary(fractures, scenario, gasThreshold),
    [fractures, scenario, gasThreshold]
  );

  const totalNodes = summary.totalNodes || stats?.totalNodes || 0;
  const avgConf = stats?.avgConf ?? 0;

  return (
    <section className="hud-panel flex-shrink-0">
      <div className="hud-panel-title">
        <Gauge className="w-3.5 h-3.5 text-[#00D4FF]" />
        <span>{locale === 'zh-CN' ? '矿井状态总览' : 'Mine Status'}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-[9px] font-mono font-normal text-[#10E896]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10E896] animate-pulse" />
          {isMockMode ? 'MOCK' : 'LIVE'}
        </span>
      </div>

      <div className="p-2.5 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <KpiTile
            label={locale === 'zh-CN' ? '监测节点' : 'Nodes'}
            value={totalNodes.toLocaleString()}
            color="#00D4FF"
          />
          <KpiTile
            label={locale === 'zh-CN' ? '平均 CH₄' : 'Avg CH₄'}
            value={`${summary.avgPrimary}%`}
            color={summary.avgPrimary >= gasThreshold ? '#FF4D4F' : '#10E896'}
          />
          <KpiTile
            label={locale === 'zh-CN' ? '平均温度' : 'Avg Temp'}
            value={`${summary.avgTemperature}°C`}
            color="#FFAE33"
          />
          <KpiTile
            label={locale === 'zh-CN' ? '超限测点' : 'Over Limit'}
            value={String(summary.overThreshold)}
            color={summary.overThreshold > 0 ? '#FF4D4F' : '#10E896'}
          />
        </div>

        {/* 数据置信度进度条 */}
        <div>
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="text-[#8BB3D6]">
              {locale === 'zh-CN' ? '数据置信度' : 'Data Confidence'}
            </span>
            <span className="font-mono text-[#00D4FF] font-semibold tabular-nums">{avgConf}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#0A2546] overflow-hidden border border-[#00D4FF]/20">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0088FF] via-[#00D4FF] to-[#10E896] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, avgConf))}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function KpiTile({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg bg-[#051B38]/60 px-3 py-2.5 flex flex-col">
      <span className="text-[11px] text-[#8CB8DE] tracking-wide">{label}</span>
      <span
        className="mt-1 text-[19px] font-mono font-bold tabular-nums leading-tight"
        style={{ color, textShadow: `0 0 12px ${color}44` }}
      >
        {value}
      </span>
    </div>
  );
}

/* ===================================================================
 * 左 2：瓦斯与温度趋势（发光面积曲线图）
 * =================================================================== */
function GasTrendCard() {
  const { data: trend } = useSensorTrend('2.5h');
  const locale = useSceneStore((s) => s.locale);

  const ch4Series = trend?.ch4 ?? [];
  const tempSeries = trend?.temperature ?? [];

  const latestCh4 = ch4Series.length ? ch4Series[ch4Series.length - 1] : 0;
  const latestTemp = tempSeries.length ? tempSeries[tempSeries.length - 1] : 0;

  return (
    <section className="hud-panel flex-1 min-h-[150px] flex flex-col">
      <div className="hud-panel-title">
        <TrendingUp className="w-3.5 h-3.5 text-[#00D4FF]" />
        <span>{locale === 'zh-CN' ? '瓦斯与温度趋势' : 'Gas & Temp Trend'}</span>
        <span className="ml-auto text-[9px] font-mono text-[#7DA9CF]">2.5h</span>
      </div>

      <div className="p-2.5 flex-1 flex flex-col min-h-0">
        <div className="flex items-center gap-3 text-[10px] mb-1.5">
          <span className="inline-flex items-center gap-1 text-[#00D4FF] font-mono">
            <span className="w-2 h-0.5 bg-[#00D4FF] rounded" />
            CH₄ {latestCh4.toFixed(2)}%
          </span>
          <span className="inline-flex items-center gap-1 text-[#FFAE33] font-mono">
            <span className="w-2 h-0.5 bg-[#FFAE33] rounded" />
            T {latestTemp.toFixed(1)}°C
          </span>
        </div>

        <div className="flex-1 min-h-[90px] w-full">
          {ch4Series.length > 1 ? (
            <DualAreaChart primary={ch4Series} secondary={tempSeries} />
          ) : (
            <div className="h-full flex items-center justify-center text-[10px] text-[#567A9E]">
              {locale === 'zh-CN' ? '采集趋势数据中...' : 'Loading trend...'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function DualAreaChart({ primary, secondary }: { primary: number[]; secondary: number[] }) {
  const W = 260;
  const H = 96;
  const padY = 8;

  const toPath = (values: number[]) => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => {
      const x = (i / (values.length - 1)) * W;
      const y = H - padY - ((v - min) / span) * (H - padY * 2);
      return [x, y] as const;
    });
    const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const area = `${line} L${W},${H} L0,${H} Z`;
    return { line, area };
  };

  const p = toPath(primary);
  const s = toPath(secondary);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full">
      <defs>
        <linearGradient id="hudCh4Grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00D4FF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#00D4FF" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="hudTempGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFAE33" stopOpacity="0.30" />
          <stop offset="100%" stopColor="#FFAE33" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* 水平网格 */}
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1="0"
          x2={W}
          y1={H * ratio}
          y2={H * ratio}
          stroke="rgba(0, 212, 255, 0.12)"
          strokeDasharray="3 3"
        />
      ))}

      <path d={s.area} fill="url(#hudTempGrad)" />
      <path d={s.line} fill="none" stroke="#FFAE33" strokeWidth="1.5" opacity="0.85" />

      <path d={p.area} fill="url(#hudCh4Grad)" />
      <path d={p.line} fill="none" stroke="#00D4FF" strokeWidth="2" />
    </svg>
  );
}

/* ===================================================================
 * 左 3：实时告警动态（点击飞越定位）
 * =================================================================== */
function LiveAlertCard() {
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const locale = useSceneStore((s) => s.locale);
  const acknowledgedAlertIds = useSceneStore((s) => s.acknowledgedAlertIds);
  const flyTo = useSceneStore((s) => s.flyTo);
  const highlightWithTimer = useSceneStore((s) => s.highlightWithTimer);
  const setSelectedAlertId = useSceneStore((s) => s.setSelectedAlertId);
  const setFocusedAlert = useSceneStore((s) => s.setFocusedAlert);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);
  const mockEmergency = useSceneStore((s) => s.mockEmergency);
  const { data: alerts } = useAlerts(dataSource, scenario);
  const emergencyInfo = mockEmergency === 'none' ? null : EMERGENCY_SCENARIOS[mockEmergency];

  const visibleAlerts = useMemo(() => {
    const list = alerts ?? [];
    const sorted = [...list].sort((a, b) => {
      const rank = { danger: 0, warning: 1, info: 2 };
      const ra = acknowledgedAlertIds.includes(a.id) ? 3 : rank[a.level];
      const rb = acknowledgedAlertIds.includes(b.id) ? 3 : rank[b.level];
      return ra - rb || b.timestamp - a.timestamp;
    });
    return sorted.slice(0, 4);
  }, [alerts, acknowledgedAlertIds]);

  const unackCount = useMemo(
    () => (alerts ?? []).filter((a) => !acknowledgedAlertIds.includes(a.id) && a.level !== 'info').length,
    [alerts, acknowledgedAlertIds]
  );

  return (
    <section className="hud-panel flex-1 min-h-[155px] flex flex-col">
      <div className="hud-panel-title">
        <AlertTriangle className="w-3.5 h-3.5 text-[#FFAE33]" />
        <span>{locale === 'zh-CN' ? '实时告警动态' : 'Live Alerts'}</span>
        {unackCount > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-[#FF4D4F]/25 border border-[#FF4D4F]/50 text-[9px] font-mono text-[#FF8585]">
            {unackCount}
          </span>
        )}
        <button
          onClick={() => setActiveNav('safety')}
          className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-normal text-[#7CEBFF] hover:text-white"
        >
          {locale === 'zh-CN' ? '详情' : 'More'}
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="p-2 space-y-1.5 flex-1 overflow-y-auto min-h-0">
        {emergencyInfo && (
          <div
            className="w-full rounded-md px-2.5 py-2 animate-pulse"
            style={{
              background: `${emergencyInfo.color}24`,
              borderLeft: `3px solid ${emergencyInfo.color}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold text-white truncate">
                {locale === 'zh-CN' ? emergencyInfo.titleZh : emergencyInfo.titleEn}
              </span>
              <span className="text-[10px] font-mono font-bold shrink-0" style={{ color: emergencyInfo.color }}>
                SIM
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] text-[#FFD8D8] truncate">
              {locale === 'zh-CN' ? emergencyInfo.locationZh : emergencyInfo.locationEn}
            </p>
          </div>
        )}
        {visibleAlerts.map((alert) => {
          const localized = localizeAlertCopy(alert, locale, scenario);
          const isAck = acknowledgedAlertIds.includes(alert.id);
          const color =
            alert.level === 'danger' ? '#FF4D4F' : alert.level === 'warning' ? '#FFAE33' : '#00D4FF';

          return (
            <button
              key={alert.id}
              onClick={() => {
                setSelectedAlertId(alert.id);
                if (alert.position) {
                  setFocusedAlert(alert);
                  flyTo({ position: alert.position, region: alert.monitorId || alert.robotId || alert.id, zoom: 'close' });
                  highlightWithTimer(alert.position, 5, 4500);
                } else {
                  setActiveNav('safety');
                }
              }}
              className={`w-full text-left rounded-md px-2.5 py-2 transition-all hover:bg-[#0B305C]/70 ${
                isAck
                  ? 'bg-[#04172E]/40 opacity-60'
                  : 'bg-[#072347]/65'
              }`}
              style={{ borderLeft: `3px solid ${color}` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[#EDF6FF] truncate">
                  {localized.title}
                </span>
                <span className="text-[10px] font-mono shrink-0" style={{ color }}>
                  {alert.level === 'danger' ? 'CRITICAL' : alert.level === 'warning' ? 'WARN' : 'INFO'}
                </span>
              </div>
              <p className="mt-0.5 text-[10.5px] text-[#8CB8DE] truncate">{localized.description}</p>
            </button>
          );
        })}

        {visibleAlerts.length === 0 && (
          <div className="h-full flex items-center justify-center text-[10px] text-[#567A9E]">
            {locale === 'zh-CN' ? '暂无告警事件' : 'No active alerts'}
          </div>
        )}
      </div>
    </section>
  );
}

/* ===================================================================
 * 右 1：机器人集群状态（横向发光进度条，对齐参考图右上）
 * =================================================================== */
function RobotFleetStatusCard() {
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const locale = useSceneStore((s) => s.locale);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);
  const { data: stats } = useRobotStats(dataSource, scenario);

  const total = stats?.total || 1;
  const rows = [
    { label: locale === 'zh-CN' ? '在线设备' : 'Online', count: stats?.online ?? 0, color: '#10E896' },
    { label: locale === 'zh-CN' ? '低电预警' : 'Low Bat', count: stats?.lowBattery ?? 0, color: '#FFAE33' },
    { label: locale === 'zh-CN' ? '故障设备' : 'Error', count: stats?.error ?? 0, color: '#FF4D4F' },
    { label: locale === 'zh-CN' ? '离线 / 维护' : 'Off / Maint', count: (stats?.offline ?? 0) + (stats?.maintenance ?? 0), color: '#58A6FF' },
  ];

  const meshPct = stats ? Math.round((stats.meshConnected / total) * 100) : 0;

  return (
    <section className="hud-panel flex-shrink-0">
      <div className="hud-panel-title">
        <Bot className="w-3.5 h-3.5 text-[#10E896]" />
        <span>{locale === 'zh-CN' ? '机器人集群状态' : 'Robot Fleet'}</span>
        <button
          onClick={() => setActiveNav('devices')}
          className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-normal text-[#7CEBFF] hover:text-white"
        >
          {locale === 'zh-CN' ? '管理' : 'Manage'}
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="p-2.5 space-y-2">
        {rows.map((row) => {
          const pct = Math.round((row.count / total) * 100);
          return (
            <div key={row.label} className="flex items-center gap-2 text-[10px]">
              <span className="w-[62px] text-[#9CC7E8] shrink-0 truncate">{row.label}</span>
              <div className="flex-1 h-2 rounded-sm bg-[#061C38] overflow-hidden border border-[#00D4FF]/15">
                <div
                  className="h-full rounded-sm transition-all duration-500"
                  style={{
                    width: `${Math.max(row.count > 0 ? 4 : 0, pct)}%`,
                    background: `linear-gradient(90deg, ${row.color}66, ${row.color})`,
                    boxShadow: `0 0 8px ${row.color}66`,
                  }}
                />
              </div>
              <span className="w-[28px] text-right font-mono text-[#E8F4FF] tabular-nums">{row.count}</span>
              <span className="w-[30px] text-right font-mono text-[#7DA9CF] tabular-nums">{pct}%</span>
            </div>
          );
        })}

        <div className="pt-1.5 border-t border-[#00D4FF]/15 flex items-center justify-between text-[10px]">
          <span className="text-[#8BB3D6]">
            {locale === 'zh-CN' ? '平均电量' : 'Avg Bat'}{' '}
            <strong className="font-mono text-[#10E896]">{stats?.avgBattery ?? 0}%</strong>
          </span>
          <span className="text-[#8BB3D6]">
            Mesh <strong className="font-mono text-[#00D4FF]">{meshPct}%</strong>
          </span>
        </div>
      </div>
    </section>
  );
}

/* ===================================================================
 * 右 2：设备分类统计（发光环形图，对齐参考图右中）
 * =================================================================== */
function DeviceDonutCard() {
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const locale = useSceneStore((s) => s.locale);
  const { data: robots } = useAllRobots(dataSource, scenario);
  const { data: monitorStats } = useMonitorStats(dataSource, scenario);

  const segments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of robots ?? []) {
      counts.set(r.model, (counts.get(r.model) ?? 0) + 1);
    }
    const list = Array.from(counts.entries())
      .map(([model, count]) => ({
        key: model,
        label: MODEL_META[model]?.[locale === 'zh-CN' ? 'zh' : 'en'] ?? model,
        count,
        color: MODEL_META[model]?.color ?? '#00D4FF',
      }))
      .sort((a, b) => b.count - a.count);

    return list;
  }, [robots, locale]);

  const totalRobots = robots?.length ?? 0;
  const totalMonitors = monitorStats?.total ?? 0;
  const grandTotal = totalRobots + totalMonitors;

  // SVG 环形图参数
  const R = 34;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <section className="hud-panel flex-1 min-h-[155px] flex flex-col">
      <div className="hud-panel-title">
        <Cpu className="w-3.5 h-3.5 text-[#00D4FF]" />
        <span>{locale === 'zh-CN' ? '设备分类统计' : 'Device Stats'}</span>
        <span className="ml-auto text-[9px] font-mono text-[#7CEBFF]">
          {locale === 'zh-CN' ? `监控 ${totalMonitors}` : `CAM ${totalMonitors}`}
        </span>
      </div>

      <div className="p-2.5 flex-1 flex items-center gap-3 min-h-0">
        {/* 发光环形图 */}
        <div className="relative w-[96px] h-[96px] shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
            <circle cx="48" cy="48" r={R} fill="none" stroke="rgba(0, 212, 255, 0.12)" strokeWidth="10" />
            {segments.map((seg) => {
              const frac = totalRobots > 0 ? seg.count / totalRobots : 0;
              const len = Math.max(0, frac * C - 2);
              const dashOffset = -offset;
              offset += frac * C;
              return (
                <circle
                  key={seg.key}
                  cx="48"
                  cy="48"
                  r={R}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="10"
                  strokeDasharray={`${len} ${C}`}
                  strokeDashoffset={dashOffset}
                  style={{ filter: `drop-shadow(0 0 4px ${seg.color}66)` }}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[16px] font-mono font-bold text-white leading-none tabular-nums">
              {grandTotal}
            </span>
            <span className="text-[8px] text-[#7DA9CF] mt-0.5">
              {locale === 'zh-CN' ? '设备总数' : 'TOTAL'}
            </span>
          </div>
        </div>

        {/* 图例网格 */}
        <div className="flex-1 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[10px]">
          {segments.slice(0, 6).map((seg) => (
            <div key={seg.key} className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: seg.color }} />
              <span className="text-[#9CC7E8] truncate">{seg.label}</span>
              <span className="ml-auto font-mono text-[#E8F4FF] tabular-nums">{seg.count}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===================================================================
 * 右 3：探测覆盖与风险摘要（真实性边界核心特色）
 * =================================================================== */
function CoverageRiskCard() {
  const fractures = useSceneStore((s) => s.fractures);
  const findings = useSceneStore((s) => s.findings);
  const locale = useSceneStore((s) => s.locale);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);

  const summary = useMemo(
    () => summarizeExplorationCoverage(fractures, findings),
    [fractures, findings]
  );

  const measuredPct = Math.round(summary.measuredPct * 100);

  return (
    <section className="hud-panel flex-1 min-h-[145px] flex flex-col">
      <div className="hud-panel-title">
        <ShieldCheck className="w-3.5 h-3.5 text-[#10E896]" />
        <span>{locale === 'zh-CN' ? '探测覆盖与风险摘要' : 'Coverage & Risk'}</span>
        <button
          onClick={() => setActiveNav('safety')}
          className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-normal text-[#7CEBFF] hover:text-white"
        >
          {locale === 'zh-CN' ? '态势' : 'Safety'}
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
        <div>
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="inline-flex items-center gap-1 text-[#8BB3D6]">
              <Activity className="w-3 h-3 text-[#10E896]" />
              {locale === 'zh-CN' ? '实测覆盖率' : 'Measured Coverage'}
            </span>
            <span className="font-mono font-bold text-[#10E896] tabular-nums">{measuredPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#061C38] overflow-hidden border border-[#10E896]/25">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00A8FF] to-[#10E896] transition-all duration-500"
              style={{ width: `${measuredPct}%`, boxShadow: '0 0 8px rgba(16,232,150,0.45)' }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <MiniStat
            label={locale === 'zh-CN' ? '未探明' : 'Unknown'}
            value={summary.unknownPathPoints}
            color={summary.unknownPathPoints > 0 ? '#FFAE33' : '#10E896'}
          />
          <MiniStat
            label={locale === 'zh-CN' ? 'AI 推断' : 'AI Inferred'}
            value={summary.aiInferredFindings}
            color="#00D4FF"
          />
          <MiniStat
            label={locale === 'zh-CN' ? '已复核' : 'Verified'}
            value={summary.humanVerifiedFindings}
            color="#10E896"
          />
        </div>

        <div className="text-[9px] text-[#7DA9CF] flex items-center justify-between border-t border-[#00D4FF]/15 pt-1.5">
          <span>
            {locale === 'zh-CN' ? '实测路径点' : 'Measured'}:{' '}
            <strong className="font-mono text-[#E8F4FF]">
              {summary.measuredNodes}/{summary.pathPoints}
            </strong>
          </span>
          <span>
            {locale === 'zh-CN' ? '低置信待审' : 'Low Conf'}:{' '}
            <strong className={`font-mono ${summary.lowConfidenceFindings > 0 ? 'text-[#FF6B6B]' : 'text-[#10E896]'}`}>
              {summary.lowConfidenceFindings}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-lg bg-[#051A36]/65 py-2 px-1.5">
      <div className="text-[17px] font-mono font-bold tabular-nums leading-none" style={{ color }}>
        {value}
      </div>
      <div className="text-[10px] text-[#8CB8DE] mt-1.5 truncate">{label}</div>
    </div>
  );
}
