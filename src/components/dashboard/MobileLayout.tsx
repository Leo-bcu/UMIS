import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Box,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cpu,
  Flame,
  Layers,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  Siren,
  TrendingUp,
  X,
} from 'lucide-react';
import { useSceneStore } from '../../store/useSceneStore';
import { useSceneStats } from '../../hooks/useSceneStats';
import { useSensorTrend } from '../../hooks/useSensorTrend';
import { useAlerts } from '../../hooks/useAlerts';
import { buildSceneMetricSummary } from '../../domain/sceneMetricSummary';
import { summarizeExplorationCoverage } from '../../domain/findingCoverage';
import { summarizeRisk, type RiskLevel } from '../../domain/riskSummary';
import { getLocalizedSceneObjectLabel } from '../../lib/sceneSemantics';
import { t } from '../../domain/i18nCatalog';
import { isMockMode } from '../../api/config';
import { EMERGENCY_SCENARIOS, MockEmergencyOverlay } from './MockEmergencyOverlay';
import { FractureDetailPanel } from '../control-panel/FractureDetailPanel';
import { MonitorDetailPanel } from '../control-panel/MonitorDetailPanel';
import { LayerToggle } from '../control-panel/LayerToggle';
import { ConfidenceSlider } from '../control-panel/ConfidenceSlider';
import { GasThresholdSlider } from '../control-panel/GasThresholdSlider';
import { MobileRiskTab } from './mobile/MobileRiskTab';
import { MobileEmergencyTab } from './mobile/MobileEmergencyTab';
import { MobileDevicesTab } from './mobile/MobileDevicesTab';

type MobileTab = 'overview' | 'risk' | 'emergency' | 'devices' | 'ai';

interface MobileLayoutProps {
  scene3D: React.ReactNode;
  chatPanel: React.ReactNode;
  watermark?: React.ReactNode;
}

const RISK_LEVEL_BADGE: Record<RiskLevel, { zh: string; en: string; color: string }> = {
  danger: { zh: '高危', en: 'Critical', color: '#FF4D4F' },
  warning: { zh: '预警', en: 'Warning', color: '#FF8C1A' },
  caution: { zh: '关注', en: 'Caution', color: '#FFAE33' },
  safe: { zh: '安全', en: 'Safe', color: '#10E896' },
};

