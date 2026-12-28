import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Bot,
  Camera,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Flame,
  MapPin,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react';
import { useSceneStore } from '../../../store/useSceneStore';
import { useAlerts } from '../../../hooks/useAlerts';
import { useAllMonitors, useAllRobots } from '../../../hooks/useRobots';
import { localizeAlertCopy } from '../../../lib/alertLocale';
import { isMockMode } from '../../../api/config';
import { EMERGENCY_SCENARIOS } from '../MockEmergencyOverlay';
import type { AlertType } from '../../../types';

interface MobileEmergencyTabProps {
  onLocateIn3D: (position: [number, number, number], region: string, radius?: number) => void;
}

function formatRelativeTime(timestamp: number, isZh: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return isZh ? '刚刚' : 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isZh ? `${diffMin} 分钟前` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isZh ? `${diffHr} 小时前` : `${diffHr}h ago`;
  return isZh ? `${Math.floor(diffHr / 24)} 天前` : `${Math.floor(diffHr / 24)}d ago`;
}

const ALERT_TYPE_META: Record<AlertType, { zh: string; en: string }> = {
  ch4: { zh: '瓦斯超限', en: 'CH₄ Exceedance' },
  co: { zh: 'CO 异常', en: 'CO Anomaly' },
  o2: { zh: '氧气异常', en: 'O₂ Anomaly' },
  temperature: { zh: '温度异常', en: 'Temperature' },
  battery: { zh: '低电量', en: 'Low Battery' },
  offline: { zh: '设备离线', en: 'Offline' },
  error: { zh: '设备故障', en: 'Fault' },
  signal: { zh: '信号异常', en: 'Signal Loss' },
  fracture: { zh: '裂隙/结构风险', en: 'Structural Risk' },
  system: { zh: '系统提示', en: 'System' },
};

