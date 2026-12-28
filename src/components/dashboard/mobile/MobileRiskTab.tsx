import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ClipboardList,
  Crosshair,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useSceneStore } from '../../../store/useSceneStore';
import { useAlerts } from '../../../hooks/useAlerts';
import { useAllRobots } from '../../../hooks/useRobots';
import { summarizeRisk, type RiskLevel } from '../../../domain/riskSummary';
import { buildRoleDashboard } from '../../../domain/roleDashboard';
import { CoverageSummaryCard } from '../../findings/CoverageSummaryCard';
import { FindingList } from '../../findings/FindingList';
import { MissionSnapshotPanel } from '../../control-panel/MissionSnapshotPanel';

interface MobileRiskTabProps {
  onLocateIn3D: (position: [number, number, number], region: string, radius?: number) => void;
  onJumpEmergency: () => void;
}

const RISK_META: Record<RiskLevel, { zh: string; en: string; color: string; bg: string }> = {
  danger: { zh: '高危', en: 'Critical', color: '#FF4D4F', bg: 'rgba(255, 77, 79, 0.18)' },
  warning: { zh: '预警', en: 'Warning', color: '#FF8C1A', bg: 'rgba(255, 140, 26, 0.18)' },
  caution: { zh: '关注', en: 'Caution', color: '#FFAE33', bg: 'rgba(255, 174, 51, 0.16)' },
  safe: { zh: '安全', en: 'Safe', color: '#10E896', bg: 'rgba(16, 232, 150, 0.16)' },
};

