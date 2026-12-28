import { useEffect, useState } from 'react';
import { Activity, Bot, Cpu, ShieldAlert, Download, HelpCircle } from 'lucide-react';
import { SettingsDialog } from './SettingsDialog';
import { ExportHub } from './ExportHub';
import { canPerformAction, roleLabel } from '../../domain/accessControl';
import { t } from '../../domain/i18nCatalog';
import { useSceneStore } from '../../store/useSceneStore';
import { isMockMode } from '../../api/config';

type NavTab = 'overview' | 'devices' | 'ai' | 'safety';

export function TopBar() {
  const [time, setTime] = useState(new Date());
  const [exportHubOpen, setExportHubOpen] = useState(false);
  const locale = useSceneStore((s) => s.locale);
  const activeNav = useSceneStore((s) => s.activeNav);
  const setActiveNav = useSceneStore((s) => s.setActiveNav);
  const productRole = useSceneStore((s) => s.productRole);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const leftTabs: { key: NavTab; labelZh: string; labelEn: string; Icon: typeof Activity }[] = [
    { key: 'overview', labelZh: '态势总览', labelEn: 'Overview', Icon: Activity },
    { key: 'devices', labelZh: '设备管理', labelEn: 'Devices', Icon: Cpu },
  ];

  const rightTabs: { key: NavTab; labelZh: string; labelEn: string; Icon: typeof Bot }[] = [
    { key: 'ai', labelZh: 'AI 巡检', labelEn: 'AI Patrol', Icon: Bot },
    { key: 'safety', labelZh: '安全态势', labelEn: 'Safety', Icon: ShieldAlert },
  ];

  const renderTab = ({ key, labelZh, labelEn, Icon }: (typeof leftTabs)[number]) => {
    const active = activeNav === key;
    return (
      <button
        key={key}
        onClick={() => setActiveNav(key)}
        data-testid={`nav-tab-${key}`}
        className={`hud-nav-btn flex items-center gap-1.5 px-2.5 lg:px-3.5 xl:px-4 text-[12px] xl:text-[13px] ${active ? 'hud-nav-btn-active' : ''}`}
      >
        <Icon className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
        <span>{locale === 'zh-CN' ? labelZh : labelEn}</span>
      </button>
    );
  };

  return (
    <header className="hidden md:flex h-[56px] xl:h-[62px] relative z-[200] items-center justify-between px-3 xl:px-5 bg-gradient-to-b from-[#07264B]/96 to-[#031224]/92 border-b border-[#00D4FF]/35 backdrop-blur-md shadow-[0_6px_28px_rgba(0,0,0,0.55)] flex-shrink-0 overflow-hidden gap-2">
      {/* 顶部科技流光线 */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#00D4FF]/70 to-transparent" />
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#00D4FF]/85 to-transparent" />

      {/* 左侧：时间 + 角色/数据源状态 */}
      <div className="flex items-center gap-2.5 shrink-0" data-tour="scenario-selector">
        <div>
          <div className="text-[12px] xl:text-[14px] font-mono font-bold text-[#EBF7FF] tracking-wider tabular-nums leading-none">
            {time.toLocaleTimeString(locale === 'zh-CN' ? 'zh-CN' : 'en-GB', { hour12: false })}
          </div>
          <div className="text-[9px] font-mono text-[#7CB7E8] mt-1">
            {time.toLocaleDateString(locale === 'zh-CN' ? 'zh-CN' : 'en-CA')}
          </div>
        </div>
        <div className="h-6 w-px bg-[#00D4FF]/25 hidden lg:block" />
        <div className="hidden lg:flex flex-col">
          <span className="text-[10px] font-semibold text-[#00D4FF] tracking-wider leading-none">
            {locale === 'zh-CN' ? '煤矿瓦斯' : 'COAL GAS'}
          </span>
          <span className="mt-1 inline-flex items-center gap-1.5 text-[9px] font-mono text-[#10E896]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10E896] shadow-[0_0_6px_#10E896] animate-pulse" />
            {isMockMode ? 'MOCK' : 'LIVE'}
            <span className="hidden xl:inline text-[#6BA0CC]">· {roleLabel(productRole, locale)}</span>
          </span>
        </div>
      </div>

      {/* 中间：左导航 + 梯形发光主标题 + 右导航 */}
      <div data-tour="nav-tabs" className="flex items-center justify-center gap-1.5 lg:gap-2.5 min-w-0">
        <div className="flex items-center gap-1 lg:gap-1.5">
          {leftTabs.map(renderTab)}
        </div>

        <div className="hud-title-trapezoid h-[50px] xl:h-[56px] px-5 lg:px-8 xl:px-11 flex flex-col items-center justify-center shrink-0 mx-0.5 lg:mx-1.5">
          <h1 className="text-[14px] lg:text-[17px] xl:text-[21px] font-extrabold tracking-[0.1em] xl:tracking-[0.15em] text-white leading-none drop-shadow-[0_0_16px_rgba(0,212,255,0.85)] whitespace-nowrap">
            {t('app.title', locale)}
          </h1>
          <span className="hidden xl:block text-[8px] font-mono tracking-[0.24em] text-[#8CEEFF]/90 uppercase mt-1 whitespace-nowrap">
            Smart Mine Safety Command Center
          </span>
        </div>

        <div className="flex items-center gap-1 lg:gap-1.5">
          {rightTabs.map(renderTab)}
        </div>
      </div>

      {/* 右侧：精简工具区 */}
      <div data-tour="ai-export" className="flex items-center justify-end gap-1.5 xl:gap-2 shrink-0">
        <button
          onClick={() => setExportHubOpen(true)}
          disabled={!canPerformAction(productRole, 'export_data')}
          className="h-8 flex items-center gap-1.5 px-2.5 xl:px-3.5 rounded-lg bg-gradient-to-b from-[#0A8EFF]/80 to-[#044A99]/90 text-white text-[12px] font-semibold hover:brightness-115 shadow-[0_0_16px_rgba(0,180,255,0.28)] transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          title={canPerformAction(productRole, 'export_data') ? t('top.exportOpen', locale) : t('top.exportDenied', locale)}
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{locale === 'zh-CN' ? '数据导出' : 'Export'}</span>
        </button>

        <SettingsDialog />

        <button
          onClick={() => useSceneStore.getState().startOnboarding()}
          aria-label={t('tour.help', locale)}
          title={t('tour.help', locale)}
          data-testid="help-tour-button"
          className="h-8 w-8 rounded-lg bg-[#082B54]/70 text-[#A8D4F5] hover:text-[#00D4FF] hover:bg-[#0B3A70]/90 flex items-center justify-center transition-all"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      <ExportHub open={exportHubOpen} onClose={() => setExportHubOpen(false)} />
    </header>
  );
}