function formatDateTime(timestamp: number, isZh: boolean): string {
  const d = new Date(timestamp);
  return d.toLocaleString(isZh ? 'zh-CN' : 'en-GB', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function MobileEmergencyTab({ onLocateIn3D }: MobileEmergencyTabProps) {
  const [levelFilter, setLevelFilter] = useState<'all' | 'danger' | 'warning' | 'info'>('all');
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null);

  const locale = useSceneStore((s) => s.locale);
  const scenario = useSceneStore((s) => s.scenario);
  const dataSource = useSceneStore((s) => s.dataSource);
  const fractures = useSceneStore((s) => s.fractures);
  const acknowledgedAlertIds = useSceneStore((s) => s.acknowledgedAlertIds);
  const acknowledgeAlert = useSceneStore((s) => s.acknowledgeAlert);
  const acknowledgeAllAlerts = useSceneStore((s) => s.acknowledgeAllAlerts);
  const setSelectedAlertId = useSceneStore((s) => s.setSelectedAlertId);
  const openRobotDetail = useSceneStore((s) => s.openRobotDetail);
  const openMonitorDetail = useSceneStore((s) => s.openMonitorDetail);
  const mockEmergency = useSceneStore((s) => s.mockEmergency);
  const setMockEmergency = useSceneStore((s) => s.setMockEmergency);

  const { data: alerts } = useAlerts(dataSource, scenario);
  const { data: robots } = useAllRobots(dataSource, scenario);
  const { data: monitors } = useAllMonitors(dataSource, scenario);
  const isZh = locale === 'zh-CN';

  const emergencyInfo = mockEmergency === 'none' ? null : EMERGENCY_SCENARIOS[mockEmergency];

  const emergencyPosition = useMemo<[number, number, number] | null>(() => {
    if (mockEmergency === 'none') return null;
    const targetId = mockEmergency === 'fire' ? 'F-009' : 'F-001';
    const fracture = fractures.find((f) => f.id === targetId) ?? fractures[0];
    if (!fracture) return mockEmergency === 'fire' ? [-12, 2, -18] : [8, 1, 6];
    const midIdx = Math.floor(fracture.path.length / 2);
    return fracture.path[midIdx] ?? fracture.nodes[0]?.position ?? [0, 0, 0];
  }, [mockEmergency, fractures]);

  const sortedAlerts = useMemo(() => {
    const list = alerts ?? [];
    const rank = { danger: 0, warning: 1, info: 2 };
    return [...list]
      .filter((a) => levelFilter === 'all' || a.level === levelFilter)
      .sort((a, b) => {
        const ra = acknowledgedAlertIds.includes(a.id) ? 3 : rank[a.level];
        const rb = acknowledgedAlertIds.includes(b.id) ? 3 : rank[b.level];
        return ra - rb || b.timestamp - a.timestamp;
      });
  }, [alerts, levelFilter, acknowledgedAlertIds]);

  const unackIds = useMemo(
    () => (alerts ?? []).filter((a) => !acknowledgedAlertIds.includes(a.id)).map((a) => a.id),
    [alerts, acknowledgedAlertIds]
  );

  const dangerCount = useMemo(
    () => (alerts ?? []).filter((a) => !acknowledgedAlertIds.includes(a.id) && a.level === 'danger').length,
    [alerts, acknowledgedAlertIds]
  );

  return (
    <div className="space-y-3.5" data-testid="mobile-emergency-tab">
      {/* 激活态应急告警卡（与桌面端 MockEmergencyOverlay 同源） */}
      {emergencyInfo && (
        <section
          className="rounded-xl p-3.5 space-y-3 shadow-xl"
          style={{
            background:
              mockEmergency === 'fire'
                ? 'linear-gradient(145deg, rgba(78, 16, 20, 0.96) 0%, rgba(28, 10, 16, 0.95) 100%)'
                : 'linear-gradient(145deg, rgba(76, 38, 10, 0.96) 0%, rgba(30, 14, 6, 0.95) 100%)',
            border: `1px solid ${emergencyInfo.color}99`,
            boxShadow: `0 0 24px ${emergencyInfo.color}33`,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Siren className="w-4 h-4 animate-pulse shrink-0" style={{ color: emergencyInfo.color }} />
                <span className="text-[13px] font-extrabold text-white leading-snug">
                  {isZh ? emergencyInfo.titleZh : emergencyInfo.titleEn}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-[#FFD9C8]">
                <AlertOctagon className="w-3.5 h-3.5 shrink-0" style={{ color: emergencyInfo.color }} />
                <span>{isZh ? emergencyInfo.locationZh : emergencyInfo.locationEn}</span>
              </div>
            </div>
            <span
              className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-semibold shrink-0"
              style={{ background: `${emergencyInfo.color}30`, color: '#FFE3E3' }}
            >
              {isZh ? emergencyInfo.badgeZh : emergencyInfo.badgeEn}
            </span>
          </div>

          <p className="text-[11.5px] leading-relaxed text-[#F5E6E6]">
            {isZh ? emergencyInfo.summaryZh : emergencyInfo.summaryEn}
          </p>

          {/* 2×2 核心异常指标 */}
          <div className="grid grid-cols-2 gap-2">
            {emergencyInfo.metrics.map((m) => (
              <div key={m.labelZh} className="rounded-lg bg-black/32 px-2.5 py-2">
                <div className="text-[10px] text-[#DFC4C4]">{isZh ? m.labelZh : m.labelEn}</div>
                <div
                  className="text-[14px] font-mono font-bold tabular-nums mt-0.5"
                  style={{ color: m.danger ? emergencyInfo.color : '#FFFFFF' }}
                >
                  {m.value}
                </div>
              </div>
            ))}
          </div>

          {/* 处置建议（直接使用 EMERGENCY_SCENARIOS 原文） */}
          <div className="rounded-lg bg-black/28 p-2.5 text-[11.5px] leading-relaxed text-[#FFD8C2]">
            <strong className="text-white">{isZh ? '处置建议：' : 'Action: '}</strong>
            {isZh ? emergencyInfo.adviceZh : emergencyInfo.adviceEn}
          </div>

          {/* 定位与解除 */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                if (emergencyPosition) {
                  onLocateIn3D(emergencyPosition, `mock-${mockEmergency}`, 6);
                }
              }}
              className="py-2 rounded-lg bg-white/15 text-white text-[12px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Crosshair className="w-3.5 h-3.5" />
              {isZh ? '3D 定位风险点' : 'Locate in 3D'}
            </button>
            <button
              onClick={() => setMockEmergency('none')}
              className="py-2 rounded-lg text-white text-[12px] font-semibold flex items-center justify-center gap-1.5"
              style={{ background: emergencyInfo.color }}
            >
              <X className="w-3.5 h-3.5" />
              {isZh ? '解除模拟报警' : 'Clear Alert'}
            </button>
          </div>
        </section>
      )}

      {/* 应急演练入口（Mock 模式，与桌面端底部快捷栏一致） */}
      {isMockMode && (
        <section className="hud-panel p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-white">
              {isZh ? '应急模拟演练（Mock）' : 'Emergency Drills (Mock)'}
            </span>
            {mockEmergency !== 'none' && (
              <button
                onClick={() => setMockEmergency('none')}
                className="text-[11px] text-[#7CEBFF]"
              >
                {isZh ? '复位' : 'Reset'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setMockEmergency('fire')}
              className={`py-2.5 px-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                mockEmergency === 'fire'
                  ? 'bg-[#FF4D4F] text-white ring-1 ring-[#FFD0D0]'
                  : 'bg-[#FF4D4F]/18 text-[#FFD6D6]'
              }`}
            >
              <Flame className="w-4 h-4 shrink-0" />
              {isZh ? '模拟着火' : 'Fire Drill'}
            </button>
            <button
              onClick={() => setMockEmergency('rib_spall')}
              className={`py-2.5 px-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                mockEmergency === 'rib_spall'
                  ? 'bg-[#FF8C1A] text-white ring-1 ring-[#FFE0C2]'
                  : 'bg-[#FF8C1A]/18 text-[#FFE0C2]'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              {isZh ? '模拟片帮' : 'Spall Drill'}
            </button>
          </div>
        </section>
      )}

      {/* 告警管理中心（与桌面端 SafetyWorkspace 同源） */}
      <section className="hud-panel p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
            <AlertTriangle className="w-4 h-4 text-[#FFAE33]" />
            <span>{isZh ? '告警管理中心' : 'Alert Center'}</span>
            {dangerCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#FF4D4F]/25 text-[#FF8C8C] text-[10px] font-mono">
                {dangerCount}
              </span>
            )}
          </div>
          {unackIds.length > 0 && (
            <button
              onClick={() => acknowledgeAllAlerts(unackIds)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#00D4FF]/15 text-[#7CEBFF] text-[11px] font-semibold shrink-0"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              {isZh ? '全部确认' : 'Ack All'}
            </button>
          )}
        </div>

        {/* 等级筛选 */}
        <div className="grid grid-cols-4 gap-1.5">
          {(['all', 'danger', 'warning', 'info'] as const).map((lvl) => {
            const active = levelFilter === lvl;
            const label =
              lvl === 'all'
                ? isZh ? '全部' : 'All'
                : lvl === 'danger'
                  ? isZh ? '危险' : 'Critical'
                  : lvl === 'warning'
                    ? isZh ? '预警' : 'Warn'
                    : isZh ? '提示' : 'Info';
            return (
              <button
                key={lvl}
                onClick={() => setLevelFilter(lvl)}
                className={`py-1.5 rounded-lg text-[11px] transition-all ${
                  active ? 'bg-[#00D4FF]/24 text-white font-semibold' : 'bg-[#051A36]/75 text-[#8EB7DC]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          {sortedAlerts.map((alert) => {
            const localized = localizeAlertCopy(alert, locale, scenario);
            const isAck = acknowledgedAlertIds.includes(alert.id);
            const isExpanded = expandedAlertId === alert.id;
            const color =
              alert.level === 'danger' ? '#FF4D4F' : alert.level === 'warning' ? '#FFAE33' : '#00D4FF';
            const typeLabel = ALERT_TYPE_META[alert.type]?.[isZh ? 'zh' : 'en'] ?? alert.type;
            const linkedRobot = alert.robotId ? (robots ?? []).find((r) => r.id === alert.robotId) : undefined;
            const linkedMonitor = alert.monitorId ? (monitors ?? []).find((m) => m.id === alert.monitorId) : undefined;
            return (
              <div
                key={alert.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  const next = isExpanded ? null : alert.id;
                  setExpandedAlertId(next);
                  setSelectedAlertId(next);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const next = isExpanded ? null : alert.id;
                    setExpandedAlertId(next);
                    setSelectedAlertId(next);
                  }
                }}
                className={`rounded-lg p-3 bg-[#061D3A]/85 active:bg-[#0B305C]/90 space-y-2 cursor-pointer transition-colors ${isAck ? 'opacity-65' : ''}`}
                style={{ borderLeft: `3px solid ${color}` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[9.5px] font-mono px-1 py-0.5 rounded shrink-0"
                        style={{ background: `${color}22`, color }}
                      >
                        {alert.level.toUpperCase()}
                      </span>
                      <span className={`text-[12.5px] font-semibold text-white ${isExpanded ? '' : 'truncate'}`}>
                        {localized.title}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 text-[#7DA9CF]">
                    <span className="text-[10px]">{formatRelativeTime(alert.timestamp, isZh)}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </div>
                </div>

                <p className={`text-[11px] leading-relaxed text-[#9CC7E8] ${isExpanded ? '' : 'line-clamp-2'}`}>
                  {localized.description}
                </p>

                {/* 展开后的完整告警详情 */}
                {isExpanded && (
                  <div
                    className="rounded-lg bg-[#041428]/85 p-2.5 space-y-2 text-[11px] border border-[#6EC8FF]/18"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10.5px]">
                      <div>
                        <span className="text-[#6E9CC7]">{isZh ? '告警类型：' : 'Type: '}</span>
                        <span className="text-[#E8F4FF] font-medium">{typeLabel}</span>
                      </div>
                      <div>
                        <span className="text-[#6E9CC7]">{isZh ? '告警编号：' : 'ID: '}</span>
                        <span className="text-[#E8F4FF] font-mono">{alert.id}</span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#6E9CC7] shrink-0" />
                        <span className="text-[#6E9CC7]">{isZh ? '触发时间：' : 'Time: '}</span>
                        <span className="text-[#E8F4FF] font-mono">{formatDateTime(alert.timestamp, isZh)}</span>
                      </div>
                      {alert.position && (
                        <div className="col-span-2 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#6E9CC7] shrink-0" />
                          <span className="text-[#6E9CC7]">{isZh ? '空间坐标：' : 'Position: '}</span>
                          <span className="text-[#7CEBFF] font-mono">
                            ({alert.position[0].toFixed(1)}, {alert.position[1].toFixed(1)}, {alert.position[2].toFixed(1)})
                          </span>
                        </div>
                      )}
                      {alert.regulationRef && (
                        <div className="col-span-2 flex items-start gap-1">
                          <BookOpen className="w-3 h-3 text-[#FFAE33] shrink-0 mt-0.5" />
                          <span className="text-[#FFE0A6] leading-snug">
                            {isZh ? '依据规程：' : 'Regulation: '}
                            {alert.regulationRef}
                          </span>
                        </div>
                      )}
                    </div>

                    {(linkedRobot || linkedMonitor) && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#6EC8FF]/12">
                        {linkedRobot && (
                          <button
                            type="button"
                            onClick={() => openRobotDetail(linkedRobot)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B3566] text-[#8AEBFF] text-[11px] font-semibold"
                          >
                            <Bot className="w-3 h-3" />
                            {isZh ? `查看机器人 ${linkedRobot.id}` : `Robot ${linkedRobot.id}`}
                          </button>
                        )}
                        {linkedMonitor && (
                          <button
                            type="button"
                            onClick={() => openMonitorDetail(linkedMonitor)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B3566] text-[#8AEBFF] text-[11px] font-semibold"
                          >
                            <Camera className="w-3 h-3" />
                            {isZh ? `查看监控 ${linkedMonitor.id}` : `Monitor ${linkedMonitor.id}`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[10px] text-[#6E9CC7]">
                    {isExpanded
                      ? (isAck ? (isZh ? '已确认处置' : 'Acknowledged') : (isZh ? '待人工确认' : 'Pending review'))
                      : (isZh ? '点击查看详情' : 'Tap for details')}
                  </span>
                  <div className="flex items-center gap-2">
                    {alert.position && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onLocateIn3D(alert.position!, alert.robotId || alert.id, 5);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00A8FF]/18 text-[#7CEBFF] text-[11px] font-semibold"
                      >
                        <Crosshair className="w-3 h-3" />
                        {isZh ? '3D 定位' : 'Locate'}
                      </button>
                    )}
                    {!isAck && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          acknowledgeAlert(alert.id);
                        }}
                        className="px-2.5 py-1 rounded-md bg-[#10E896]/20 text-[#10E896] text-[11px] font-semibold"
                      >
                        {isZh ? '确认' : 'Ack'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {sortedAlerts.length === 0 && (
            <div className="py-4 text-center text-[11.5px] text-[#8EB7DC]">
              {isZh ? '当前筛选下无告警事件' : 'No alerts match this filter'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