export function MobileRiskTab({ onLocateIn3D, onJumpEmergency }: MobileRiskTabProps) {
  const [section, setSection] = useState<'zones' | 'queue' | 'evidence'>('zones');
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');

  const locale = useSceneStore((s) => s.locale);
  const scenario = useSceneStore((s) => s.scenario);
  const dataSource = useSceneStore((s) => s.dataSource);
  const fractures = useSceneStore((s) => s.fractures);
  const findings = useSceneStore((s) => s.findings);
  const selectFracture = useSceneStore((s) => s.selectFracture);

  const { data: robots } = useAllRobots(dataSource, scenario);
  const { data: alerts } = useAlerts(dataSource, scenario);

  const isZh = locale === 'zh-CN';

  const evaluatedZones = useMemo(() => {
    return fractures
      .map((f) => {
        const risk = summarizeRisk(f.sensorReading, scenario, locale);
        const midIdx = Math.floor(f.path.length / 2);
        const position = f.path[midIdx] ?? f.nodes[0]?.position ?? null;
        return { fracture: f, risk, position };
      })
      .sort((a, b) => a.risk.score - b.risk.score);
  }, [fractures, scenario, locale]);

  const dashboard = useMemo(
    () =>
      buildRoleDashboard({
        robots: robots ?? [],
        alerts: alerts ?? [],
        findings,
        fractures,
      }),
    [robots, alerts, findings, fractures]
  );

  const worstRisk = evaluatedZones[0]?.risk ?? null;
  const overallLevel: RiskLevel =
    dashboard.manager.openCriticalCount > 0 || worstRisk?.level === 'danger'
      ? 'danger'
      : worstRisk?.level === 'warning'
        ? 'warning'
        : worstRisk?.level === 'caution'
          ? 'caution'
          : 'safe';
  // 直接展示最危险区段的 summarizeRisk 评分（0-100 规则扣分制），不做平均稀释
  const overallScore = worstRisk?.score ?? 100;
  const meta = RISK_META[overallLevel];

  const counts = useMemo(() => {
    const map: Record<RiskLevel, number> = { danger: 0, warning: 0, caution: 0, safe: 0 };
    for (const item of evaluatedZones) map[item.risk.level] += 1;
    return map;
  }, [evaluatedZones]);

  const visibleZones = useMemo(
    () => evaluatedZones.filter((item) => riskFilter === 'all' || item.risk.level === riskFilter),
    [evaluatedZones, riskFilter]
  );

  return (
    <div className="space-y-3.5" data-testid="mobile-risk-tab">
      {/* 综合风险评估卡 */}
      <section
        className="hud-panel p-3.5 space-y-3"
        style={{
          borderColor: `${meta.color}44`,
          boxShadow: `0 8px 26px rgba(0,0,0,0.4), inset 0 1px 0 ${meta.color}33`,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: meta.color }} />
              <span className="text-[13px] font-bold text-white">
                {isZh ? '综合风险态势评估' : 'Overall Risk Posture'}
              </span>
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#A8CBE8]">
              {worstRisk
                ? isZh
                  ? `最危险区段：${evaluatedZones[0]?.fracture.name} · ${worstRisk.reason}`
                  : `Top risk: ${evaluatedZones[0]?.fracture.name} · ${worstRisk.reason}`
                : isZh
                  ? '暂无可评估的裂隙/巷道测点数据'
                  : 'No zone readings available'}
            </p>
            <p className="mt-1 text-[10px] text-[#7DA9CF] leading-snug">
              {isZh
                ? '评分规则（同桌面端详情面板）：100 分起，按 CH₄ / CO / H₂S / 水压 / 微震 / 温度超限扣分。'
                : 'Rule score (same as desktop detail panel): starts at 100 with deductions for gas, water, microseismic & temp limits.'}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div
              className="text-[24px] font-mono font-extrabold leading-none tabular-nums"
              style={{ color: meta.color }}
            >
              {overallScore}
            </div>
            <span
              className="mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold"
              style={{ background: meta.bg, color: meta.color }}
            >
              {isZh ? meta.zh : meta.en}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 text-center">
          {(['danger', 'warning', 'caution', 'safe'] as RiskLevel[]).map((lvl) => (
            <button
              key={lvl}
              onClick={() => {
                setSection('zones');
                setRiskFilter((prev) => (prev === lvl ? 'all' : lvl));
              }}
              className={`rounded-lg py-1.5 transition-all ${
                riskFilter === lvl && section === 'zones' ? 'ring-1 ring-white/60' : ''
              }`}
              style={{ background: RISK_META[lvl].bg }}
            >
              <div
                className="text-[14px] font-mono font-bold tabular-nums leading-tight"
                style={{ color: RISK_META[lvl].color }}
              >
                {counts[lvl]}
              </div>
              <div className="text-[10px] text-[#CBE2F6] mt-0.5">
                {isZh ? RISK_META[lvl].zh : RISK_META[lvl].en}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#6EC8FF]/12 text-[10.5px]">
          <MiniMetric
            label={isZh ? '高危待审' : 'Critical'}
            value={String(dashboard.manager.openCriticalCount)}
            color={dashboard.manager.openCriticalCount > 0 ? '#FF4D4F' : '#10E896'}
          />
          <MiniMetric
            label={isZh ? '低置信发现' : 'Low Conf'}
            value={String(dashboard.engineerDataQuality.lowConfidenceFindings)}
            color={dashboard.engineerDataQuality.lowConfidenceFindings > 0 ? '#FFAE33' : '#10E896'}
          />
          <MiniMetric
            label={isZh ? '交付就绪度' : 'Readiness'}
            value={`${Math.round(dashboard.manager.exportReadinessPct * 100)}%`}
            color={dashboard.manager.exportReadinessPct < 0.6 ? '#FFAE33' : '#00D4FF'}
          />
        </div>
      </section>

      {/* 子视图切换 */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#061D3A]/85">
        {[
          { key: 'zones' as const, label: isZh ? '风险区段' : 'Zones', Icon: TrendingUp },
          { key: 'queue' as const, label: isZh ? '复核队列' : 'Review', Icon: AlertOctagon },
          { key: 'evidence' as const, label: isZh ? '证据链' : 'Evidence', Icon: ShieldCheck },
        ].map(({ key, label, Icon }) => {
          const active = section === key;
          return (
            <button
              key={key}
              onClick={() => setSection(key)}
              className={`py-2 rounded-lg text-[11.5px] font-semibold flex items-center justify-center gap-1 transition-all ${
                active
                  ? 'bg-[#00D4FF]/22 text-white shadow-[inset_0_1px_0_rgba(160,232,255,0.28)]'
                  : 'text-[#8EB7DC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. 风险区段排行 */}
      {section === 'zones' && (
        <div className="space-y-2.5">
          {riskFilter !== 'all' && (
            <div className="flex items-center justify-between text-[11px] px-1">
              <span className="text-[#9CC7E8]">
                {isZh ? `筛选等级：${RISK_META[riskFilter].zh}` : `Filter: ${RISK_META[riskFilter].en}`}
              </span>
              <button
                onClick={() => setRiskFilter('all')}
                className="text-[#00D4FF] font-semibold"
              >
                {isZh ? '显示全部' : 'Show All'}
              </button>
            </div>
          )}

          {visibleZones.map(({ fracture, risk, position }) => {
            const rm = RISK_META[risk.level];
            return (
              <div
                key={fracture.id}
                role="button"
                tabIndex={0}
                onClick={() => selectFracture(fracture)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectFracture(fracture);
                  }
                }}
                className="rounded-xl p-3 bg-[#072244]/82 active:bg-[#0B305C]/90 space-y-2 cursor-pointer transition-colors"
                style={{ borderLeft: `3px solid ${rm.color}` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12.5px] font-bold text-white truncate">
                        {fracture.name}
                      </span>
                      <span className="text-[10px] font-mono text-[#7EB1DC] shrink-0">
                        {fracture.id}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B8D7F0] mt-0.5 leading-snug">
                      {risk.reason}
                    </p>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-md text-[10.5px] font-mono font-bold shrink-0"
                    style={{ background: rm.bg, color: rm.color }}
                  >
                    {isZh ? rm.zh : rm.en} {risk.score}
                  </span>
                </div>

                {/* 核心指标 3 列 */}
                <div className="grid grid-cols-3 gap-1.5">
                  {risk.primaryMetrics.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-lg bg-[#051830]/75 px-2 py-1.5 text-center"
                    >
                      <div className="text-[9.5px] text-[#83AED3]">{m.label}</div>
                      <div
                        className="text-[12px] font-mono font-bold tabular-nums mt-0.5"
                        style={{ color: m.over ? '#FF6B6B' : '#E8F4FF' }}
                      >
                        {m.value}
                        <span className="text-[9.5px] font-normal ml-0.5">{m.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1 text-[10.5px] text-[#7DA9CF]">
                  <span>
                    {isZh ? `实测节点 ${fracture.nodes.length}` : `${fracture.nodes.length} nodes`}
                    {' · '}
                    {isZh ? `长度 ${fracture.length.toFixed(0)}m` : `${fracture.length.toFixed(0)}m`}
                  </span>
                  {position && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        selectFracture(fracture);
                        onLocateIn3D(position, fracture.id, 5.5);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00A8FF]/20 text-[#7CEBFF] font-semibold"
                    >
                      <Crosshair className="w-3 h-3" />
                      {isZh ? '3D 定位' : 'Locate'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {visibleZones.length === 0 && (
            <div className="hud-panel p-5 text-center text-[12px] text-[#8EB7DC]">
              {isZh ? '当前筛选下无风险区段' : 'No risk zones match this filter'}
            </div>
          )}
        </div>
      )}

      {/* 2. 安全复核队列 */}
      {section === 'queue' && (
        <div className="space-y-2.5">
          <div className="hud-panel p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
                <ClipboardList className="w-4 h-4 text-[#FFAE33]" />
                {isZh ? '待人工复核风险项' : 'Pending Review Queue'}
              </span>
              <span className="font-mono text-[11px] text-[#7CEBFF]">
                {dashboard.safetyQueue.length}
              </span>
            </div>
            <p className="text-[11px] text-[#8EB7DC]">
              {isZh
                ? '汇总未确认高危告警及置信度较低/AI 推断的异常发现，请结合现场复核。'
                : 'Aggregates unacknowledged critical alerts and AI-inferred/low-confidence findings.'}
            </p>
          </div>

          {dashboard.safetyQueue.slice(0, 12).map((item) => {
            const isDanger = item.level === 'danger';
            const color = isDanger ? '#FF4D4F' : '#FFAE33';
            return (
              <div
                key={`${item.source}-${item.id}`}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (item.source === 'alert') {
                    onJumpEmergency();
                  } else {
                    setSection('evidence');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (item.source === 'alert') onJumpEmergency();
                    else setSection('evidence');
                  }
                }}
                className="rounded-xl p-3 bg-[#072244]/82 active:bg-[#0B305C]/90 flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                style={{ borderLeft: `3px solid ${color}` }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                      style={{ background: `${color}25`, color }}
                    >
                      {item.source === 'alert' ? (isZh ? '告警' : 'ALERT') : (isZh ? '发现' : 'FINDING')}
                    </span>
                    <span className="text-[12.5px] font-semibold text-white truncate">
                      {item.title}
                    </span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-[#9CC7E8]">
                    {item.needsReview
                      ? isZh ? '需人工复核确认真实性边界' : 'Requires human verification'
                      : isZh ? '已进入人工边界范围' : 'Within human-verified boundary'}
                  </div>
                </div>
                {item.source === 'alert' ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onJumpEmergency();
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-md bg-[#FF4D4F]/18 text-[#FFB4B4] text-[11px] font-semibold"
                  >
                    {isZh ? '处置' : 'Handle'}
                  </button>
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSection('evidence');
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-md bg-[#00A8FF]/18 text-[#7CEBFF] text-[11px] font-semibold"
                  >
                    {isZh ? '查看证据' : 'Evidence'}
                  </button>
                )}
              </div>
            );
          })}

          {dashboard.safetyQueue.length === 0 && (
            <div className="hud-panel p-5 text-center text-[12px] text-[#10E896]">
              {isZh ? '当前无待复核的高风险项' : 'No pending high-risk items'}
            </div>
          )}
        </div>
      )}

      {/* 3. 真实性边界与证据链 */}
      {section === 'evidence' && (
        <div className="space-y-3 hud-light-bridge">
          <CoverageSummaryCard />
          <MissionSnapshotPanel />
          <div className="hud-panel p-3">
            <FindingList />
          </div>
        </div>
      )}
    </div>
  );
}

function MiniMetric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="text-center">
      <div className="text-[13px] font-mono font-bold tabular-nums" style={{ color }}>
        {value}
      </div>
      <div className="text-[9.5px] text-[#8EB7DC] mt-0.5">{label}</div>
    </div>
  );
}
