import { useEffect, useId, useState } from 'react';
import { useSceneStore } from '../../store/useSceneStore';
import { t } from '../../domain/i18nCatalog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const TOUR_KEY = 'smart_mine_onboarding_done';
const MOBILE_BREAKPOINT = 768;

interface TourStep {
  /** 目标元素选择器（支持多区域同时高亮） */
  selectors: string[];
  /** 是否使用中间可视 3D 视口作为高亮框 */
  useCentralViewport?: boolean;
  titleKey: Parameters<typeof t>[0];
  bodyKey: Parameters<typeof t>[0];
  /** 气泡优先贴附方向 */
  prefer?: 'bottom' | 'center';
}

const STEPS: TourStep[] = [
  {
    selectors: ['[data-tour="nav-tabs"]'],
    titleKey: 'tour.step1.title',
    bodyKey: 'tour.step1.body',
    prefer: 'bottom',
  },
  {
    selectors: ['[data-tour="scene-3d"]'],
    useCentralViewport: true,
    titleKey: 'tour.step2.title',
    bodyKey: 'tour.step2.body',
    prefer: 'center',
  },
  {
    selectors: ['[data-tour="left-hud"]', '[data-tour="detail-panel"]', '[data-tour="quick-bar"]'],
    titleKey: 'tour.step3.title',
    bodyKey: 'tour.step3.body',
    prefer: 'center',
  },
  {
    selectors: ['[data-tour="ai-export"]', '[data-testid="nav-tab-ai"]', '[data-tour="ai-fab"]'],
    titleKey: 'tour.step4.title',
    bodyKey: 'tour.step4.body',
    prefer: 'bottom',
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function getTargetRect(selector: string): Rect | null {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function getCentralSceneRect(): Rect | null {
  const scene = getTargetRect('[data-tour="scene-3d"]');
  if (!scene) return null;
  const leftHud = getTargetRect('[data-tour="left-hud"]');
  const rightHud = getTargetRect('[data-tour="detail-panel"]');
  const quickBar = getTargetRect('[data-tour="quick-bar"]');

  const left = leftHud ? leftHud.left + leftHud.width + 12 : scene.left + 12;
  const right = rightHud ? rightHud.left - 12 : scene.left + scene.width - 12;
  const top = scene.top + 12;
  const bottom = quickBar ? quickBar.top - 12 : scene.top + scene.height - 12;

  if (right - left < 80 || bottom - top < 80) {
    return {
      top: scene.top + 12,
      left: scene.left + 12,
      width: Math.max(80, scene.width - 24),
      height: Math.max(80, scene.height - 24),
    };
  }

  return { top, left, width: right - left, height: bottom - top };
}

function padRect(rect: Rect, pad: number): Rect {
  const top = Math.max(4, rect.top - pad);
  const left = Math.max(4, rect.left - pad);
  const right = Math.min(window.innerWidth - 4, rect.left + rect.width + pad);
  const bottom = Math.min(window.innerHeight - 4, rect.top + rect.height + pad);
  return {
    top,
    left,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function OnboardingTour() {
  const skipAutoTour = import.meta.env.VITE_TEST_HOOKS === '1';
  const active = useSceneStore((s) => s.onboardingActive);
  const stopOnboarding = useSceneStore((s) => s.stopOnboarding);
  const locale = useSceneStore((s) => s.locale);
  const [step, setStep] = useState(0);
  const [rects, setRects] = useState<Rect[]>([]);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false
  );
  const maskId = `tour-mask-${useId().replace(/:/g, '')}`;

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

  // 跟踪屏幕尺寸与当前步骤的高亮目标位置
  useEffect(() => {
    if (!active) return;
    const update = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (mobile) {
        setRects([]);
        return;
      }
      const current = STEPS[step];
      if (!current) {
        setRects([]);
        return;
      }
      if (current.useCentralViewport) {
        const central = getCentralSceneRect();
        setRects(central ? [central] : []);
        return;
      }
      const next = current.selectors
        .map((sel) => getTargetRect(sel))
        .filter((item): item is Rect => item !== null);
      setRects(next);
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

  // 移动端不需要高亮框，仅桌面端计算多区域 Spotlight 镂空
  const PAD = 6;
  const holes = isMobile ? [] : rects.map((r) => padRect(r, PAD));

  // 气泡定位并严格夹紧在可视区域内，绝不飞出屏幕
  const BUBBLE_W = isMobile ? Math.min(320, window.innerWidth - 32) : 320;
  const BUBBLE_H = 196;
  const MARGIN = 16;
  const clampLeft = (x: number) => Math.max(MARGIN, Math.min(x, window.innerWidth - BUBBLE_W - MARGIN));
  const clampTop = (y: number) => Math.max(66, Math.min(y, window.innerHeight - BUBBLE_H - MARGIN));

  let bubbleStyle: React.CSSProperties = {
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
  };

  if (!isMobile && holes.length > 0 && current.prefer === 'bottom') {
    const primary = holes[0];
    bubbleStyle = {
      top: clampTop(primary.top + primary.height + 16),
      left: clampLeft(primary.left + primary.width / 2 - BUBBLE_W / 2),
    };
  }

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-none">
      {/* 遮罩：桌面端使用 SVG mask 支持多区域同时高亮镂空；移动端保持纯净遮罩无高亮框 */}
      {holes.length > 0 ? (
        <>
          <svg
            className="fixed inset-0 w-full h-full pointer-events-auto"
            onClick={handleClose}
            aria-hidden="true"
          >
            <defs>
              <mask id={maskId}>
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {holes.map((hole, i) => (
                  <rect
                    key={i}
                    x={hole.left}
                    y={hole.top}
                    width={hole.width}
                    height={hole.height}
                    rx="10"
                    ry="10"
                    fill="black"
                  />
                ))}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(3, 12, 28, 0.68)"
              mask={`url(#${maskId})`}
            />
          </svg>

          {holes.map((hole, i) => (
            <div
              key={i}
              data-testid={`onboarding-highlight-${i}`}
              className="pointer-events-none rounded-[10px] border-2 border-[#00D4FF]/90 transition-all duration-300"
              style={{
                position: 'fixed',
                top: hole.top,
                left: hole.left,
                width: hole.width,
                height: hole.height,
                boxShadow: '0 0 22px rgba(0, 212, 255, 0.5), inset 0 0 12px rgba(0, 212, 255, 0.12)',
              }}
            />
          ))}
        </>
      ) : (
        <div
          className="pointer-events-auto fixed inset-0 bg-[#030C1C]/65 backdrop-blur-[2px]"
          onClick={handleClose}
        />
      )}

      {/* 气泡：深蓝科技 HUD 样式，始终位于屏幕内且可点击 */}
      <div
        data-testid="onboarding-bubble"
        className="pointer-events-auto fixed w-[calc(100vw-32px)] max-w-[320px] hud-panel p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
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
