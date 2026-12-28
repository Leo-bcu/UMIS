import { useMemo, useState } from 'react';
import { Bot, Camera, Crosshair, Search, Wifi, WifiOff } from 'lucide-react';
import { useSceneStore } from '../../../store/useSceneStore';
import { useAllMonitors, useAllRobots, useMonitorStats, useRobotStats } from '../../../hooks/useRobots';
import { localizeTask } from '../../../lib/taskLocale';
import type { MonitorStatus, RobotStatus } from '../../../types';

interface MobileDevicesTabProps {
  onLocateIn3D: (position: [number, number, number], region: string, radius?: number) => void;
}

const ROBOT_STATUS_META: Record<RobotStatus, { zh: string; en: string; color: string }> = {
  online: { zh: '在线', en: 'Online', color: '#10E896' },
  low_battery: { zh: '低电', en: 'Low Bat', color: '#FFAE33' },
  error: { zh: '故障', en: 'Error', color: '#FF4D4F' },
  offline: { zh: '离线', en: 'Offline', color: '#8CA3B8' },
  maintenance: { zh: '维护', en: 'Maint.', color: '#4DA6FF' },
};

const MONITOR_STATUS_META: Record<MonitorStatus, { zh: string; en: string; color: string }> = {
  online: { zh: '在线', en: 'Online', color: '#10E896' },
  warning: { zh: '预警', en: 'Warn', color: '#FFAE33' },
  offline: { zh: '离线', en: 'Offline', color: '#FF6B6B' },
  maintenance: { zh: '维护', en: 'Maint.', color: '#4DA6FF' },
};

