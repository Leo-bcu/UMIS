import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCheck,
  Crosshair,
  Search,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  defaultFilter,
  defaultMonitorFilter,
  useFilteredMonitors,
  useFilteredRobots,
  useMonitorStats,
  useRobotStats,
  type MonitorFilter,
  type RobotFilter,
} from '../../hooks/useRobots';
import { useAlerts } from '../../hooks/useAlerts';
import { useSceneStore } from '../../store/useSceneStore';
import { summarizeExplorationCoverage } from '../../domain/findingCoverage';
import { buildSceneDataset } from '../../domain/sceneDataset';
import { getRegulationEntryById } from '../../domain/regulationRetriever';
import { localizeAlertCopy } from '../../lib/alertLocale';
import { localizeTask } from '../../lib/taskLocale';
import { MonitorDetailPanel } from '../control-panel/MonitorDetailPanel';
import { FractureDetailPanel } from '../control-panel/FractureDetailPanel';
import { RoleDashboard } from '../control-panel/RoleDashboard';
import { MissionSnapshotPanel } from '../control-panel/MissionSnapshotPanel';
import { CoverageSummaryCard } from '../findings/CoverageSummaryCard';
import { FindingList } from '../findings/FindingList';
import type { Monitor, MonitorStatus, Robot, RobotModel, RobotStatus } from '../../types';

const ROBOT_STATUS_META: Record<RobotStatus, { zh: string; en: string; color: string }> = {
  online: { zh: '在线', en: 'Online', color: '#10E896' },
  low_battery: { zh: '低电量', en: 'Low Battery', color: '#FFAE33' },
  error: { zh: '故障', en: 'Error', color: '#FF4D4F' },
  offline: { zh: '离线', en: 'Offline', color: '#7D9AB5' },
  maintenance: { zh: '维护中', en: 'Maintenance', color: '#4DA6FF' },
};

const MODEL_LABELS: Record<RobotModel, { zh: string; en: string }> = {
  snake: { zh: '蛇形', en: 'Snake' },
  tracked: { zh: '履带', en: 'Tracked' },
  wheeled: { zh: '轮式', en: 'Wheeled' },
  climbing: { zh: '攀爬', en: 'Climbing' },
  aerial: { zh: '空中', en: 'Aerial' },
  spider: { zh: '蛛形', en: 'Spider' },
};

const MONITOR_STATUS_META: Record<MonitorStatus, { zh: string; en: string; color: string }> = {
  online: { zh: '在线', en: 'Online', color: '#10E896' },
  warning: { zh: '预警', en: 'Warning', color: '#FFAE33' },
  offline: { zh: '离线', en: 'Offline', color: '#FF6B6B' },
  maintenance: { zh: '维护', en: 'Maint.', color: '#4DA6FF' },
};