export function MobileLayout({ scene3D, chatPanel, watermark }: MobileLayoutProps) {
  const [tab, setTab] = useState<MobileTab>('overview');
  const [show3D, setShow3D] = useState(false);
  const [layer3DOpen, setLayer3DOpen] = useState(false);
  const [sim3DOpen, setSim3DOpen] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [aiPopoverOpen, setAiPopoverOpen] = useState(false);
  const [pendingFlyTarget, setPendingFlyTarget] = useState<{
    position: [number, number, number];
    region?: string;
    zoom?: 'close' | 'normal' | 'wide';
    fitAll?: boolean;
  } | null>(null);

  const locale = useSceneStore((s) => s.locale);
  const scenario = useSceneStore((s) => s.scenario);
  const dataSource = useSceneStore((s) => s.dataSource);
  const fractures = useSceneStore((s) => s.fractures);
  const findings = useSceneStore((s) => s.findings);
  const gasThreshold = useSceneStore((s) => s.gasThreshold);
  const acknowledgedAlertIds = useSceneStore((s) => s.acknowledgedAlertIds);
  const mockEmergency = useSceneStore((s) => s.mockEmergency);
  const setMockEmergency = useSceneStore((s) => s.setMockEmergency);
  const selectedRobot = useSceneStore((s) => s.selectedRobot);
  const selectedMonitor = useSceneStore((s) => s.selectedMonitor);
  const selectedFracture = useSceneStore((s) => s.selectedFracture);
  const clearSelection = useSceneStore((s) => s.clearSelection);
  const physicalTruthMode = useSceneStore((s) => s.physicalTruthMode);
  const cameraTarget = useSceneStore((s) => s.cameraTarget);
  const flyTo = useSceneStore((s) => s.flyTo);
  const highlightWithTimer = useSceneStore((s) => s.highlightWithTimer);

  const { data: stats } = useSceneStats();
  const { data: trend } = useSensorTrend('2.5h');
  const { data: alerts } = useAlerts(dataSource, scenario);

  const summary = useMemo(
    () => buildSceneMetricSummary(fractures, scenario, gasThreshold),
    [fractures, scenario, gasThreshold]
  );
  const coverage = useMemo(
    () => summarizeExplorationCoverage(fractures, findings),
    [fractures, findings]
  );
  const emergencyInfo = mockEmergency === 'none' ? null : EMERGENCY_SCENARIOS[mockEmergency];

  const unackCount = useMemo(
    () => (alerts ?? []).filter((a) => !acknowledgedAlertIds.includes(a.id) && a.level !== 'info').length,
    [alerts, acknowledgedAlertIds]
  );
  const dangerAlertCount = useMemo(
    () => (alerts ?? []).filter((a) => !acknowledgedAlertIds.includes(a.id) && a.level === 'danger').length,
    [alerts, acknowledgedAlertIds]
  );

  const riskOverview = useMemo(() => {
    if (fractures.length === 0) {
      return { level: 'safe' as RiskLevel, score: 100, reason: locale === 'zh-CN' ? '暂无风险测点数据' : 'No zone data', dangerZones: 0 };
    }
    const items = fractures.map((f) => summarizeRisk(f.sensorReading, scenario, locale));
    items.sort((a, b) => a.score - b.score);
    const dangerZones = items.filter((r) => r.level === 'danger').length;
    const level: RiskLevel =
      mockEmergency !== 'none' || dangerAlertCount > 0 || items[0].level === 'danger'
        ? 'danger'
        : items[0].level;
    // 直接使用最危险区段的 summarizeRisk 规则评分（与桌面端 FractureDetailPanel 同源）
    return { level, score: items[0].score, reason: items[0].reason, dangerZones };
  }, [fractures, scenario, locale, mockEmergency, dangerAlertCount]);

  const hasSelection = Boolean(selectedMonitor || selectedRobot || selectedFracture);
  const detailTitle = selectedMonitor
    ? (locale === 'zh-CN' ? `监控器 · ${selectedMonitor.id}` : `Monitor · ${selectedMonitor.id}`)
    : selectedRobot
      ? (locale === 'zh-CN' ? `机器人 · ${selectedRobot.id}` : `Robot · ${selectedRobot.id}`)
      : selectedFracture
        ? (locale === 'zh-CN'
            ? `${selectedFracture.name}`
            : `${getLocalizedSceneObjectLabel(scenario, locale)} · ${selectedFracture.id}`)
        : t('panel.objectDetails', locale);

  const locateIn3D = useCallback(
    (position: [number, number, number], region: string, radius = 5) => {
      setAiPopoverOpen(false);
      setPendingFlyTarget(null);
      setShow3D(true);
      flyTo({ position, region, zoom: 'close' });
      highlightWithTimer(position, radius, 6000);
    },
    [flyTo, highlightWithTimer]
  );

  // 缓存 AI 在非 3D 页面触发的飞越目标（防止后台桌面画布 2.1s 后自动清空 cameraTarget 导致移动端提示消失）
  useEffect(() => {
    if (!show3D && cameraTarget && !cameraTarget.fitAll) {
      setPendingFlyTarget(cameraTarget);
    }
  }, [show3D, cameraTarget]);

  const activeFlyBanner = useMemo(() => {
    if (show3D) return null;
    if (cameraTarget && !cameraTarget.fitAll) return cameraTarget;
    return pendingFlyTarget;
  }, [show3D, cameraTarget, pendingFlyTarget]);

  const handleOpenPendingFly = useCallback(() => {
    const target = activeFlyBanner;
    if (!target) return;
    setAiPopoverOpen(false);
    setPendingFlyTarget(null);
    setShow3D(true);
    flyTo({
      position: target.position,
      region: target.region,
      zoom: target.zoom ?? 'close',
      fitAll: target.fitAll,
    });
    if (!target.fitAll) {
      highlightWithTimer(target.position, 5, 6000);
    }
  }, [activeFlyBanner, flyTo, highlightWithTimer]);

  const handleGoHome = useCallback(() => {
    setShow3D(false);
    setTab('overview');
    setAiPopoverOpen(false);
    setLayer3DOpen(false);
    setSim3DOpen(false);
    setSheetExpanded(false);
    clearSelection();
  }, [clearSelection]);

  const activeLocatePosition = useMemo<[number, number, number] | null>(() => {
    if (selectedMonitor) return selectedMonitor.position;
    if (selectedRobot) return selectedRobot.position;
    if (selectedFracture) {
      const midIdx = Math.floor(selectedFracture.path.length / 2);
      return selectedFracture.path[midIdx] ?? selectedFracture.nodes[0]?.position ?? null;
    }
    return null;
  }, [selectedMonitor, selectedRobot, selectedFracture]);

  const activeLocateRegion = selectedMonitor
    ? `monitor-${selectedMonitor.id}`
    : selectedRobot
      ? selectedRobot.id
      : selectedFracture
        ? selectedFracture.id
        : '';

  const isZh = locale === 'zh-CN';
  const ch4Series = trend?.ch4 ?? [];
  const tempSeries = trend?.temperature ?? [];
  const latestCh4 = ch4Series.length ? ch4Series[ch4Series.length - 1] : 0;
  const latestTemp = tempSeries.length ? tempSeries[tempSeries.length - 1] : 0;
  const riskBadge = RISK_LEVEL_BADGE[riskOverview.level];

  return (
    <div className="md:hidden w-full h-full flex flex-col bg-[#041022] text-[#EBF6FF] overflow-hidden">
      {/* 移动端精致科技顶栏（点击左侧标题栏返回主页） */}
      <header className="h-[60px] shrink-0 px-3.5 flex items-center justify-between gap-2.5 bg-gradient-to-b from-[#082B54] to-[#04152A] border-b border-[#00D4FF]/25 shadow-[0_4px_20px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={handleGoHome}
          data-testid="mobile-header-home"
          className="flex items-center gap-2.5 min-w-0 text-left active:opacity-80 transition-opacity"
          title={isZh ? '返回总览主页' : 'Back to Home'}
        >
          <div className="w-9 h-9 flex items-center justify-center shrink-0">
            <img src="./logo-icon.png?v=4" alt="Logo" className="w-9 h-9 object-contain" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[15px] font-extrabold text-white tracking-wide leading-tight truncate">
              {isZh ? '智慧矿山安全监测系统' : 'Smart Mine Safety'}
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] font-mono leading-none mt-1">
              <span className="inline-flex items-center gap-1 text-[#10E896]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10E896] animate-pulse" />
                {isMockMode ? 'MOCK' : 'LIVE'}
              </span>
              <span className="text-[#6E9CC7]">· {isZh ? '煤矿瓦斯智能感知' : 'Coal Gas Twin'}</span>
            </div>
          </div>
        </button>

        {/* 可选开启 3D 孪生按钮 */}
        <button
          onClick={() => setShow3D((v) => !v)}
          data-testid="mobile-3d-toggle"
          className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all shadow-sm ${
            show3D
              ? 'bg-[#00D4FF] text-[#031526]'
              : 'bg-[#0B3566] text-[#8AEBFF]'
          }`}
        >
          {show3D ? <X className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
          <span>{show3D ? (isZh ? '收起' : 'Close') : (isZh ? '3D' : '3D')}</span>
        </button>
      </header>

      {/* 主体内容区 */}
      <main className="flex-1 relative min-h-0 overflow-hidden">
        {show3D ? (
          <div className="w-full h-full relative">
            {scene3D}
            {watermark}
            <MockEmergencyOverlay />

            {/* 顶部精简实时态势条（可点击切回风险/应急） */}
            <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
              <button
                onClick={() => { setShow3D(false); setTab('risk'); }}
                className="pointer-events-auto inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#041830]/82 backdrop-blur-md border border-[#6EC8FF]/22 text-[10.5px] font-mono shadow-lg"
              >
                <span className="inline-flex items-center gap-1" style={{ color: riskBadge.color }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: riskBadge.color }} />
                  {isZh ? riskBadge.zh : riskBadge.en} {riskOverview.score}
                </span>
                <span className="text-[#6EC8FF]/40">|</span>
                <span className={summary.avgPrimary >= gasThreshold ? 'text-[#FF6B6B]' : 'text-[#00D4FF]'}>
                  CH₄ {summary.avgPrimary}%
                </span>
                <span className="text-[#6EC8FF]/40">|</span>
                <span className={summary.overThreshold > 0 ? 'text-[#FF6B6B]' : 'text-[#10E896]'}>
                  {isZh ? `超限 ${summary.overThreshold}` : `Over ${summary.overThreshold}`}
                </span>
              </button>

              {unackCount > 0 && (
                <button
                  onClick={() => { setShow3D(false); setTab('emergency'); }}
                  className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#FF4D4F]/85 text-white text-[10.5px] font-semibold shadow-lg shrink-0"
                >
                  <Siren className="w-3.5 h-3.5" />
                  <span>{unackCount}</span>
                </button>
              )}
            </div>

            {/* 未选中对象时的底部悬浮快捷控制条 */}
            {!hasSelection && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 pointer-events-auto">
                {/* 图层浮层 */}
                <div className="relative">
                  <button
                    onClick={() => { setLayer3DOpen((v) => !v); setSim3DOpen(false); }}
                    className={`hud-pill py-1.5 px-2.5 text-[11px] ${layer3DOpen ? 'hud-pill-active' : ''}`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{isZh ? '图层' : 'Layers'}</span>
                  </button>
                  {layer3DOpen && (
                    <div className="absolute bottom-11 left-0 w-[260px] max-h-[55vh] overflow-y-auto hud-panel p-2.5 space-y-2 shadow-2xl">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#E8F4FF] pb-1 border-b border-[#00D4FF]/20">
                        <span>{isZh ? '图层与阈值' : 'Layers'}</span>
                        <button onClick={() => setLayer3DOpen(false)} className="text-[#7DA9CF] hover:text-white">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="hud-light-bridge p-1.5 space-y-2">
                        <LayerToggle />
                        <ConfidenceSlider />
                        {!physicalTruthMode && <GasThresholdSlider />}
                      </div>
                    </div>
                  )}
                </div>

                {/* 全景复位 */}
                <button
                  onClick={() => flyTo({ position: [0, 0, 0], fitAll: true })}
                  className="hud-pill py-1.5 px-2.5 text-[11px]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{isZh ? '复位' : 'Reset'}</span>
                </button>

                {/* 应急模拟（Mock） */}
                {isMockMode && (
                  <div className="relative">
                    <button
                      onClick={() => { setSim3DOpen((v) => !v); setLayer3DOpen(false); }}
                      className={`hud-pill py-1.5 px-2.5 text-[11px] ${
                        mockEmergency !== 'none'
                          ? 'bg-[#FF4D4F]/85 text-white border-[#FF8585] animate-pulse'
                          : 'text-[#FFB4A2]'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{isZh ? '演练' : 'Drill'}</span>
                    </button>
                    {sim3DOpen && (
                      <div className="absolute bottom-11 right-0 w-[180px] hud-panel p-2 space-y-1.5 shadow-2xl">
                        <button
                          onClick={() => { setMockEmergency('fire'); setSim3DOpen(false); }}
                          className="w-full px-2.5 py-2 rounded-md text-left flex items-center gap-2 text-[11.5px] text-[#FFD6D6] bg-[#FF4D4F]/18"
                        >
                          <Flame className="w-3.5 h-3.5 text-[#FF4D4F]" />
                          <span>{isZh ? '模拟着火' : 'Fire'}</span>
                        </button>
                        <button
                          onClick={() => { setMockEmergency('rib_spall'); setSim3DOpen(false); }}
                          className="w-full px-2.5 py-2 rounded-md text-left flex items-center gap-2 text-[11.5px] text-[#FFE0C2] bg-[#FF8C1A]/18"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-[#FF8C1A]" />
                          <span>{isZh ? '模拟片帮' : 'Rib Spall'}</span>
                        </button>
                        {mockEmergency !== 'none' && (
                          <button
                            onClick={() => { setMockEmergency('none'); setSim3DOpen(false); }}
                            className="w-full px-2.5 py-1.5 rounded-md text-center text-[11px] text-[#9CC7E8]"
                          >
                            {isZh ? '解除报警' : 'Clear'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : tab === 'ai' ? (
          <div className="w-full h-full p-2.5 flex flex-col">
            <div className="flex-1 min-h-0 hud-panel overflow-hidden hud-light-bridge bg-[#051830]/92">
              {chatPanel}
            </div>
          </div>
        ) : (
          <div className="w-full h-full overflow-y-auto p-3.5 space-y-3.5">
            {/* 紧急模拟横幅（在应急页内已有完整指挥卡，其余页面展示快捷横幅） */}
            {emergencyInfo && tab !== 'emergency' && (
              <div
                className="rounded-xl p-3 space-y-2 shadow-lg"
                style={{
                  background: `${emergencyInfo.color}24`,
                  borderLeft: `3px solid ${emergencyInfo.color}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-white min-w-0">
                    <Siren className="w-4 h-4 shrink-0 animate-pulse" style={{ color: emergencyInfo.color }} />
                    <span className="truncate">{isZh ? emergencyInfo.titleZh : emergencyInfo.titleEn}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setTab('emergency')}
                      className="text-[11px] px-2.5 py-0.5 rounded-md font-semibold text-white"
                      style={{ background: emergencyInfo.color }}
                    >
                      {isZh ? '处置' : 'Respond'}
                    </button>
                    <button
                      onClick={() => setMockEmergency('none')}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-black/35 text-white"
                    >
                      {isZh ? '解除' : 'Clear'}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-[#FFE0E0]">
                  {isZh ? emergencyInfo.locationZh : emergencyInfo.locationEn}
                </p>
              </div>
            )}

            {tab === 'overview' && (
              <>
                {/* 综合风险态势速览卡（直达风险页） */}
                <button
                  onClick={() => setTab('risk')}
                  className="w-full text-left hud-panel p-3.5 flex items-center justify-between gap-3"
                  style={{ borderColor: `${riskBadge.color}44` }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: riskBadge.color }} />
                      <span className="text-[13px] font-bold text-white">
                        {isZh ? '矿井风险态势' : 'Mine Risk Status'}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                        style={{ background: `${riskBadge.color}28`, color: riskBadge.color }}
                      >
                        {isZh ? riskBadge.zh : riskBadge.en}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9CC7E8] truncate">
                      {riskOverview.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        className="text-[20px] font-mono font-extrabold leading-none tabular-nums"
                        style={{ color: riskBadge.color }}
                      >
                        {riskOverview.score}
                      </div>
                      <div className="text-[9.5px] text-[#7DA9CF] mt-0.5">
                        {isZh ? '安全分' : 'Score'}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7DA9CF]" />
                  </div>
                </button>

                {/* 4 项核心 KPI */}
                <div className="grid grid-cols-2 gap-3">
                  <MobileKpi
                    label={isZh ? '监测节点' : 'Nodes'}
                    value={(summary.totalNodes || stats?.totalNodes || 0).toLocaleString()}
                    color="#00D4FF"
                  />
                  <MobileKpi
                    label={isZh ? '平均 CH₄' : 'Avg CH₄'}
                    value={`${summary.avgPrimary}%`}
                    color={summary.avgPrimary >= gasThreshold ? '#FF4D4F' : '#10E896'}
                  />
                  <MobileKpi
                    label={isZh ? '超限测点' : 'Over Limit'}
                    value={summary.overThreshold}
                    color={summary.overThreshold > 0 ? '#FF4D4F' : '#10E896'}
                  />
                  <MobileKpi
                    label={isZh ? '待处置告警' : 'Open Alerts'}
                    value={unackCount}
                    color={dangerAlertCount > 0 ? '#FF4D4F' : unackCount > 0 ? '#FFAE33' : '#10E896'}
                  />
                </div>

                {/* 双指标趋势卡片 */}
                {ch4Series.length > 1 && (
                  <div className="hud-panel p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[12px] gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8F4FF]">
                        <TrendingUp className="w-4 h-4 text-[#00D4FF]" />
                        {isZh ? '近 2.5 小时 CH₄ / 温度' : 'CH₄ & Temp (2.5h)'}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                        <span className="text-[#00D4FF]">{latestCh4.toFixed(2)}%</span>
                        {tempSeries.length > 0 && (
                          <span className="text-[#FFAE33]">{latestTemp.toFixed(1)}°C</span>
                        )}
                      </div>
                    </div>
                    <MiniDualTrendChart primary={ch4Series} secondary={tempSeries} />
                  </div>
                )}

                {/* 实测覆盖率 */}
                <div className="hud-panel p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8F4FF]">
                      <ShieldCheck className="w-4 h-4 text-[#10E896]" />
                      {isZh ? '实测覆盖率与真实性边界' : 'Coverage & Truth Boundary'}
                    </span>
                    <span className="font-mono font-bold text-[#10E896]">
                      {Math.round(coverage.measuredPct * 100)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#061C38] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#00A8FF] to-[#10E896]"
                      style={{ width: `${Math.round(coverage.measuredPct * 100)}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    <div className="rounded-lg bg-[#061D3A]/70 py-1.5">
                      <div className="text-[14px] font-mono font-bold text-[#FFAE33]">{coverage.unknownPathPoints}</div>
                      <div className="text-[10px] text-[#8EB7DC]">{isZh ? '未探明' : 'Unknown'}</div>
                    </div>
                    <div className="rounded-lg bg-[#061D3A]/70 py-1.5">
                      <div className="text-[14px] font-mono font-bold text-[#00D4FF]">{coverage.aiInferredFindings}</div>
                      <div className="text-[10px] text-[#8EB7DC]">{isZh ? 'AI 推断' : 'AI'}</div>
                    </div>
                    <div className="rounded-lg bg-[#061D3A]/70 py-1.5">
                      <div className="text-[14px] font-mono font-bold text-[#10E896]">{coverage.humanVerifiedFindings}</div>
                      <div className="text-[10px] text-[#8EB7DC]">{isZh ? '已复核' : 'Verified'}</div>
                    </div>
                  </div>
                </div>

                {/* 风险与应急快捷入口 */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setTab('risk')}
                    className="hud-panel p-3 text-left flex flex-col gap-1"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#FFAE33]">
                      <ShieldAlert className="w-4 h-4" />
                      {isZh ? '风险区段排查' : 'Risk Zones'}
                    </span>
                    <span className="text-[10.5px] text-[#8EB7DC]">
                      {isZh ? `${riskOverview.dangerZones} 个高危区段` : `${riskOverview.dangerZones} critical zones`}
                    </span>
                  </button>
                  <button
                    onClick={() => setTab('emergency')}
                    className="hud-panel p-3 text-left flex flex-col gap-1"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#FF6B6B]">
                      <Siren className="w-4 h-4" />
                      {isZh ? '应急处置中心' : 'Emergency'}
                    </span>
                    <span className="text-[10.5px] text-[#8EB7DC]">
                      {isZh ? `${unackCount} 条待确认告警` : `${unackCount} open alerts`}
                    </span>
                  </button>
                </div>

                {/* Mock 应急模拟 */}
                {isMockMode && (
                  <div className="hud-panel p-3.5 space-y-2.5">
                    <div className="text-[12px] font-semibold text-[#E8F4FF]">
                      {isZh ? '应急模拟演练（Mock）' : 'Emergency Simulation'}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        onClick={() => { setMockEmergency('fire'); setTab('emergency'); }}
                        className="py-2.5 rounded-lg bg-[#FF4D4F]/20 text-[#FFD6D6] text-[12px] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Flame className="w-4 h-4 text-[#FF4D4F]" />
                        {isZh ? '模拟着火' : 'Fire'}
                      </button>
                      <button
                        onClick={() => { setMockEmergency('rib_spall'); setTab('emergency'); }}
                        className="py-2.5 rounded-lg bg-[#FF8C1A]/20 text-[#FFE0C2] text-[12px] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <ShieldAlert className="w-4 h-4 text-[#FF8C1A]" />
                        {isZh ? '模拟片帮' : 'Rib Spall'}
                      </button>
                    </div>
                  </div>
                )}

                {/* 按需开启 3D 按钮 */}
                <button
                  onClick={() => setShow3D(true)}
                  className="w-full hud-panel py-3.5 px-4 flex items-center justify-between text-[13px] font-semibold text-[#7CEBFF] bg-gradient-to-r from-[#0A3466]/80 to-[#062246]/80"
                >
                  <span className="inline-flex items-center gap-2">
                    <Box className="w-4 h-4" />
                    {isZh ? '开启交互式 3D 数字孪生视图' : 'Open Interactive 3D Twin'}
                  </span>
                  <span className="text-[12px] font-mono">→</span>
                </button>
              </>
            )}

            {tab === 'risk' && (
              <MobileRiskTab
                onLocateIn3D={locateIn3D}
                onJumpEmergency={() => setTab('emergency')}
              />
            )}

            {tab === 'emergency' && (
              <MobileEmergencyTab onLocateIn3D={locateIn3D} />
            )}

            {tab === 'devices' && (
              <MobileDevicesTab onLocateIn3D={locateIn3D} />
            )}
          </div>
        )}

        {/* AI 飞越提示条：在未打开 3D 的页面收到飞越目标时，提供一键点击进入 3D 观看飞越 */}
        {activeFlyBanner && !show3D && !hasSelection && (
          <div className="absolute left-3 right-16 bottom-3 z-30 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleOpenPendingFly}
              data-testid="mobile-ai-fly-banner"
              className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#06315E]/95 to-[#0A4E8C]/95 border border-[#00D4FF]/60 shadow-[0_8px_24px_rgba(0,0,0,0.5)] text-[11.5px] text-white"
            >
              <span className="truncate flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-[#7CEBFF] shrink-0" />
                <span className="truncate">
                  {isZh
                    ? `AI 定位：${activeFlyBanner.region || '目标区域'}`
                    : `AI target: ${activeFlyBanner.region || 'Target zone'}`}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-[#7CEBFF]">
                {isZh ? '查看 3D →' : '3D →'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPendingFlyTarget(null)}
              aria-label={isZh ? '关闭定位提示' : 'Dismiss target'}
              className="w-8 h-8 rounded-lg bg-[#041830]/90 border border-[#6EC8FF]/30 text-[#9CC7E8] hover:text-white flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 通用底部上滑详情抽屉（列表页与 3D 页均可查看风险 / 机器人 / 监控详情） */}
        {hasSelection && (
          <div
            data-testid="mobile-3d-detail-sheet"
            className={`absolute left-2 right-2 bottom-2 z-40 hud-panel flex flex-col overflow-hidden shadow-[0_-10px_32px_rgba(0,0,0,0.68)] transition-all duration-200 ${
              sheetExpanded ? 'h-[72%]' : 'h-[48%]'
            }`}
          >
            <div className="hud-panel-title py-2 px-3 shrink-0 gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10E896] animate-pulse shrink-0" />
              <span className="text-[12px] font-semibold truncate flex-1">{detailTitle}</span>
              {!show3D && activeLocatePosition && (
                <button
                  type="button"
                  onClick={() => locateIn3D(activeLocatePosition, activeLocateRegion, 5)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00A8FF]/25 text-[#7CEBFF] text-[10.5px] font-semibold shrink-0"
                >
                  <Box className="w-3 h-3" />
                  <span>{isZh ? '3D 定位' : '3D'}</span>
                </button>
              )}
              <button
                onClick={() => setSheetExpanded((v) => !v)}
                className="p-1 rounded hover:bg-[#00D4FF]/20 text-[#9CC7E8] hover:text-white"
                title={isZh ? (sheetExpanded ? '收起' : '展开') : (sheetExpanded ? 'Collapse' : 'Expand')}
              >
                {sheetExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
              <button
                onClick={() => { clearSelection(); setSheetExpanded(false); }}
                className="p-1 rounded hover:bg-[#00D4FF]/20 text-[#9CC7E8] hover:text-white"
                title={isZh ? '关闭详情' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto hud-light-bridge bg-[#051830]/94 p-1">
              {selectedMonitor ? <MonitorDetailPanel /> : <FractureDetailPanel />}
            </div>
          </div>
        )}

        {/* 其他界面（非 AI 页或 3D 视图内）的 AI 悬浮球 */}
        {(show3D || tab !== 'ai') && !hasSelection && (
          <div className="absolute bottom-3 right-3 z-50 flex flex-col items-end">
            {aiPopoverOpen && (
              <div
                data-testid="mobile-ai-popover"
                className="mb-2 w-[calc(100vw-24px)] max-w-[380px] h-[54vh] max-h-[420px] hud-panel flex flex-col overflow-hidden shadow-2xl"
              >
                <div className="hud-panel-title py-2 px-3 shrink-0">
                  <Bot className="w-3.5 h-3.5 text-[#00D4FF]" />
                  <span className="text-[12px] font-semibold">
                    {isZh ? 'AI 巡检助手' : 'AI Assistant'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAiPopoverOpen(false);
                      setShow3D(false);
                      setTab('ai');
                    }}
                    className="ml-auto text-[10.5px] font-normal text-[#7CEBFF] hover:text-white mr-2"
                  >
                    {isZh ? '展开全屏 →' : 'Full View →'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiPopoverOpen(false)}
                    className="text-[#9CC7E8] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden hud-light-bridge bg-[#051830]/94">
                  {chatPanel}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setAiPopoverOpen((v) => !v)}
              data-testid="mobile-ai-fab"
              className="w-11 h-11 rounded-full bg-gradient-to-br from-[#00D4FF] to-[#0055CC] text-white border border-[#9CEEFF] shadow-[0_0_20px_rgba(0,212,255,0.55)] flex items-center justify-center active:scale-95 transition-transform"
              title={isZh ? '呼出 AI 巡检助手' : 'Open AI Assistant'}
            >
              {aiPopoverOpen ? <X className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
            </button>
          </div>
        )}
      </main>

      {/* 底部移动导航栏（5 项核心功能，适配 iPhone 安全区） */}
      <nav className="shrink-0 grid grid-cols-5 bg-[#031224]/98 border-t border-[#00D4FF]/22 pb-[env(safe-area-inset-bottom)]">
        {[
          { key: 'overview' as MobileTab, label: isZh ? '总览' : 'Home', Icon: Activity, badge: 0, pulse: false },
          { key: 'risk' as MobileTab, label: isZh ? '风险' : 'Risk', Icon: ShieldAlert, badge: riskOverview.dangerZones, pulse: false },
          { key: 'emergency' as MobileTab, label: isZh ? '应急' : 'Alerts', Icon: Siren, badge: unackCount, pulse: mockEmergency !== 'none' },
          { key: 'devices' as MobileTab, label: isZh ? '设备' : 'Devices', Icon: Cpu, badge: 0, pulse: false },
          { key: 'ai' as MobileTab, label: isZh ? 'AI' : 'AI', Icon: Bot, badge: 0, pulse: false },
        ].map(({ key, label, Icon, badge, pulse }) => {
          const active = !show3D && tab === key;
          return (
            <button
              key={key}
              onClick={() => { setShow3D(false); setAiPopoverOpen(false); setTab(key); }}
              className={`relative h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10.5px] transition-colors ${
                active ? 'text-[#00D4FF] font-semibold' : pulse ? 'text-[#FF6B6B]' : 'text-[#7DA9CF]'
              }`}
            >
              <Icon className={`w-4 h-4 ${pulse ? 'animate-pulse' : ''}`} />
              <span>{label}</span>
              {(badge > 0 || pulse) && (
                <span
                  className={`absolute top-1.5 right-[18%] min-w-[15px] h-[15px] px-1 rounded-full bg-[#FF4D4F] text-white text-[9px] font-mono font-bold flex items-center justify-center ${
                    pulse ? 'animate-pulse' : ''
                  }`}
                >
                  {pulse && badge === 0 ? '!' : badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function MobileKpi({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="hud-panel p-3.5">
      <div className="text-[11px] text-[#8EB7DC]">{label}</div>
      <div className="mt-1 text-[21px] font-mono font-bold tabular-nums leading-tight" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

function MiniDualTrendChart({ primary, secondary }: { primary: number[]; secondary: number[] }) {
  const W = 300;
  const H = 68;
  const toPaths = (values: number[]) => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const line = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * W;
        const y = H - 6 - ((v - min) / span) * (H - 12);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { line, area: `${line} L${W},${H} L0,${H} Z` };
  };

  const p = toPaths(primary);
  const s = secondary.length > 1 ? toPaths(secondary) : null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-[68px]">
      <defs>
        <linearGradient id="mobileCh4Grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00D4FF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#00D4FF" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {s && <path d={s.line} fill="none" stroke="#FFAE33" strokeWidth="1.5" opacity="0.8" />}
      <path d={p.area} fill="url(#mobileCh4Grad)" />
      <path d={p.line} fill="none" stroke="#00D4FF" strokeWidth="2" />
    </svg>
  );
}
