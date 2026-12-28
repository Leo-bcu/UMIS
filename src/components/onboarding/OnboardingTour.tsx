import { useEffect, useState } from 'react';
import { useSceneStore } from '../../store/useSceneStore';
import { t } from '../../domain/i18nCatalog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const TOUR_KEY = 'smart_mine_onboarding_done';

interface TourStep {
  /** 目标元素选择器，定位气泡 */
  selector: string;
  titleKey: Parameters<typeof t>[0];
  bodyKey: Parameters<typeof t>[0];
  /** 气泡优先贴附方向 */
  prefer?: 'bottom' | 'top' | 'center' | 'left';
}

const STEPS: TourStep[] = [
  { selector: '[data-tour="nav-tabs"]', titleKey: 'tour.step1.title', bodyKey: 'tour.step1.body', prefer: 'bottom' },
  { selector: '[data-tour="scene-3d"]', titleKey: 'tour.step2.title', bodyKey: 'tour.step2.body', prefer: 'center' },
  { selector: '[data-tour="detail-panel"]', titleKey: 'tour.step3.title', bodyKey: 'tour.step3.body', prefer: 'left' },
  { selector: '[data-tour="ai-export"]', titleKey: 'tour.step4.title', bodyKey: 'tour.step4.body', prefer: 'bottom' },
];

interface Rect { top: number; left: number; width: number; height: number; }

