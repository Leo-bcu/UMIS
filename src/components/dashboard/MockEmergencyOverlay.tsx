import { useEffect, useMemo } from 'react';
import { AlertOctagon, Crosshair, Flame, ShieldAlert, X } from 'lucide-react';
import { useSceneStore } from '../../store/useSceneStore';

export type MockEmergencyMode = 'none' | 'fire' | 'rib_spall';

export interface EmergencyScenarioInfo {
  mode: Exclude<MockEmergencyMode, 'none'>;
  titleZh: string;
  titleEn: string;
  badgeZh: string;
  badgeEn: string;
  locationZh: string;
  locationEn: string;
  summaryZh: string;
  summaryEn: string;
  adviceZh: string;
  adviceEn: string;
  color: string;
  metrics: { labelZh: string; labelEn: string; value: string; danger?: boolean }[];
}

export const EMERGENCY_SCENARIOS: Record<Exclude<MockEmergencyMode, 'none'>, EmergencyScenarioInfo> = {
  fire: {
    mode: 'fire',
    titleZh: '重大紧急告警：井下疑似着火',
    titleEn: 'CRITICAL: Underground Fire Suspected',
    badgeZh: '一级火灾预警 · MOCK 演练',
    badgeEn: 'LEVEL-1 FIRE · MOCK',
    locationZh: '北翼回风巷 · F-009 异常高温区',
    locationEn: 'North Return Airway · F-009 Hotspot',
    summaryZh: '多传感器联动监测到 CO 浓度与环境温度急剧上升，伴随 CH₄ 局部异常波动，高度疑似巷道自燃/电气火情。',
    summaryEn: 'Multi-sensor fusion detected spiking CO and temperature with localized CH4 fluctuations, indicating a possible fire.',
    adviceZh: '立即启动应急预案：切断受影响区段电源，通知人员沿逆风方向紧急撤离，并调派消防机器人抵近复核火源温度。',
    adviceEn: 'Activate emergency plan: isolate power, evacuate personnel upwind, and dispatch inspection robots to verify the source.',
    color: '#FF4D4F',
    metrics: [
      { labelZh: 'CO 浓度', labelEn: 'CO', value: '186 ppm', danger: true },
      { labelZh: '局部温度', labelEn: 'Temp', value: '94.6 °C', danger: true },
      { labelZh: 'CH₄ 浓度', labelEn: 'CH₄', value: '2.38 %', danger: true },
      { labelZh: '烟雾/异常置信', labelEn: 'Conf', value: '96 %' },
    ],
  },
  rib_spall: {
    mode: 'rib_spall',
    titleZh: '重大紧急告警：采掘工作面片帮风险',
    titleEn: 'CRITICAL: Coal Rib Spalling Risk',
    badgeZh: '一级岩体失稳 · MOCK 演练',
    badgeEn: 'LEVEL-1 SPALLING · MOCK',
    locationZh: '主运巷南翼帮壁 · F-001 应力集中段',
    locationEn: 'South Haulage Roadway · F-001 Stress Zone',
    summaryZh: '微震事件频次与声发射能量连续超过警戒阈值，煤壁水平位移突增，监测到高风险片帮及局部冒顶先兆。',
    summaryEn: 'Microseismic count and acoustic emission spiked beyond thresholds with rapid rib displacement, signaling spalling risk.',
    adviceZh: '立即停止受影响区域作业并撤出人员，架设临时支护与警戒带，持续跟踪微震及裂缝开度演化趋势。',
    adviceEn: 'Halt operations and evacuate the zone immediately. Install temporary support and monitor microseismic trends.',
    color: '#FF8C1A',
    metrics: [
      { labelZh: '微震频次', labelEn: 'Microseismic', value: '28 次/h', danger: true },
      { labelZh: '煤壁位移', labelEn: 'Displacement', value: '42.8 mm', danger: true },
      { labelZh: '主应力 σ₁', labelEn: 'Stress σ₁', value: '31.4 MPa', danger: true },
      { labelZh: '声发射幅值', labelEn: 'AE', value: '640 mV' },
    ],
  },
};

/** 播放轻量的 Web Audio 紧急报警双音（失败静默降级，不阻塞 UI） */
function playEmergencyBeep(mode: Exclude<MockEmergencyMode, 'none'>) {
  try {
    const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const freq = mode === 'fire' ? 880 : 620;
    const notes = [0, 0.22, 0.44];
    for (const startOffset of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.08, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + 0.17);
    }
    setTimeout(() => { void ctx.close().catch(() => undefined); }, 900);
  } catch {
    // 浏览器阻止自动播放时静默忽略
  }
}

