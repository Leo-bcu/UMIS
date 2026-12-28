import { useEffect, useState } from 'react';
import {
  Bot,
  Eye,
  Flame,
  Layers,
  Maximize2,
  Play,
  RefreshCw,
  Ruler,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import { TopBar } from './TopBar';
import { ComplianceBar } from './ComplianceBar';
import { SceneSwitchProgress } from './SceneSwitchProgress';
import { MeasurementToolbar } from './MeasurementToolbar';
import { OverviewLeftHUD, OverviewRightHUD } from '../dashboard/OverviewHUD';
import { DevicesWorkspace, SafetyWorkspace } from '../dashboard/Workspaces';
import { MockEmergencyOverlay } from '../dashboard/MockEmergencyOverlay';
import { MobileLayout } from '../dashboard/MobileLayout';
import { isMockMode } from '../../api/config';
import { FractureDetailPanel } from '../control-panel/FractureDetailPanel';
import { MonitorDetailPanel } from '../control-panel/MonitorDetailPanel';
import { LayerToggle } from '../control-panel/LayerToggle';
import { ConfidenceSlider } from '../control-panel/ConfidenceSlider';
import { GasThresholdSlider } from '../control-panel/GasThresholdSlider';
import { AIActionAuditPanel } from '../control-panel/AIActionAuditPanel';
import { useSceneStore } from '../../store/useSceneStore';
import { getLocalizedSceneObjectLabel, getSceneSemantics } from '../../lib/sceneSemantics';
import { fetchFractures } from '../../api/fractureApi';
import { t } from '../../domain/i18nCatalog';
import { TooltipProvider } from '../ui/tooltip';

interface MainLayoutProps {
  controlPanel: React.ReactNode;
  scene3D: React.ReactNode;
  chatPanel: React.ReactNode;
  watermark?: React.ReactNode;
}

export function MainLayout({ scene3D, chatPanel, watermark }: MainLayoutProps) {
  const cameraInfo = useSceneStore((s) => s.cameraInfo);
  const scenario = useSceneStore((s) => s.scenario);
  const dataSource = useSceneStore((s) => s.dataSource);
  const setFractures = useSceneStore((s) => s.setFractures);
  const locale = useSceneStore((s) => s.locale);
  const activeNav = useSceneStore((s) => s.activeNav);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);
  const aiPopoverOpen = useSceneStore((s) => s.aiPopoverOpen);
  const setAiPopoverOpen = useSceneStore((s) => s.setAiPopoverOpen);
  const selectedRobot = useSceneStore((s) => s.selectedRobot);
  const selectedMonitor = useSceneStore((s) => s.selectedMonitor);
  const selectedFracture = useSceneStore((s) => s.selectedFracture);
  const aiDetailSide = useSceneStore((s) => s.aiDetailSide);
  const clearSelection = useSceneStore((s) => s.clearSelection);
  const physicalTruthMode = useSceneStore((s) => s.physicalTruthMode);
  const setPhysicalTruthMode = useSceneStore((s) => s.setPhysicalTruthMode);
  const setLayer = useSceneStore((s) => s.setLayer);
  const flyTo = useSceneStore((s) => s.flyTo);
  const refreshMonitorFrames = useSceneStore((s) => s.refreshMonitorFrames);
  const playbackActive = useSceneStore((s) => s.playbackActive);
  const startPlayback = useSceneStore((s) => s.startPlayback);
  const stopPlayback = useSceneStore((s) => s.stopPlayback);
  const mockEmergency = useSceneStore((s) => s.mockEmergency);
  const setMockEmergency = useSceneStore((s) => s.setMockEmergency);

  const [layerOpen, setLayerOpen] = useState(false);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [mockSimOpen, setMockSimOpen] = useState(false);

  // Esc 快捷键关闭底部控制浮层
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setLayerOpen(false);
      setMeasureOpen(false);
      setMockSimOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 启动及切换数据源时自动加载裂缝网络数据（原由 ScenarioSelector 触发）
  useEffect(() => {
    let cancelled = false;
    fetchFractures(scenario).then((loaded) => {
      if (!cancelled) {
        setFractures(loaded);
      }
    });
    return () => { cancelled = true; };
  }, [dataSource, scenario, setFractures]);

  const semantics = getSceneSemantics(scenario);
  const compassAngle = Math.atan2(cameraInfo.x, cameraInfo.z) * (180 / Math.PI);
  const hasSelection = Boolean(selectedMonitor || selectedRobot || selectedFracture);

  // 动态详情标题 — 严格按当前选中对象类型显示，避免显示“巷道裂隙详情”覆盖监控/机器人
  const detailTitle = selectedMonitor
    ? (locale === 'zh-CN' ? '监控器详情' : 'Monitor Details')
    : selectedRobot
      ? (locale === 'zh-CN' ? '机器人详情' : 'Robot Details')
      : locale === 'zh-CN'
        ? `${semantics.objectLabel}${t('panel.objectDetails', locale)}`
        : `${getLocalizedSceneObjectLabel(scenario, locale)} Details`;

  const togglePhysicalTruth = () => {
    const next = !physicalTruthMode;
    if (next) {
      setLayer('fractures', false);
      setLayer('gasHeatmap', false);
      setLayer('tempHeatmap', false);
      setLayer('poi', false);
      setLayer('pointCloud', true);
      setLayer('rockMass', true);
      setLayer('robots', true);
    } else {
      setLayer('fractures', true);
      setLayer('gasHeatmap', true);
      setLayer('poi', true);
    }
    setPhysicalTruthMode(next);
  };

  return (
    <TooltipProvider delayDuration={200}>
      {/* 移动端专属布局（< 768px，3D 孪生作为按钮按需开启） */}
      <MobileLayout scene3D={scene3D} chatPanel={chatPanel} watermark={watermark} />

      {/* 桌面 / 笔记本自适应布局（>= 768px） */}
      <div className="hidden md:flex w-full h-full flex-col overflow-hidden bg-[#041022]">
        <SceneSwitchProgress />
        <TopBar />

        {/* 主画布区：3D 场景始终全屏常驻，切换视图不重建 WebGL */}
        <div className="flex-1 relative overflow-hidden min-h-0 hud-grid-bg">
          {/* 底层：常驻 3D 场景（AI 巡检模式下自动避让右侧对话舱，确保飞越目标居中可见） */}
          <div
            data-tour="scene-3d"
            className={`absolute inset-y-0 left-0 z-0 transition-all duration-300 ${
              activeNav === 'ai' ? 'right-[332px] lg:right-[372px] xl:right-[412px]' : 'right-0'
            }`}
          >
            {scene3D}
            {watermark}
            <div className="scan-overlay" />
          </div>

          {/* 顶部微弱科技暗角 */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#041022]/65 to-transparent z-[5]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#041022]/70 to-transparent z-[5]" />

          {/* 动态指南针 — 总览与 AI 巡检时展示 */}
          {(activeNav === 'overview' || activeNav === 'ai') && (
            <div
              className={`absolute top-3 z-20 pointer-events-none transition-all duration-300 ${
                activeNav === 'overview' ? 'left-[244px] lg:left-[268px] xl:left-[296px]' : 'left-4'
              }`}
            >
              <div className="glass-panel px-2 py-1.5 flex items-center gap-2">
                <div className="w-7 h-7 rounded-full border border-[#00D4FF]/40 flex items-center justify-center relative">
                  <span className="text-[8px] text-[#00D4FF] absolute top-0">N</span>
                  <span className="text-[8px] text-[#7DA9CF] absolute bottom-0">S</span>
                  <div
                    className="w-0.5 h-2.5 bg-[#00D4FF] absolute top-1 left-1/2 -translate-x-1/2 origin-bottom transition-transform duration-100 shadow-[0_0_6px_#00D4FF]"
                    style={{ transform: `translateX(-50%) rotate(${compassAngle}deg)` }}
                  />
                </div>
                <div className="leading-tight">
                  <div className="text-[9px] text-[#00D4FF] font-semibold">
                    {locale === 'zh-CN' ? '煤矿瓦斯' : 'COAL GAS'}
                  </div>
                  <div className="text-[8px] font-mono text-[#7DA9CF]">
                    {cameraInfo.dist.toFixed(0)}m
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
           * 视图 1：态势总览（全屏 3D + 左右 3+3 浮动 HUD 面板）
           * ========================================================= */}
          {activeNav === 'overview' && (
            <>
              {/* 左侧 3 个浮动面板（适配笔记本 1280px 至大屏 1920px） */}
              <aside data-tour="left-hud" className="absolute top-3 left-3 bottom-14 w-[224px] lg:w-[248px] xl:w-[280px] z-20 pointer-events-auto">
                <OverviewLeftHUD />
              </aside>

              {/* 右侧：有选中对象时临时滑出详情抽屉，否则展示 3 个浮动总览面板 */}
              <aside
                data-tour="detail-panel"
                className="absolute top-3 right-3 bottom-14 w-[232px] lg:w-[258px] xl:w-[290px] z-20 pointer-events-auto flex flex-col"
              >
                {hasSelection ? (
                  <div className="hud-panel h-full flex flex-col overflow-hidden">
                    <div className="hud-panel-title">
                      <span className="w-2 h-2 rounded-full bg-[#10E896] shadow-[0_0_8px_#10E896] animate-pulse" />
                      <div data-testid="detail-panel-title" className="text-[12px] font-semibold truncate flex-1">
                        {detailTitle}
                      </div>
                      <button
                        onClick={clearSelection}
                        className="p-1 rounded hover:bg-[#00D4FF]/20 text-[#9CC7E8] hover:text-white"
                        title={locale === 'zh-CN' ? '返回总览' : 'Back to Overview'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto hud-light-bridge bg-[#051830]/85 p-1">
                      {selectedMonitor ? <MonitorDetailPanel /> : <FractureDetailPanel />}
                    </div>
                  </div>
                ) : (
                  <OverviewRightHUD />
                )}
              </aside>

              {/* 底部居中悬浮快捷控制条（不使用 overflow-x-auto，避免裁剪向上弹出的浮层） */}
              <div data-tour="quick-bar" className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 lg:gap-1.5 xl:gap-2 flex-nowrap pointer-events-auto [&_button.hud-pill]:px-2.5 [&_button.hud-pill]:xl:px-3.5 [&_button.hud-pill]:py-1.5 [&_button.hud-pill]:xl:py-2 [&_button.hud-pill]:text-[11px] [&_button.hud-pill]:xl:text-[12px]">
                {/* 图层与阈值浮层 */}
                <div className="relative">
                  <button
                    onClick={() => { setLayerOpen((v) => !v); setMeasureOpen(false); }}
                    className={`hud-pill ${layerOpen ? 'hud-pill-active' : ''}`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{locale === 'zh-CN' ? '图层控制' : 'Layers'}</span>
                  </button>
                  {layerOpen && (
                    <div className="absolute bottom-10 left-0 w-[285px] max-h-[420px] overflow-y-auto hud-panel p-2.5 space-y-2.5 shadow-2xl">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#E8F4FF] pb-1 border-b border-[#00D4FF]/20">
                        <span>{locale === 'zh-CN' ? '图层与显示参数' : 'Layers & Thresholds'}</span>
                        <button onClick={() => setLayerOpen(false)} className="text-[#7DA9CF] hover:text-white">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="hud-light-bridge p-2 space-y-2">
                        <LayerToggle />
                        <ConfidenceSlider />
                        {!physicalTruthMode && <GasThresholdSlider />}
                      </div>
                    </div>
                  )}
                </div>

                {/* 测量工具浮层（F1-F4 快捷键始终有效） */}
                <div className="relative">
                  <button
                    onClick={() => { setMeasureOpen((v) => !v); setLayerOpen(false); }}
                    className={`hud-pill ${measureOpen ? 'hud-pill-active' : ''}`}
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>{locale === 'zh-CN' ? '测量工具' : 'Measure'}</span>
                  </button>
                  {measureOpen && (
                    <div className="absolute bottom-10 left-1/2 -translate-x-1/2 hud-panel p-2 shadow-2xl">
                      <div className="hud-light-bridge px-2 py-1.5">
                        <MeasurementToolbar />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={togglePhysicalTruth}
                  className={`hud-pill ${physicalTruthMode ? 'hud-pill-active' : ''}`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{locale === 'zh-CN' ? '物理真值' : 'Truth'}</span>
                </button>

                <button
                  onClick={() => (playbackActive ? stopPlayback() : startPlayback())}
                  className={`hud-pill ${playbackActive ? 'hud-pill-active' : ''}`}
                >
                  {playbackActive ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{locale === 'zh-CN' ? (playbackActive ? '结束回放' : '任务回放') : (playbackActive ? 'Stop' : 'Replay')}</span>
                </button>

                <button
                  onClick={() => flyTo({ position: [0, 0, 0], fitAll: true })}
                  className="hud-pill"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{locale === 'zh-CN' ? '全景复位' : 'Fit All'}</span>
                </button>

                <button onClick={refreshMonitorFrames} className="hud-pill">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{locale === 'zh-CN' ? '刷新监控' : 'Refresh'}</span>
                </button>

                {isMockMode && (
                  <div className="relative">
                    <button
                      onClick={() => { setMockSimOpen((v) => !v); setLayerOpen(false); setMeasureOpen(false); }}
                      data-testid="mock-emergency-trigger"
                      className={`hud-pill ${
                        mockEmergency !== 'none'
                          ? 'bg-[#FF4D4F]/85 text-white border-[#FF8585] shadow-[0_0_16px_rgba(255,77,79,0.55)] animate-pulse'
                          : 'text-[#FFB4A2]'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{locale === 'zh-CN' ? '应急模拟' : 'Sim Alert'}</span>
                    </button>

                    {mockSimOpen && (
                      <div className="absolute bottom-12 right-0 w-[230px] hud-panel p-2 space-y-1.5 shadow-2xl">
                        <div className="px-2 py-1 text-[11px] font-semibold text-[#D2ECFF] border-b border-[#6EC8FF]/15">
                          {locale === 'zh-CN' ? 'Mock 紧急态势演练' : 'Mock Emergency Modes'}
                        </div>
                        <button
                          onClick={() => { setMockEmergency('fire'); setMockSimOpen(false); }}
                          data-testid="sim-mode-fire"
                          className="w-full px-2.5 py-2 rounded-md text-left flex items-center gap-2 text-[12px] text-[#FFD6D6] bg-[#FF4D4F]/15 hover:bg-[#FF4D4F]/32 transition-colors"
                        >
                          <Flame className="w-4 h-4 text-[#FF4D4F] shrink-0" />
                          <span>{locale === 'zh-CN' ? '模拟着火（CO / 高温）' : 'Fire (CO / Temp)'}</span>
                        </button>
                        <button
                          onClick={() => { setMockEmergency('rib_spall'); setMockSimOpen(false); }}
                          data-testid="sim-mode-rib-spall"
                          className="w-full px-2.5 py-2 rounded-md text-left flex items-center gap-2 text-[12px] text-[#FFE0C2] bg-[#FF8C1A]/15 hover:bg-[#FF8C1A]/32 transition-colors"
                        >
                          <ShieldAlert className="w-4 h-4 text-[#FF8C1A] shrink-0" />
                          <span>{locale === 'zh-CN' ? '模拟片帮（微震 / 位移）' : 'Rib Spall (Seismic)'}</span>
                        </button>
                        {mockEmergency !== 'none' && (
                          <button
                            onClick={() => { setMockEmergency('none'); setMockSimOpen(false); }}
                            className="w-full px-2.5 py-1.5 rounded-md text-center text-[11px] text-[#9CC7E8] hover:text-white hover:bg-[#0A2E5A]/70 transition-colors"
                          >
                            {locale === 'zh-CN' ? '解除模拟报警' : 'Clear Simulation'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* =========================================================
           * 视图 2：设备管理（重构后的深蓝科技风工作台）
           * ========================================================= */}
          {activeNav === 'devices' && <DevicesWorkspace />}

          {/* =========================================================
           * 视图 3：AI 巡检（左侧 3D + 选中详情浮窗，右侧固定停靠 AI 舱）
           * ========================================================= */}
          {activeNav === 'ai' && (
            <>
              {hasSelection && (
                <aside
                  data-tour="ai-detail-panel"
                  className={`absolute top-16 bottom-14 w-[260px] lg:w-[290px] xl:w-[320px] z-20 pointer-events-auto flex flex-col ${
                    aiDetailSide === 'right'
                      ? 'right-[344px] lg:right-[384px] xl:right-[424px]'
                      : 'left-3'
                  }`}
                >
                  <div className="hud-panel h-full flex flex-col overflow-hidden shadow-2xl">
                    <div className="hud-panel-title">
                      <span className="w-2 h-2 rounded-full bg-[#10E896] shadow-[0_0_8px_#10E896] animate-pulse" />
                      <div data-testid="detail-panel-title" className="text-[12px] font-semibold truncate flex-1">
                        {detailTitle}
                      </div>
                      <button
                        onClick={clearSelection}
                        className="p-1 rounded hover:bg-[#00D4FF]/20 text-[#9CC7E8] hover:text-white"
                        title={locale === 'zh-CN' ? '关闭详情' : 'Close Details'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto hud-light-bridge bg-[#051830]/88 p-1">
                      {selectedMonitor ? <MonitorDetailPanel /> : <FractureDetailPanel />}
                    </div>
                  </div>
                </aside>
              )}

              <aside className="absolute top-3 right-3 bottom-3 w-[320px] lg:w-[360px] xl:w-[400px] z-20 flex flex-col gap-2">
                <div className="hud-panel flex-[7] min-h-0 flex flex-col overflow-hidden">
                  <div className="hud-panel-title">
                    <Bot className="w-3.5 h-3.5 text-[#00D4FF]" />
                    <span>{locale === 'zh-CN' ? 'AI 智能巡检指挥舱' : 'AI Patrol Console'}</span>
                    <button
                      onClick={() => setActiveNav('overview')}
                      className="ml-auto text-[10px] font-normal text-[#7CEBFF] hover:text-white"
                    >
                      {locale === 'zh-CN' ? '返回总览' : 'Overview'}
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-hidden hud-light-bridge bg-[#051830]/90">
                    {chatPanel}
                  </div>
                </div>

                <div className="hud-panel flex-[3] min-h-[120px] flex flex-col overflow-hidden">
                  <div className="hud-panel-title">
                    <span>{locale === 'zh-CN' ? 'AI 操作审计与撤销' : 'AI Action Audit'}</span>
                  </div>
                  <div className="flex-1 overflow-y-auto hud-light-bridge p-2">
                    <AIActionAuditPanel />
                  </div>
                </div>
              </aside>
            </>
          )}

          {/* =========================================================
           * 视图 4：安全态势（重构后的深蓝科技风工作台）
           * ========================================================= */}
          {activeNav === 'safety' && <SafetyWorkspace />}

          {/* 应急模拟报警横幅（Mock 模式触发后全局即时展示） */}
          <MockEmergencyOverlay />

          {/* =========================================================
           * 双态 AI 悬浮球（非 AI 巡检页时出现在右下角）
           * ========================================================= */}
          {activeNav !== 'ai' && (
            <div className="absolute bottom-3 right-3 z-40">
              {aiPopoverOpen && (
                <div className="mb-2 w-[360px] h-[380px] hud-panel flex flex-col overflow-hidden shadow-2xl">
                  <div className="hud-panel-title">
                    <Bot className="w-3.5 h-3.5 text-[#00D4FF]" />
                    <span>{locale === 'zh-CN' ? 'AI 巡检助手' : 'AI Assistant'}</span>
                    <button
                      onClick={() => setActiveNav('ai')}
                      className="ml-auto text-[10px] font-normal text-[#7CEBFF] hover:text-white mr-2"
                    >
                      {locale === 'zh-CN' ? '展开全高 →' : 'Expand →'}
                    </button>
                    <button
                      onClick={() => setAiPopoverOpen(false)}
                      className="text-[#9CC7E8] hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-hidden hud-light-bridge bg-[#051830]/92">
                    {chatPanel}
                  </div>
                </div>
              )}

              <button
                onClick={() => setAiPopoverOpen(!aiPopoverOpen)}
                data-testid="ai-launcher-ball"
                data-tour="ai-fab"
                className="w-11 h-11 rounded-full bg-gradient-to-br from-[#00D4FF] to-[#0055CC] text-white border border-[#9CEEFF] shadow-[0_0_20px_rgba(0,212,255,0.55)] flex items-center justify-center hover:scale-105 transition-transform ml-auto"
                title={locale === 'zh-CN' ? '呼出 AI 巡检助手' : 'Open AI Assistant'}
              >
                <Bot className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        <ComplianceBar />
      </div>
    </TooltipProvider>
  );
}

