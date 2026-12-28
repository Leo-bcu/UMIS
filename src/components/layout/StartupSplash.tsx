import { useEffect, useState } from 'react';
import { useSceneStore } from '../../store/useSceneStore';

const BOOT_STEPS_ZH = [
  '初始化深蓝数字孪生渲染内核...',
  '加载煤矿巷道与瓦斯监测拓扑...',
  '同步机器人集群与监控节点状态...',
  '启动 AI 安全态势评估引擎...',
  '系统就绪',
];

const BOOT_STEPS_EN = [
  'Initializing 3D digital twin engine...',
  'Loading coal mine roadway & gas topology...',
  'Syncing robot swarm & monitor nodes...',
  'Starting AI safety assessment engine...',
  'System ready',
];

export function StartupSplash() {
  const locale = useSceneStore((s) => s.locale);
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 1750;
    let rafId = 0;

    const tick = (now: number) => {
      const ratio = Math.min(1, (now - start) / duration);
      // 缓动曲线让启动进度更丝滑自然
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => setExiting(true), 180);
        setTimeout(() => setHidden(true), 680);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (hidden) return null;

  const isZh = locale === 'zh-CN';
  const steps = isZh ? BOOT_STEPS_ZH : BOOT_STEPS_EN;
  const stepIndex = Math.min(steps.length - 1, Math.floor((progress / 100) * steps.length));

  const dismiss = () => {
    setProgress(100);
    setExiting(true);
    setTimeout(() => setHidden(true), 420);
  };

  return (
    <div
      data-testid="startup-splash"
      className={`fixed inset-0 z-[10000] flex flex-col items-center justify-center p-6 transition-opacity duration-500 hud-grid-bg ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: 'radial-gradient(circle at 50% 42%, #0D3562 0%, #05172E 52%, #020A16 100%)',
      }}
    >
      {/* 中心发光雷达环 */}
      <div className="relative w-28 h-28 flex items-center justify-center mb-7">
        <div className="absolute inset-0 rounded-full border border-[#00D4FF]/25 animate-ping" style={{ animationDuration: '2.6s' }} />
        <div className="absolute inset-2 rounded-full border border-[#00D4FF]/45 border-dashed animate-spin" style={{ animationDuration: '12s' }} />
        <div className="w-[96px] h-[96px] flex items-center justify-center">
          <img
            src="./logo-icon.png?v=4"
            alt="Logo"
            className="w-[88px] h-[88px] object-contain drop-shadow-[0_0_16px_rgba(0,212,255,0.55)]"
          />
        </div>
      </div>

      {/* 主标题 */}
      <h1 className="text-[24px] sm:text-[32px] font-extrabold tracking-[0.16em] text-white text-center drop-shadow-[0_0_18px_rgba(0,212,255,0.65)]">
        {isZh ? '智慧矿山安全监测系统' : 'Smart Mine Safety Monitoring'}
      </h1>
      <p className="mt-2 text-[11px] sm:text-[12px] font-mono tracking-[0.22em] text-[#7CEBFF]/80 uppercase text-center">
        Smart Mine Safety Command Center
      </p>

      {/* 进度条 */}
      <div className="mt-9 w-full max-w-[340px]">
        <div className="flex items-center justify-between text-[11px] mb-2">
          <span className="text-[#9BC7EC] truncate pr-3">{steps[stepIndex]}</span>
          <span className="font-mono font-bold text-[#00D4FF] tabular-nums shrink-0">{progress}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#082448] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0077FF] via-[#00D4FF] to-[#10E896] transition-all duration-100"
            style={{ width: `${progress}%`, boxShadow: '0 0 14px rgba(0, 212, 255, 0.7)' }}
          />
        </div>
      </div>

      {/* 底部跳过按钮 */}
      <button
        onClick={dismiss}
        className="mt-8 px-4 py-1.5 rounded-full text-[11px] text-[#8EB7DC] hover:text-white bg-[#08284E]/70 hover:bg-[#0D3A70] transition-colors"
      >
        {isZh ? '跳过动画 · 直接进入' : 'Skip & Enter'}
      </button>
    </div>
  );
}