function getTargetRect(selector: string): Rect | null {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function OnboardingTour() {
  const skipAutoTour = import.meta.env.VITE_TEST_HOOKS === '1';
  const active = useSceneStore((s) => s.onboardingActive);
  const stopOnboarding = useSceneStore((s) => s.stopOnboarding);
  const locale = useSceneStore((s) => s.locale);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  // 首次访问自动启动（仅一次）
  useEffect(() => {
    if (skipAutoTour) return;
    if (localStorage.getItem(TOUR_KEY)) return;
    const id = setTimeout(() => useSceneStore.getState().startOnboarding(), 1200);
    return () => clearTimeout(id);
  }, [skipAutoTour]);

  // 每次重新打开引导时重置到第一步并切回总览页，确保高亮目标全部存在且对齐
  useEffect(() => {
    if (active) {
      setStep(0);
      useSceneStore.getState().setActiveNav('overview');
    }
  }, [active]);

  // Esc 随时关闭，防止卡死
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        localStorage.setItem(TOUR_KEY, '1');
        stopOnboarding();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, stopOnboarding]);

  // 跟踪当前步骤的目标位置
  useEffect(() => {
    if (!active) return;
    const update = () => {
      const current = STEPS[step];
      setRect(current ? getTargetRect(current.selector) : null);
    };
    const raf = requestAnimationFrame(update);
    const id = setInterval(update, 180);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      clearInterval(id);
    };
  }, [active, step]);

  if (!active) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const handleClose = () => {
    localStorage.setItem(TOUR_KEY, '1');
    stopOnboarding();
  };

  // Spotlight 蒙层（严禁拦截鼠标事件）
  const PAD = 6;
  const isFullScreenTarget =
    !rect || (rect.width >= window.innerWidth * 0.9 && rect.height >= window.innerHeight * 0.75);
  const hole = !isFullScreenTarget && rect
    ? {
        top: Math.max(4, rect.top - PAD),
        left: Math.max(4, rect.left - PAD),
        width: Math.min(window.innerWidth - 8, rect.width + PAD * 2),
        height: Math.min(window.innerHeight - 8, rect.height + PAD * 2),
      }
    : null;

  // 气泡定位并严格夹紧在可视区域内，绝不飞出屏幕
  const BUBBLE_W = 320;
  const BUBBLE_H = 190;
  const MARGIN = 16;
  const clampLeft = (x: number) => Math.max(MARGIN, Math.min(x, window.innerWidth - BUBBLE_W - MARGIN));
  const clampTop = (y: number) => Math.max(66, Math.min(y, window.innerHeight - BUBBLE_H - MARGIN));

  let bubbleStyle: React.CSSProperties = {
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
  };

  if (hole && current.prefer !== 'center') {
    const spacing = 14;
    if (current.prefer === 'bottom') {
      bubbleStyle = {
        top: clampTop(hole.top + hole.height + spacing),
        left: clampLeft(hole.left + hole.width / 2 - BUBBLE_W / 2),
      };
    } else if (current.prefer === 'top') {
      bubbleStyle = {
        top: clampTop(hole.top - BUBBLE_H - spacing),
        left: clampLeft(hole.left + hole.width / 2 - BUBBLE_W / 2),
      };
    } else if (current.prefer === 'left') {
      bubbleStyle = {
        top: clampTop(hole.top + 36),
        left: clampLeft(hole.left - BUBBLE_W - spacing),
      };
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-none">
      {/* 半透明遮罩：点击空白处也可直接关闭 */}
      {hole ? (
        <div
          className="pointer-events-none rounded-lg border-2 border-[#00D4FF]/80 transition-all duration-300"
          style={{
            position: 'fixed',
            top: hole.top,
            left: hole.left,
            width: hole.width,
            height: hole.height,
            boxShadow: '0 0 0 9999px rgba(3, 12, 28, 0.65), 0 0 24px rgba(0, 212, 255, 0.45)',
          }}
        />
      ) : (
        <div
          className="pointer-events-auto fixed inset-0 bg-[#030C1C]/60 backdrop-blur-[1px]"
          onClick={handleClose}
        />
      )}

      {/* 气泡：深蓝科技 HUD 样式，始终位于屏幕内且可点击 */}
      <div
        data-testid="onboarding-bubble"
        className="pointer-events-auto fixed w-[320px] hud-panel p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
        style={bubbleStyle}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-mono font-bold text-[#00D4FF] tracking-wider">
            {locale === 'zh-CN' ? `引导步骤 ${step + 1} / ${STEPS.length}` : `STEP ${step + 1} / ${STEPS.length}`}
          </span>
          <button
            onClick={handleClose}
            className="p-1 -mr-1 rounded text-[#8BB3D6] hover:text-white hover:bg-[#00D4FF]/20 transition-colors"
            aria-label={t('tour.skip', locale)}
            title={locale === 'zh-CN' ? '关闭引导 (Esc)' : 'Close tour (Esc)'}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="mb-1 text-sm font-bold text-white tracking-wide">
          {t(current.titleKey, locale)}
        </h3>
        <p className="mb-3.5 text-[11px] leading-relaxed text-[#A8D0F0]">
          {t(current.bodyKey, locale)}
        </p>

        <div className="flex items-center justify-between">
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="flex items-center gap-0.5 text-[11px] text-[#8BB3D6] hover:text-white disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {t('tour.prev', locale)}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleClose}
              className="text-[10px] text-[#7DA9CF] hover:text-white"
            >
              {t('tour.skip', locale)}
            </button>
            {isLast ? (
              <button
                onClick={handleClose}
                className="rounded border border-[#7CEBFF] bg-gradient-to-b from-[#00D4FF] to-[#0088CC] px-3 py-1 text-[11px] font-bold text-[#031526] hover:brightness-110"
              >
                {t('tour.done', locale)}
              </button>
            ) : (
              <button
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                className="flex items-center gap-0.5 rounded border border-[#7CEBFF] bg-gradient-to-b from-[#00D4FF] to-[#0088CC] px-3 py-1 text-[11px] font-bold text-[#031526] hover:brightness-110"
              >
                {t('tour.next', locale)}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 进度点 */}
        <div className="mt-2.5 flex justify-center gap-1.5">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full transition-all ${
                i === step ? 'w-5 bg-[#00D4FF] shadow-[0_0_6px_#00D4FF]' : 'w-2 bg-[#00D4FF]/25'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