export function MobileDevicesTab({ onLocateIn3D }: MobileDevicesTabProps) {
  const [deviceType, setDeviceType] = useState<'robots' | 'monitors'>('robots');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const locale = useSceneStore((s) => s.locale);
  const dataSource = useSceneStore((s) => s.dataSource);
  const scenario = useSceneStore((s) => s.scenario);
  const openRobotDetail = useSceneStore((s) => s.openRobotDetail);
  const openMonitorDetail = useSceneStore((s) => s.openMonitorDetail);

  const { data: robotStats } = useRobotStats(dataSource, scenario);
  const { data: monitorStats } = useMonitorStats(dataSource, scenario);
  const { data: robots } = useAllRobots(dataSource, scenario);
  const { data: monitors } = useAllMonitors(dataSource, scenario);

  const isZh = locale === 'zh-CN';

  const filteredRobots = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (robots ?? [])
      .filter((r) => statusFilter === 'all' || r.status === statusFilter)
      .filter((r) => !q || r.id.toLowerCase().includes(q) || r.task.toLowerCase().includes(q))
      .slice(0, 40);
  }, [robots, statusFilter, query]);

  const filteredMonitors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (monitors ?? [])
      .filter((m) => statusFilter === 'all' || m.status === statusFilter)
      .filter((m) => !q || m.id.toLowerCase().includes(q) || m.task.toLowerCase().includes(q));
  }, [monitors, statusFilter, query]);

  const statusTabs =
    deviceType === 'robots'
      ? (['all', 'online', 'low_battery', 'error', 'offline'] as const)
      : (['all', 'online', 'warning', 'offline'] as const);

  return (
    <div className="space-y-3.5" data-testid="mobile-devices-tab">
      {/* KPI */}
      <div className="grid grid-cols-2 gap-3">
        <div className="hud-panel p-3.5">
          <div className="text-[11px] text-[#8EB7DC]">{isZh ? '在线机器人' : 'Online Robots'}</div>
          <div className="mt-1 text-[21px] font-mono font-bold text-[#10E896] tabular-nums leading-tight">
            {robotStats?.online ?? 0}
            <span className="text-[11px] font-normal text-[#7EB1DC] ml-1">/{robotStats?.total ?? 0}</span>
          </div>
        </div>
        <div className="hud-panel p-3.5">
          <div className="text-[11px] text-[#8EB7DC]">{isZh ? '异常 / 离线' : 'Err / Off'}</div>
          <div className="mt-1 text-[21px] font-mono font-bold text-[#FF6B6B] tabular-nums leading-tight">
            {(robotStats?.error ?? 0) + (robotStats?.offline ?? 0)}
          </div>
        </div>
        <div className="hud-panel p-3.5">
          <div className="text-[11px] text-[#8EB7DC]">{isZh ? '监控预警' : 'Cam Warn'}</div>
          <div className="mt-1 text-[21px] font-mono font-bold text-[#FFAE33] tabular-nums leading-tight">
            {monitorStats?.warning ?? 0}
          </div>
        </div>
        <div className="hud-panel p-3.5">
          <div className="text-[11px] text-[#8EB7DC]">{isZh ? '平均电量' : 'Avg Bat'}</div>
          <div className="mt-1 text-[21px] font-mono font-bold text-[#00D4FF] tabular-nums leading-tight">
            {robotStats?.avgBattery ?? 0}%
          </div>
        </div>
      </div>

      {/* 设备类型切换 */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#061D3A]/85">
        <button
          onClick={() => { setDeviceType('robots'); setStatusFilter('all'); }}
          className={`py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 ${
            deviceType === 'robots' ? 'bg-[#00D4FF]/22 text-white' : 'text-[#8EB7DC]'
          }`}
        >
          <Bot className="w-4 h-4" />
          {isZh ? '机器人集群' : 'Robots'}
        </button>
        <button
          onClick={() => { setDeviceType('monitors'); setStatusFilter('all'); }}
          className={`py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 ${
            deviceType === 'monitors' ? 'bg-[#00D4FF]/22 text-white' : 'text-[#8EB7DC]'
          }`}
        >
          <Camera className="w-4 h-4" />
          {isZh ? '监控器节点' : 'Monitors'}
        </button>
      </div>

      {/* 搜索与筛选 */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7DA9CF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              deviceType === 'robots'
                ? isZh ? '搜索机器人编号或任务...' : 'Search robot ID or task...'
                : isZh ? '搜索监控节点编号...' : 'Search monitor ID...'
            }
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#051B38]/90 text-[12px] text-[#EBF6FF] placeholder:text-[#668EB3] border border-[#6EC8FF]/18 focus:outline-none focus:border-[#00D4FF]/55"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {statusTabs.map((st) => {
            const active = statusFilter === st;
            const label =
              st === 'all'
                ? isZh ? '全部' : 'All'
                : deviceType === 'robots'
                  ? ROBOT_STATUS_META[st as RobotStatus][isZh ? 'zh' : 'en']
                  : MONITOR_STATUS_META[st as MonitorStatus][isZh ? 'zh' : 'en'];
            return (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-[11px] shrink-0 transition-all ${
                  active ? 'bg-[#00D4FF]/24 text-white font-semibold' : 'bg-[#061D3A]/80 text-[#8EB7DC]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 设备列表 */}
      <div className="hud-panel p-3 space-y-2">
        {deviceType === 'robots'
          ? filteredRobots.map((r) => {
              const st = ROBOT_STATUS_META[r.status];
              return (
                <div
                  key={r.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openRobotDetail(r)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openRobotDetail(r);
                    }
                  }}
                  className="rounded-lg bg-[#061D3A]/76 active:bg-[#0B305C]/90 px-3 py-2.5 space-y-1.5 cursor-pointer transition-colors"
                  style={{ borderLeft: `3px solid ${st.color}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-bold text-[12.5px] text-white">{r.id}</span>
                      <span className="text-[10px]" style={{ color: st.color }}>
                        {isZh ? st.zh : st.en}
                      </span>
                      {r.meshConnected ? (
                        <Wifi className="w-3.5 h-3.5 text-[#10E896]" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5 text-[#FF6B6B]/80" />
                      )}
                    </div>
                    <span className="font-mono text-[11.5px] font-semibold text-[#E8F4FF]">
                      {r.battery}%
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8EB7DC] truncate">
                    {localizeTask(r.task, locale)}
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] font-mono">
                    <span className={r.sensors.ch4 > 1.5 ? 'text-[#FF6B6B]' : 'text-[#00D4FF]'}>
                      CH₄ {r.sensors.ch4.toFixed(2)}%
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openRobotDetail(r);
                        onLocateIn3D(r.position, r.id, 4.5);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#00A8FF]/20 text-[#7CEBFF] font-sans font-semibold"
                    >
                      <Crosshair className="w-3 h-3" />
                      {isZh ? '3D 定位' : 'Locate'}
                    </button>
                  </div>
                </div>
              );
            })
          : filteredMonitors.map((m) => {
              const st = MONITOR_STATUS_META[m.status];
              return (
                <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openMonitorDetail(m)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openMonitorDetail(m);
                    }
                  }}
                  className="rounded-lg bg-[#061D3A]/76 active:bg-[#0B305C]/90 px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  style={{ borderLeft: `3px solid ${st.color}` }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[12.5px] text-white">{m.id}</span>
                      <span className="text-[10px]" style={{ color: st.color }}>
                        {isZh ? st.zh : st.en}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8EB7DC] truncate mt-0.5">
                      {localizeTask(m.task, locale)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="font-mono text-[11px] text-[#10E896]">{m.battery}%</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openMonitorDetail(m);
                        onLocateIn3D(m.position, `monitor-${m.id}`, m.coverageRadius);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#00A8FF]/20 text-[#7CEBFF] text-[10.5px] font-semibold"
                    >
                      <Crosshair className="w-3 h-3" />
                      {isZh ? '定位' : 'Locate'}
                    </button>
                  </div>
                </div>
              );
            })}

        {deviceType === 'robots' && filteredRobots.length === 0 && (
          <div className="py-4 text-center text-[11.5px] text-[#8EB7DC]">
            {isZh ? '未找到匹配的机器人' : 'No matching robots'}
          </div>
        )}
        {deviceType === 'monitors' && filteredMonitors.length === 0 && (
          <div className="py-4 text-center text-[11.5px] text-[#8EB7DC]">
            {isZh ? '未找到匹配的监控节点' : 'No matching monitors'}
          </div>
        )}
      </div>
    </div>
  );
}