function KpiBarItem({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="rounded-xl bg-[#072042]/72 backdrop-blur-md px-4 py-3 flex items-center justify-between">
      <span className="text-[12px] text-[#8EB7DC]">{label}</span>
      <span className="text-[20px] font-mono font-bold tabular-nums" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

/* ===================================================================
 * 设备管理工作台（无硬边框表格 + 顶部 KPI + 一键 3D 定位）
 * =================================================================== */
export function DevicesWorkspace() {
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const locale = useSceneStore((s) => s.locale);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);
  const selectedRobot = useSceneStore((s) => s.selectedRobot);
  const selectedMonitor = useSceneStore((s) => s.selectedMonitor);
  const openRobotDetail = useSceneStore((s) => s.openRobotDetail);
  const openMonitorDetail = useSceneStore((s) => s.openMonitorDetail);
  const clearSelection = useSceneStore((s) => s.clearSelection);
  const flyTo = useSceneStore((s) => s.flyTo);
  const highlightWithTimer = useSceneStore((s) => s.highlightWithTimer);

  const [tab, setTab] = useState<'robots' | 'monitors'>('robots');
  const [robotFilter, setRobotFilter] = useState<RobotFilter>(defaultFilter);
  const [monitorFilter, setMonitorFilter] = useState<MonitorFilter>(defaultMonitorFilter);

  const { data: robotStats } = useRobotStats(dataSource, scenario);
  const { data: monitorStats } = useMonitorStats(dataSource, scenario);
  const { data: robots, total: robotTotal } = useFilteredRobots(robotFilter, dataSource, scenario);
  const { data: monitors, total: monitorTotal } = useFilteredMonitors(monitorFilter, dataSource, scenario);

  const meshPct = robotStats?.total ? Math.round((robotStats.meshConnected / robotStats.total) * 100) : 0;

  const locateRobot = (robot: Robot) => {
    openRobotDetail(robot);
    setActiveNav('overview');
    flyTo({ position: robot.position, region: robot.id, zoom: 'close' });
    highlightWithTimer(robot.position, 4.5, 4500);
  };

  const locateMonitor = (monitor: Monitor) => {
    openMonitorDetail(monitor);
    setActiveNav('overview');
    flyTo({ position: monitor.position, region: `monitor-${monitor.id}`, zoom: 'close' });
    highlightWithTimer(monitor.position, monitor.coverageRadius, 4500);
  };

  const hasDetail = Boolean(selectedRobot || selectedMonitor);
  const detailTitle = selectedMonitor
    ? (locale === 'zh-CN' ? '监控器详情' : 'Monitor Details')
    : (locale === 'zh-CN' ? '机器人详情' : 'Robot Details');

  return (
    <div className="absolute inset-0 z-20 p-4 flex gap-4 bg-[#031020]/78 backdrop-blur-lg">
      {/* 左侧边栏：分类切换 + 实时状态统计 */}
      <aside className="w-[240px] shrink-0 hud-panel flex flex-col p-3 gap-3">
        <div className="px-2 pt-1 pb-2 border-b border-[#6EC8FF]/12 flex items-center justify-between">
          <span className="text-[13px] font-bold text-white tracking-wide">
            {locale === 'zh-CN' ? '设备管理' : 'Devices'}
          </span>
          <button
            onClick={() => setActiveNav('overview')}
            className="text-[11px] text-[#7CEBFF] hover:text-white"
          >
            {locale === 'zh-CN' ? '← 总览' : '← 3D'}
          </button>
        </div>

        {/* 类别导航 */}
        <div className="space-y-1.5">
          <button
            onClick={() => setTab('robots')}
            className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-[13px] transition-all ${
              tab === 'robots'
                ? 'bg-gradient-to-r from-[#00A8FF]/30 to-[#0055AA]/15 text-white font-semibold'
                : 'text-[#9CC7E8] hover:text-white hover:bg-[#0A2C55]/50'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#00D4FF]" />
              {locale === 'zh-CN' ? '机器人集群' : 'Robots'}
            </span>
            <span className="font-mono text-[12px] text-[#7CEBFF]">{robotTotal}</span>
          </button>

          <button
            onClick={() => setTab('monitors')}
            className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-[13px] transition-all ${
              tab === 'monitors'
                ? 'bg-gradient-to-r from-[#00A8FF]/30 to-[#0055AA]/15 text-white font-semibold'
                : 'text-[#9CC7E8] hover:text-white hover:bg-[#0A2C55]/50'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#00D4FF]" />
              {locale === 'zh-CN' ? '监控器管理' : 'Monitors'}
            </span>
            <span className="font-mono text-[12px] text-[#7CEBFF]">{monitorTotal}</span>
          </button>
        </div>

        {/* 统计摘要 */}
        <div className="mt-1 pt-3 border-t border-[#6EC8FF]/12 space-y-2.5 flex-1 overflow-y-auto">
          <div className="text-[11px] font-medium text-[#7EB1DC] px-1">
            {locale === 'zh-CN' ? '运行概览' : 'Fleet Summary'}
          </div>
          <SideStatRow label={locale === 'zh-CN' ? '在线机器人' : 'Online Robots'} value={robotStats?.online ?? 0} color="#10E896" />
          <SideStatRow label={locale === 'zh-CN' ? '低电预警' : 'Low Battery'} value={robotStats?.lowBattery ?? 0} color="#FFAE33" />
          <SideStatRow label={locale === 'zh-CN' ? '故障 / 离线' : 'Error / Offline'} value={(robotStats?.error ?? 0) + (robotStats?.offline ?? 0)} color="#FF6B6B" />
          <SideStatRow label={locale === 'zh-CN' ? 'Mesh 组网率' : 'Mesh Rate'} value={`${meshPct}%`} color="#00D4FF" />
          <SideStatRow label={locale === 'zh-CN' ? '平均电量' : 'Avg Battery'} value={`${robotStats?.avgBattery ?? 0}%`} color="#10E896" />
          <div className="pt-2 border-t border-[#6EC8FF]/10 space-y-2.5">
            <SideStatRow label={locale === 'zh-CN' ? '在线监控' : 'Online Cams'} value={monitorStats?.online ?? 0} color="#10E896" />
            <SideStatRow label={locale === 'zh-CN' ? '监控预警' : 'Cam Warning'} value={monitorStats?.warning ?? 0} color="#FFAE33" />
            <SideStatRow label={locale === 'zh-CN' ? '监控总数' : 'Total Cams'} value={monitorStats?.total ?? 0} color="#4CE3FF" />
          </div>
        </div>
      </aside>

      {/* 右侧主内容区：搜索筛选 + 表格/卡片网格 */}
      <div className="flex-1 hud-panel flex flex-col min-h-0 min-w-0">
        <div className="px-4 py-3 flex flex-wrap items-center gap-3 border-b border-[#6EC8FF]/12 bg-[#07244A]/45">
          <div className="relative w-[240px]">
            <Search className="w-4 h-4 text-[#7DA9CF] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tab === 'robots' ? robotFilter.q : monitorFilter.q}
              onChange={(e) => {
                const q = e.target.value;
                if (tab === 'robots') setRobotFilter((f) => ({ ...f, q }));
                else setMonitorFilter((f) => ({ ...f, q }));
              }}
              placeholder={tab === 'robots' ? (locale === 'zh-CN' ? '搜索机器人编号...' : 'Search robot ID...') : (locale === 'zh-CN' ? '搜索监控编号...' : 'Search monitor ID...')}
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#04172E]/85 text-[12px] text-[#EBF6FF] placeholder:text-[#668EB3] focus:outline-none focus:ring-1 focus:ring-[#00D4FF]/50"
            />
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {(tab === 'robots'
              ? (['all', 'online', 'low_battery', 'error', 'offline'] as const)
              : (['all', 'online', 'warning', 'offline', 'maintenance'] as const)
            ).map((status) => {
              const active = (tab === 'robots' ? robotFilter.status : monitorFilter.status) === status;
              const label = status === 'all'
                ? (locale === 'zh-CN' ? '全部' : 'All')
                : tab === 'robots'
                  ? ROBOT_STATUS_META[status as RobotStatus][locale === 'zh-CN' ? 'zh' : 'en']
                  : MONITOR_STATUS_META[status as MonitorStatus][locale === 'zh-CN' ? 'zh' : 'en'];
              return (
                <button
                  key={status}
                  onClick={() => {
                    if (tab === 'robots') setRobotFilter((f) => ({ ...f, status }));
                    else setMonitorFilter((f) => ({ ...f, status }));
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[12px] transition-all ${
                    active ? 'bg-[#00D4FF]/22 text-white font-semibold' : 'text-[#8EB7DC] hover:text-white hover:bg-[#0A305D]/60'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 表格 / 卡片 */}
        <div className="flex-1 overflow-y-auto px-4 py-2">
          {tab === 'robots' ? (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#051B38]/95 text-[11px] text-[#7EB1DC] uppercase tracking-wider">
                <tr className="border-b border-[#6EC8FF]/12">
                  <th className="py-2.5 px-3 font-medium">{locale === 'zh-CN' ? '编号' : 'ID'}</th>
                  <th className="py-2.5 px-3 font-medium">{locale === 'zh-CN' ? '型号' : 'Model'}</th>
                  <th className="py-2.5 px-3 font-medium">{locale === 'zh-CN' ? '状态' : 'Status'}</th>
                  <th className="py-2.5 px-3 font-medium">{locale === 'zh-CN' ? '当前任务' : 'Task'}</th>
                  <th className="py-2.5 px-3 font-medium">{locale === 'zh-CN' ? '电量' : 'Battery'}</th>
                  <th className="py-2.5 px-3 font-medium">CH₄</th>
                  <th className="py-2.5 px-3 font-medium">Mesh</th>
                  <th className="py-2.5 px-3 font-medium text-right">{locale === 'zh-CN' ? '操作' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#6EC8FF]/8 text-[12px]">
                {robots.map((robot) => {
                  const st = ROBOT_STATUS_META[robot.status];
                  const selected = selectedRobot?.id === robot.id;
                  return (
                    <tr
                      key={robot.id}
                      onClick={() => openRobotDetail(robot)}
                      className={`cursor-pointer transition-colors ${selected ? 'bg-[#00D4FF]/14' : 'hover:bg-[#0A2C55]/50'}`}
                    >
                      <td className="py-2.5 px-3 font-mono font-semibold text-white">{robot.id}</td>
                      <td className="py-2.5 px-3 text-[#A4CCEE]">{MODEL_LABELS[robot.model][locale === 'zh-CN' ? 'zh' : 'en']}</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1.5" style={{ color: st.color }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.color }} />
                          {st[locale === 'zh-CN' ? 'zh' : 'en']}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#C2DCF2] max-w-[220px] truncate">{localizeTask(robot.task, locale)}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#EBF6FF]">{robot.battery}%</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#00D4FF]">{robot.sensors.ch4.toFixed(2)}%</td>
                      <td className="py-2.5 px-3">
                        {robot.meshConnected ? <Wifi className="w-4 h-4 text-[#10E896]" /> : <WifiOff className="w-4 h-4 text-[#FF6B6B]/70" />}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={(e) => { e.stopPropagation(); locateRobot(robot); }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00A8FF]/18 text-[#7CEBFF] hover:bg-[#00A8FF]/35 hover:text-white text-[11px] transition-all"
                        >
                          <Crosshair className="w-3 h-3" />
                          {locale === 'zh-CN' ? '3D 定位' : 'Locate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 py-2">
              {monitors.map((monitor) => {
                const st = MONITOR_STATUS_META[monitor.status];
                const selected = selectedMonitor?.id === monitor.id;
                return (
                  <div
                    key={monitor.id}
                    onClick={() => openMonitorDetail(monitor)}
                    className={`rounded-xl p-4 cursor-pointer transition-all ${
                      selected ? 'bg-[#00D4FF]/16' : 'bg-[#062040]/65 hover:bg-[#0A2F5C]/75'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-[#00D4FF]" />
                        <span className="text-[14px] font-mono font-bold text-white">{monitor.id}</span>
                      </div>
                      <span className="text-[11px] font-medium" style={{ color: st.color }}>
                        {st[locale === 'zh-CN' ? 'zh' : 'en']}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#9CC7E8] mb-3 truncate">{localizeTask(monitor.task, locale)}</p>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#7EB1DC]">
                      <span>{locale === 'zh-CN' ? '电量' : 'Bat'} <strong className="text-[#EBF6FF]">{monitor.battery}%</strong></span>
                      <span>{monitor.signalStrength}dBm</span>
                      <span>{monitor.coverageRadius}m</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); locateMonitor(monitor); }}
                        className="inline-flex items-center gap-1 text-[#7CEBFF] hover:text-white"
                      >
                        <Crosshair className="w-3 h-3" />
                        {locale === 'zh-CN' ? '定位' : 'Locate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 最右侧详情抽屉（仅选中时出现） */}
      {hasDetail && (
        <aside className="w-[340px] shrink-0 hud-panel flex flex-col min-h-0">
          <div className="hud-panel-title">
            <span className="w-2 h-2 rounded-full bg-[#10E896] animate-pulse" />
            <span className="flex-1">{detailTitle}</span>
            <button onClick={clearSelection} className="text-[#8EB7DC] hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto hud-light-bridge p-1">
            {selectedMonitor ? <MonitorDetailPanel /> : <FractureDetailPanel />}
          </div>
        </aside>
      )}
    </div>
  );
}

function SideStatRow({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#051B38]/60">
      <span className="text-[12px] text-[#9BC4E6]">{label}</span>
      <span className="text-[14px] font-mono font-bold tabular-nums" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

/* ===================================================================
 * 安全态势工作台（顶部 KPI + 清晰双栏，无硬边框堆叠）
 * =================================================================== */
export function SafetyWorkspace() {
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const locale = useSceneStore((s) => s.locale);
  const fractures = useSceneStore((s) => s.fractures);
  const findings = useSceneStore((s) => s.findings);
  const selectedAlertId = useSceneStore((s) => s.selectedAlertId);
  const setSelectedAlertId = useSceneStore((s) => s.setSelectedAlertId);
  const acknowledgedAlertIds = useSceneStore((s) => s.acknowledgedAlertIds);
  const acknowledgeAlert = useSceneStore((s) => s.acknowledgeAlert);
  const acknowledgeAllAlerts = useSceneStore((s) => s.acknowledgeAllAlerts);
  const flyTo = useSceneStore((s) => s.flyTo);
  const highlightWithTimer = useSceneStore((s) => s.highlightWithTimer);
  const openMonitorDetail = useSceneStore((s) => s.openMonitorDetail);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);

  const { data: alerts } = useAlerts(dataSource, scenario);
  const [levelFilter, setLevelFilter] = useState<'all' | 'danger' | 'warning' | 'info'>('all');

  const coverage = useMemo(() => summarizeExplorationCoverage(fractures, findings), [fractures, findings]);
  const filteredAlerts = useMemo(
    () => (alerts ?? []).filter((a) => levelFilter === 'all' || a.level === levelFilter),
    [alerts, levelFilter]
  );
  const unackIds = useMemo(
    () => (alerts ?? []).filter((a) => !acknowledgedAlertIds.includes(a.id)).map((a) => a.id),
    [alerts, acknowledgedAlertIds]
  );
  const selectedAlert = useMemo(
    () => (alerts ?? []).find((a) => a.id === selectedAlertId) ?? null,
    [alerts, selectedAlertId]
  );
  const selectedMonitorForAlert = useMemo(() => {
    if (!selectedAlert?.monitorId) return null;
    const monitors = buildSceneDataset(dataSource, scenario).monitors;
    return monitors.find((m) => m.id === selectedAlert.monitorId) ?? null;
  }, [selectedAlert, dataSource, scenario]);
  const selectedRegEntry = useMemo(() => {
    const rid = selectedAlert?.regulationRef?.match(/A\d{4}/)?.[0];
    return rid ? getRegulationEntryById(rid) ?? null : null;
  }, [selectedAlert]);

  return (
    <div className="absolute inset-0 z-20 p-5 flex flex-col gap-4 bg-[#031020]/78 backdrop-blur-lg">
      {/* 顶部风险 KPI 条 */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 shrink-0">
        <KpiBarItem label={locale === 'zh-CN' ? '实测覆盖率' : 'Coverage'} value={`${Math.round(coverage.measuredPct * 100)}%`} color="#10E896" />
        <KpiBarItem label={locale === 'zh-CN' ? '未探明路径' : 'Unknown'} value={coverage.unknownPathPoints} color="#FFAE33" />
        <KpiBarItem label={locale === 'zh-CN' ? '待确认告警' : 'Unack Alerts'} value={unackIds.length} color={unackIds.length > 0 ? '#FF6B6B' : '#10E896'} />
        <KpiBarItem label={locale === 'zh-CN' ? 'AI 推断待审' : 'AI Inferred'} value={coverage.aiInferredFindings} color="#00D4FF" />
        <KpiBarItem label={locale === 'zh-CN' ? '人工已核验' : 'Verified'} value={coverage.humanVerifiedFindings} color="#10E896" />
      </div>

      {/* 双栏宽敞工作区 */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* 左 7 列：告警中心 + 角色看板 */}
        <div className="lg:col-span-7 flex flex-col gap-4 min-h-0">
          <div className="hud-panel flex-[6] flex flex-col min-h-0">
            <div className="hud-panel-title">
              <AlertTriangle className="w-4 h-4 text-[#FFAE33]" />
              <span>{locale === 'zh-CN' ? '告警管理中心' : 'Alert Center'}</span>
              <div className="ml-4 flex items-center gap-1">
                {(['all', 'danger', 'warning', 'info'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-2 py-0.5 rounded text-[11px] font-normal ${
                      levelFilter === lvl ? 'bg-[#00D4FF]/25 text-white' : 'text-[#8EB7DC] hover:text-white'
                    }`}
                  >
                    {lvl === 'all' ? (locale === 'zh-CN' ? '全部' : 'All') : lvl === 'danger' ? (locale === 'zh-CN' ? '危险' : 'Critical') : lvl === 'warning' ? (locale === 'zh-CN' ? '预警' : 'Warn') : (locale === 'zh-CN' ? '提示' : 'Info')}
                  </button>
                ))}
              </div>
              {unackIds.length > 0 && (
                <button
                  onClick={() => acknowledgeAllAlerts(unackIds)}
                  className="ml-auto inline-flex items-center gap-1 text-[11px] font-normal text-[#7CEBFF] hover:text-white"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  {locale === 'zh-CN' ? '全部确认' : 'Ack All'}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredAlerts.map((alert) => {
                const localized = localizeAlertCopy(alert, locale, scenario);
                const isAck = acknowledgedAlertIds.includes(alert.id);
                const isSelected = selectedAlertId === alert.id;
                const color = alert.level === 'danger' ? '#FF4D4F' : alert.level === 'warning' ? '#FFAE33' : '#00D4FF';
                return (
                  <div
                    key={alert.id}
                    onClick={() => setSelectedAlertId(alert.id)}
                    className={`rounded-lg px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#00D4FF]/16 ring-1 ring-[#00D4FF]/50'
                        : isAck
                          ? 'bg-[#051830]/45 opacity-65 hover:opacity-90'
                          : 'bg-[#072448]/70 hover:bg-[#0A3060]/80'
                    }`}
                    style={{ borderLeft: `3px solid ${color}` }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] font-semibold text-white truncate">{localized.title}</span>
                        {alert.type === 'camera_risk' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#00D4FF]/20 text-[#7CEBFF] shrink-0">
                            {locale === 'zh-CN' ? '监控视觉' : 'CAM'}
                          </span>
                        )}
                        <span className="text-[10px] font-mono shrink-0" style={{ color }}>{alert.level.toUpperCase()}</span>
                      </div>
                      <p className="text-[11.5px] text-[#9CC7E8] mt-0.5 truncate">{localized.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAlertId(alert.id);
                        }}
                        className="px-2.5 py-1 rounded bg-[#0A3060] text-[11px] text-[#C2DCF2] hover:text-white"
                      >
                        {locale === 'zh-CN' ? '详情' : 'Detail'}
                      </button>
                      {alert.position && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveNav('overview');
                            if (alert.monitorId) {
                              const target = buildSceneDataset(dataSource, scenario).monitors.find((m) => m.id === alert.monitorId);
                              if (target) openMonitorDetail(target);
                            }
                            flyTo({ position: alert.position!, region: alert.monitorId || alert.robotId || alert.id, zoom: 'close' });
                            highlightWithTimer(alert.position!, 5, 4500);
                          }}
                          className="px-2.5 py-1 rounded bg-[#00A8FF]/20 text-[11px] text-[#7CEBFF] hover:bg-[#00A8FF]/35 hover:text-white"
                        >
                          {locale === 'zh-CN' ? '3D 定位' : 'Locate'}
                        </button>
                      )}
                      {!isAck && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            acknowledgeAlert(alert.id);
                          }}
                          className="px-2.5 py-1 rounded bg-[#10E896]/18 text-[11px] text-[#10E896] hover:bg-[#10E896]/30"
                        >
                          {locale === 'zh-CN' ? '确认' : 'Ack'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hud-panel flex-[4] overflow-y-auto p-3 hud-light-bridge">
            <RoleDashboard />
          </div>
        </div>

        {/* 右 5 列：选中告警完整详情 + 覆盖率与证据链 + 任务快照 */}
        <div className="lg:col-span-5 flex flex-col gap-4 min-h-0 overflow-y-auto pr-1">
          {selectedAlert && (
            <div className="hud-panel p-4 space-y-3 border border-[#00D4FF]/35">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-bold text-white">
                      {localizeAlertCopy(selectedAlert, locale, scenario).title}
                    </span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      selectedAlert.level === 'danger'
                        ? 'bg-[#FF4D4F]/20 text-[#FF8585]'
                        : selectedAlert.level === 'warning'
                          ? 'bg-[#FFAE33]/20 text-[#FFD080]'
                          : 'bg-[#00D4FF]/20 text-[#7CEBFF]'
                    }`}>
                      {selectedAlert.level.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8EB7DC] mt-1 font-mono">
                    {new Date(selectedAlert.timestamp).toLocaleString(locale === 'zh-CN' ? 'zh-CN' : 'en-GB')}
                    {selectedAlert.monitorId ? ` · 摄像头 ${selectedAlert.monitorId}` : ''}
                    {selectedAlert.robotId ? ` · 机器人 ${selectedAlert.robotId}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAlertId(null)}
                  className="p-1 rounded hover:bg-[#00D4FF]/20 text-[#9CC7E8] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-lg bg-[#051830]/75 p-3 text-[12.5px] leading-relaxed text-[#D8ECFF]">
                {localizeAlertCopy(selectedAlert, locale, scenario).description}
              </div>

              {selectedMonitorForAlert && (
                <div className="rounded-lg bg-[#051830]/75 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#9CC7E8]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#EBF6FF]">
                      <Camera className="w-3.5 h-3.5 text-[#00D4FF]" />
                      {locale === 'zh-CN' ? `${selectedMonitorForAlert.id} 最新监控画面` : `${selectedMonitorForAlert.id} Latest Frame`}
                    </span>
                    <span className="font-mono">{selectedMonitorForAlert.signalStrength}dBm</span>
                  </div>
                  {selectedMonitorForAlert.frameHistory?.[0]?.imageUrl && (
                    <img
                      src={selectedMonitorForAlert.frameHistory[0].imageUrl}
                      alt={selectedMonitorForAlert.id}
                      className="h-36 w-full rounded border border-[#00D4FF]/25 object-cover"
                    />
                  )}
                  {selectedMonitorForAlert.detectionSummary && selectedMonitorForAlert.detectionSummary.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedMonitorForAlert.detectionSummary.map((det) => (
                        <span
                          key={det.labelEn}
                          className="rounded bg-[#0A2F5C] px-2 py-0.5 text-[11px] text-[#C2DCF2]"
                        >
                          {locale === 'zh-CN' ? det.labelZh : det.labelEn} ×{det.count}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {selectedRegEntry && (
                <div className="rounded-lg bg-[#051830]/75 p-3 space-y-1.5 text-[12px] leading-relaxed">
                  <div className="text-[12px] font-semibold text-[#FFD080]">
                    {locale === 'zh-CN' ? '针对性处置措施' : 'Recommended Handling Measures'}
                  </div>
                  {selectedRegEntry.violation && (
                    <div className="text-[#FF9E9E]">
                      <span className="font-semibold">{locale === 'zh-CN' ? '禁止红线：' : 'Prohibited: '}</span>
                      {selectedRegEntry.violation}
                    </div>
                  )}
                  {selectedRegEntry.measurePoints.slice(0, 3).map((pt, i) => (
                    <div key={i} className="text-[#D8ECFF]">
                      • {pt}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {selectedAlert.position && (
                  <button
                    onClick={() => {
                      setActiveNav('overview');
                      if (selectedMonitorForAlert) openMonitorDetail(selectedMonitorForAlert);
                      flyTo({
                        position: selectedAlert.position!,
                        region: selectedAlert.monitorId || selectedAlert.robotId || selectedAlert.id,
                        zoom: 'close',
                      });
                      highlightWithTimer(selectedAlert.position!, 4, 5000);
                    }}
                    className="px-3 py-1.5 rounded-md bg-[#00A8FF]/25 text-[12px] text-[#7CEBFF] hover:bg-[#00A8FF]/40 hover:text-white inline-flex items-center gap-1.5"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {locale === 'zh-CN' ? '回到 3D 定位' : 'Locate in 3D'}
                  </button>
                )}
                {!acknowledgedAlertIds.includes(selectedAlert.id) && (
                  <button
                    onClick={() => acknowledgeAlert(selectedAlert.id)}
                    className="px-3 py-1.5 rounded-md bg-[#10E896]/20 text-[12px] text-[#10E896] hover:bg-[#10E896]/30"
                  >
                    {locale === 'zh-CN' ? '确认已处理' : 'Acknowledge'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="hud-panel p-3 hud-light-bridge">
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#EBF6FF]">
                <ShieldCheck className="w-4 h-4 text-[#10E896]" />
                {locale === 'zh-CN' ? '探测覆盖与证据链' : 'Coverage & Evidence'}
              </span>
              <button onClick={() => setActiveNav('overview')} className="text-[12px] text-[#7CEBFF] hover:text-white">
                {locale === 'zh-CN' ? '← 返回总览' : '← Overview'}
              </button>
            </div>
            <div className="space-y-3">
              <CoverageSummaryCard />
              <FindingList />
            </div>
          </div>

          <div className="hud-panel p-3 hud-light-bridge">
            <MissionSnapshotPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