export function MockEmergencyOverlay() {
  const mode = useSceneStore((s) => s.mockEmergency);
  const setMockEmergency = useSceneStore((s) => s.setMockEmergency);
  const fractures = useSceneStore((s) => s.fractures);
  const flyTo = useSceneStore((s) => s.flyTo);
  const highlightWithTimer = useSceneStore((s) => s.highlightWithTimer);
  const locale = useSceneStore((s) => s.locale);

  const info = mode === 'none' ? null : EMERGENCY_SCENARIOS[mode];

  // 计算模拟风险点 3D 坐标
  const targetPosition = useMemo<[number, number, number] | null>(() => {
    if (mode === 'none') return null;
    const targetId = mode === 'fire' ? 'F-009' : 'F-001';
    const fracture = fractures.find((f) => f.id === targetId) ?? fractures[0];
    if (!fracture) return mode === 'fire' ? [-12, 2, -18] : [8, 1, 6];
    const midIdx = Math.floor(fracture.path.length / 2);
    return fracture.path[midIdx] ?? fracture.nodes[0]?.position ?? [0, 0, 0];
  }, [mode, fractures]);

  // 触发模拟时立即报警 + 飞越定位 + 高亮风险球
  useEffect(() => {
    if (mode === 'none' || !targetPosition) return;
    playEmergencyBeep(mode);
    flyTo({ position: targetPosition, region: `mock-${mode}`, zoom: 'close' });
    highlightWithTimer(targetPosition, 6, 15000);
  }, [mode, targetPosition, flyTo, highlightWithTimer]);

  if (!info || !targetPosition) return null;

  const isZh = locale === 'zh-CN';
  const Icon = mode === 'fire' ? Flame : ShieldAlert;

  return (
    <div
      data-testid="mock-emergency-banner"
      className="fixed top-[68px] md:top-[72px] left-1/2 -translate-x-1/2 z-[180] w-[540px] max-w-[94vw] pointer-events-auto animate-fade-in"
    >
      <div
        className="rounded-xl p-3 md:p-3.5 backdrop-blur-xl shadow-[0_14px_44px_rgba(0,0,0,0.65)] max-h-[68vh] overflow-y-auto"
        style={{
          background: mode === 'fire'
            ? 'linear-gradient(135deg, rgba(68, 12, 16, 0.94) 0%, rgba(28, 8, 14, 0.92) 100%)'
            : 'linear-gradient(135deg, rgba(68, 34, 8, 0.94) 0%, rgba(28, 14, 6, 0.92) 100%)',
          border: `1px solid ${info.color}99`,
          boxShadow: `0 0 28px ${info.color}44, 0 14px 40px rgba(0,0,0,0.6)`,
        }}
      >
        <div className="flex items-start gap-2.5 md:gap-3">
          <div
            className="w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center shrink-0 animate-pulse"
            style={{ background: `${info.color}28`, color: info.color }}
          >
            <Icon className="w-4 h-4 md:w-5 md:h-5" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 md:gap-2 flex-wrap">
              <span className="text-[13px] md:text-[14px] font-bold text-white tracking-wide leading-snug">
                {isZh ? info.titleZh : info.titleEn}
              </span>
              <span
                className="px-1.5 py-0.5 rounded text-[9.5px] md:text-[10px] font-mono font-semibold"
                style={{ background: `${info.color}30`, color: '#FFD6D6' }}
              >
                {isZh ? info.badgeZh : info.badgeEn}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#FFD9C8]">
              <AlertOctagon className="w-3.5 h-3.5 shrink-0" style={{ color: info.color }} />
              <span className="leading-snug">{isZh ? info.locationZh : info.locationEn}</span>
            </div>

            <p className="mt-1.5 text-[11px] md:text-[11.5px] leading-relaxed text-[#F2E4E4]">
              {isZh ? info.summaryZh : info.summaryEn}
            </p>

            {/* 综合指标：移动端 2×2，桌面端 4 列 */}
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5 md:gap-2">
              {info.metrics.map((m) => (
                <div key={m.labelZh} className="rounded-md bg-black/30 px-2 py-1.5">
                  <div className="text-[9.5px] text-[#D8BDBD] truncate">{isZh ? m.labelZh : m.labelEn}</div>
                  <div
                    className="text-[12.5px] md:text-[13px] font-mono font-bold tabular-nums mt-0.5"
                    style={{ color: m.danger ? info.color : '#FFFFFF' }}
                  >
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            {/* 处置建议与操作：移动端自动换行避免截断 */}
            <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-white/10">
              <p className="flex-1 text-[10.5px] leading-relaxed text-[#FFD8C2] sm:truncate" title={isZh ? info.adviceZh : info.adviceEn}>
                <strong className="text-white">{isZh ? '处置建议：' : 'Action: '}</strong>
                {isZh ? info.adviceZh : info.adviceEn}
              </p>
              <div className="flex items-center gap-2 shrink-0 justify-end">
                <button
                  onClick={() => {
                    flyTo({ position: targetPosition, region: `mock-${mode}`, zoom: 'close' });
                    highlightWithTimer(targetPosition, 6, 10000);
                  }}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:py-1 rounded-md bg-white/12 text-white text-[11px] hover:bg-white/22 transition-colors"
                >
                  <Crosshair className="w-3 h-3" />
                  {isZh ? '再次定位' : 'Locate'}
                </button>
                <button
                  onClick={() => setMockEmergency('none')}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 md:py-1 rounded-md text-white text-[11px] font-semibold hover:brightness-110 transition-all"
                  style={{ background: info.color }}
                >
                  <X className="w-3 h-3" />
                  {isZh ? '解除报警' : 'Clear'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
