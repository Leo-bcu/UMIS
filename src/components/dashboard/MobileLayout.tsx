import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Box,
  Cpu,
  Flame,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wifi,
  X,
} from 'lucide-react';
import { useSceneStore } from '../../store/useSceneStore';
import { useSceneStats } from '../../hooks/useSceneStats';
import { useAllMonitors, useRobotStats } from '../../hooks/useRobots';
import { useSensorTrend } from '../../hooks/useSensorTrend';
import { useAlerts } from '../../hooks/useAlerts';
import { buildSceneMetricSummary } from '../../domain/sceneMetricSummary';
import { summarizeExplorationCoverage } from '../../domain/findingCoverage';
import { localizeAlertCopy } from '../../lib/alertLocale';
import { isMockMode } from '../../api/config';
import { EMERGENCY_SCENARIOS, MockEmergencyOverlay } from './MockEmergencyOverlay';

type MobileTab = 'overview' | 'devices' | 'alerts' | 'ai';

interface MobileLayoutProps {
  scene3D: React.ReactNode;
  chatPanel: React.ReactNode;
  watermark?: React.ReactNode;
}

export function MobileLayout({ scene3D, chatPanel, watermark }: MobileLayoutProps) {
  const [tab, setTab] = useState<MobileTab>('overview');
  const [show3D, setShow3D] = useState(false);

  const locale = useSceneStore((s) => s.locale);
  const scenario = useSceneStore((s) => s.scenario);
  const dataSource = useSceneStore((s) => s.dataSource);
  const fractures = useSceneStore((s) => s.fractures);
  const findings = useSceneStore((s) => s.findings);
  const gasThreshold = useSceneStore((s) => s.gasThreshold);
  const acknowledgedAlertIds = useSceneStore((s) => s.acknowledgedAlertIds);
  const acknowledgeAlert = useSceneStore((s) => s.acknowledgeAlert);
  const mockEmergency = useSceneStore((s) => s.mockEmergency);
  const setMockEmergency = useSceneStore((s) => s.setMockEmergency);

  const { data: stats } = useSceneStats();
  const { data: trend } = useSensorTrend('2.5h');
  const { data: robotStats } = useRobotStats(dataSource, scenario);
  const { data: monitors } = useAllMonitors(dataSource, scenario);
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

  const isZh = locale === 'zh-CN';
  const ch4Series = trend?.ch4 ?? [];
  const latestCh4 = ch4Series.length ? ch4Series[ch4Series.length - 1] : 0;

  return (
    <div className="md:hidden w-full h-full flex flex-col bg-[#041022] text-[#EBF6FF] overflow-hidden">
      {/* 移动端精致科技顶栏 */}
      <header className="h-[60px] shrink-0 px-3.5 flex items-center justify-between gap-2.5 bg-gradient-to-b from-[#082B54] to-[#04152A] border-b border-[#00D4FF]/25 shadow-[0_4px_20px_rgba(0,0,0,0.45)]">
        <div className="flex items-center gap-2.5 min-w-0">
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
        </div>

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
          </div>
        ) : tab === 'ai' ? (
          <div className="w-full h-full p-2.5 flex flex-col">
            <div className="flex-1 min-h-0 hud-panel overflow-hidden hud-light-bridge bg-[#051830]/92">
              {chatPanel}
            </div>
          </div>
        ) : (
          <div className="w-full h-full overflow-y-auto p-3.5 space-y-3.5">
            {/* 紧急模拟横幅 */}
            {emergencyInfo && (
              <div
                className="rounded-xl p-3.5 space-y-1.5 shadow-lg"
                style={{
                  background: `${emergencyInfo.color}24`,
                  borderLeft: `3px solid ${emergencyInfo.color}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-white truncate">
                    {isZh ? emergencyInfo.titleZh : emergencyInfo.titleEn}
                  </span>
                  <button
                    onClick={() => setMockEmergency('none')}
                    className="text-[11px] px-2.5 py-0.5 rounded-md bg-black/35 text-white shrink-0"
                  >
                    {isZh ? '解除' : 'Clear'}
                  </button>
                </div>
                <p className="text-[11.5px] text-[#FFE0E0]">
                  {isZh ? emergencyInfo.locationZh : emergencyInfo.locationEn}
                </p>
              </div>
            )}

            {tab === 'overview' && (
              <>
                {/* 4 项核心 KPI */}
                <div className="grid grid-cols-2 gap-3">
                  <MobileKpi label={isZh ? '监测节点' : 'Nodes'} value={(summary.totalNodes || stats?.totalNodes || 0).toLocaleString()} color="#00D4FF" />
                  <MobileKpi label={isZh ? '平均 CH₄' : 'Avg CH₄'} value={`${summary.avgPrimary}%`} color={summary.avgPrimary >= gasThreshold ? '#FF4D4F' : '#10E896'} />
                  <MobileKpi label={isZh ? '平均温度' : 'Avg Temp'} value={`${summary.avgTemperature}°C`} color="#FFAE33" />
                  <MobileKpi label={isZh ? '超限测点' : 'Over Limit'} value={summary.overThreshold} color={summary.overThreshold > 0 ? '#FF4D4F' : '#10E896'} />
                </div>

                {/* 迷你趋势卡片 */}
                {ch4Series.length > 1 && (
                  <div className="hud-panel p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8F4FF]">
                        <TrendingUp className="w-4 h-4 text-[#00D4FF]" />
                        {isZh ? '近 2.5 小时 CH₄ 趋势' : 'CH₄ Trend (2.5h)'}
                      </span>
                      <span className="font-mono font-bold text-[#00D4FF]">{latestCh4.toFixed(2)}%</span>
                    </div>
                    <MiniTrendChart values={ch4Series} />
                  </div>
                )}

                {/* 实测覆盖率 */}
                <div className="hud-panel p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8F4FF]">
                      <ShieldCheck className="w-4 h-4 text-[#10E896]" />
                      {isZh ? '实测覆盖率' : 'Coverage'}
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

                {/* Mock 应急模拟 */}
                {isMockMode && (
                  <div className="hud-panel p-3.5 space-y-2.5">
                    <div className="text-[12px] font-semibold text-[#E8F4FF]">
                      {isZh ? '应急模拟演练（Mock）' : 'Emergency Simulation'}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        onClick={() => setMockEmergency('fire')}
                        className="py-2.5 rounded-lg bg-[#FF4D4F]/20 text-[#FFD6D6] text-[12px] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Flame className="w-4 h-4 text-[#FF4D4F]" />
                        {isZh ? '模拟着火' : 'Fire'}
                      </button>
                      <button
                        onClick={() => setMockEmergency('rib_spall')}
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

            {tab === 'devices' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <MobileKpi label={isZh ? '在线机器人' : 'Online'} value={robotStats?.online ?? 0} color="#10E896" />
                  <MobileKpi label={isZh ? '低电预警' : 'Low Bat'} value={robotStats?.lowBattery ?? 0} color="#FFAE33" />
                  <MobileKpi label={isZh ? '故障 / 离线' : 'Err / Off'} value={(robotStats?.error ?? 0) + (robotStats?.offline ?? 0)} color="#FF6B6B" />
                  <MobileKpi label={isZh ? '平均电量' : 'Avg Bat'} value={`${robotStats?.avgBattery ?? 0}%`} color="#00D4FF" />
                </div>

                <div className="hud-panel p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#E8F4FF]">
                    <span>{isZh ? '监控节点列表' : 'Monitor Nodes'}</span>
                    <span className="font-mono text-[#7CEBFF]">{monitors?.length ?? 0}</span>
                  </div>
                  {(monitors ?? []).map((m) => (
                    <div key={m.id} className="rounded-lg bg-[#061D3A]/72 px-3 py-2.5 flex items-center justify-between text-[12px]">
                      <div className="min-w-0 pr-2">
                        <div className="font-mono font-bold text-white flex items-center gap-1.5">
                          <Wifi className="w-3.5 h-3.5 text-[#00D4FF]" />
                          {m.id}
                        </div>
                        <div className="text-[11px] text-[#8EB7DC] truncate mt-0.5">{m.task}</div>
                      </div>
                      <span className="font-mono font-semibold text-[#10E896] shrink-0">{m.battery}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'alerts' && (
              <div className="space-y-2.5">
                {(alerts ?? []).map((alert) => {
                  const localized = localizeAlertCopy(alert, locale, scenario);
                  const isAck = acknowledgedAlertIds.includes(alert.id);
                  const color = alert.level === 'danger' ? '#FF4D4F' : alert.level === 'warning' ? '#FFAE33' : '#00D4FF';
                  return (
                    <div
                      key={alert.id}
                      className={`rounded-xl p-3.5 bg-[#072244]/82 ${isAck ? 'opacity-55' : ''}`}
                      style={{ borderLeft: `3px solid ${color}` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-white truncate">{localized.title}</span>
                        {!isAck && (
                          <button
                            onClick={() => acknowledgeAlert(alert.id)}
                            className="px-2.5 py-0.5 rounded-md bg-[#10E896]/20 text-[#10E896] text-[11px] shrink-0"
                          >
                            {isZh ? '确认' : 'Ack'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[#9CC7E8]">{localized.description}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 底部移动导航栏（适配 iPhone 刘海安全区） */}
      <nav className="shrink-0 grid grid-cols-4 bg-[#031224]/98 border-t border-[#00D4FF]/22 pb-[env(safe-area-inset-bottom)]">
        {[
          { key: 'overview' as MobileTab, label: isZh ? '总览' : 'Home', Icon: Activity, badge: 0 },
          { key: 'devices' as MobileTab, label: isZh ? '设备' : 'Devices', Icon: Cpu, badge: 0 },
          { key: 'alerts' as MobileTab, label: isZh ? '告警' : 'Alerts', Icon: AlertTriangle, badge: unackCount },
          { key: 'ai' as MobileTab, label: isZh ? 'AI 助手' : 'AI', Icon: Bot, badge: 0 },
        ].map(({ key, label, Icon, badge }) => {
          const active = !show3D && tab === key;
          return (
            <button
              key={key}
              onClick={() => { setShow3D(false); setTab(key); }}
              className={`relative h-[54px] flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                active ? 'text-[#00D4FF] font-semibold' : 'text-[#7DA9CF]'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span>{label}</span>
              {badge > 0 && (
                <span className="absolute top-1.5 right-[24%] min-w-[16px] h-[16px] px-1 rounded-full bg-[#FF4D4F] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                  {badge > 99 ? '99+' : badge}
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

function MiniTrendChart({ values }: { values: number[] }) {
  const W = 300;
  const H = 64;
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
  const area = `${line} L${W},${H} L0,${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-[64px]">
      <defs>
        <linearGradient id="mobileCh4Grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00D4FF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#00D4FF" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#mobileCh4Grad)" />
      <path d={line} fill="none" stroke="#00D4FF" strokeWidth="2" />
    </svg>
  );
}
