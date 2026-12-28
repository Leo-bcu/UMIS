import { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Cog,
  Eye,
  EyeOff,
  Gauge,
  Globe,
  HelpCircle,
  Layers,
  Loader2,
  Shield,
  X,
} from 'lucide-react';
import { LLM_PRESETS, loadSettings, saveSettings, type LLMSettings } from '../../lib/llmSettings';
import { useSceneStore } from '../../store/useSceneStore';
import { roleLabel, type ProductRole } from '../../domain/accessControl';
import { t } from '../../domain/i18nCatalog';
import { ConfidenceSlider } from '../control-panel/ConfidenceSlider';
import { GasThresholdSlider } from '../control-panel/GasThresholdSlider';
import { LayerToggle } from '../control-panel/LayerToggle';
import { TooltipProvider } from '../ui/tooltip';

type SettingsTab = 'general' | 'monitoring' | 'layers' | 'ai';

export function SettingsDialog() {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('monitoring');
  const [settings, setSettings] = useState<LLMSettings>(loadSettings);
  const [showKey, setShowKey] = useState(false);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'fail'>('idle');
  const [testMessage, setTestMessage] = useState('');

  const locale = useSceneStore((s) => s.locale);
  const setLocale = useSceneStore((s) => s.setLocale);
  const productRole = useSceneStore((s) => s.productRole);
  const setProductRole = useSceneStore((s) => s.setProductRole);
  const physicalTruthMode = useSceneStore((s) => s.physicalTruthMode);
  const setPhysicalTruthMode = useSceneStore((s) => s.setPhysicalTruthMode);
  const startOnboarding = useSceneStore((s) => s.startOnboarding);

  useEffect(() => {
    if (open) {
      setSettings(loadSettings());
      setTestStatus('idle');
      setTestMessage('');
    }
  }, [open]);

  const handleProviderChange = (provider: LLMSettings['provider']) => {
    const preset = LLM_PRESETS[provider];
    setSettings((s) => ({
      ...s,
      provider,
      baseUrl: preset.baseUrl || s.baseUrl,
      model: preset.model || s.model,
    }));
    setTestStatus('idle');
  };

  const handleTest = async () => {
    setTestStatus('testing');
    setTestMessage('');
    try {
      const res = await fetch(`${settings.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: settings.model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 5,
          stream: false,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} ${errText.slice(0, 100)}`);
      }
      setTestStatus('success');
      setTestMessage(`${t('settings.success', locale)} · ${settings.model}`);
    } catch (e) {
      setTestStatus('fail');
      setTestMessage((e as Error).message || t('settings.fail', locale));
    }
  };

  const handleSave = () => {
    saveSettings(settings);
    setOpen(false);
  };

  const navItems: { key: SettingsTab; labelZh: string; labelEn: string; descZh: string; descEn: string; Icon: typeof Cog }[] = [
    { key: 'monitoring', labelZh: '监测与阈值', labelEn: 'Thresholds', descZh: '置信度 / 瓦斯阈值', descEn: 'Confidence & Gas', Icon: Gauge },
    { key: 'layers', labelZh: '图层与显示', labelEn: 'Layers', descZh: '3D 可视化图层开关', descEn: '3D Layer Visibility', Icon: Layers },
    { key: 'general', labelZh: '角色与通用', labelEn: 'Role & General', descZh: '权限角色 / 语言 / 引导', descEn: 'Role, Language, Tour', Icon: Shield },
    { key: 'ai', labelZh: 'AI 模型配置', labelEn: 'AI Model', descZh: 'LLM 接口与密钥', descEn: 'LLM Endpoint & Key', Icon: Bot },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          data-testid="settings-trigger"
          className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#082B54]/75 text-[12px] font-medium text-[#D2ECFF] hover:text-white hover:bg-[#0B3A70]/95 transition-all whitespace-nowrap"
          title={locale === 'zh-CN' ? '系统设置' : 'System Settings'}
        >
          <Cog className="w-4 h-4 text-[#00D4FF]" />
          <span className="hidden xl:inline">{locale === 'zh-CN' ? '设置' : 'Settings'}</span>
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-[#020A16]/75 backdrop-blur-sm z-[300]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] max-w-[92vw] h-[490px] max-h-[86vh] hud-panel flex flex-col z-[310] shadow-[0_20px_60px_rgba(0,0,0,0.75)] focus:outline-none">
          {/* 顶栏 */}
          <div className="hud-panel-title px-4 py-2.5">
            <Cog className="w-4 h-4 text-[#00D4FF]" />
            <Dialog.Title className="text-[13px] font-bold tracking-wider text-white">
              {locale === 'zh-CN' ? '系统设置中心' : 'System Settings'}
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              {t('settings.description', locale)}
            </Dialog.Description>
            <Dialog.Close asChild>
              <button
                className="ml-auto p-1 rounded text-[#8BB3D6] hover:text-white hover:bg-[#00D4FF]/20 transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* 主体：左侧多级分类导航 + 右侧配置内容 */}
          <div className="flex-1 flex min-h-0">
            {/* 左侧导航 */}
            <nav className="w-[185px] shrink-0 border-r border-[#00D4FF]/20 bg-[#031328]/70 p-2.5 space-y-1.5">
              {navItems.map(({ key, labelZh, labelEn, descZh, descEn, Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    onClick={() => setActiveTab(key)}
                    className={`w-full text-left px-3 py-2.5 rounded border transition-all flex items-start gap-2.5 ${
                      active
                        ? 'bg-gradient-to-r from-[#00A8FF]/30 to-[#0055AA]/15 border-[#00D4FF]/70 text-white shadow-[0_0_12px_rgba(0,212,255,0.2)]'
                        : 'border-transparent text-[#8BB3D6] hover:text-white hover:bg-[#082A54]/60'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#00D4FF]' : 'text-[#6A97C2]'}`} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold leading-tight">
                        {locale === 'zh-CN' ? labelZh : labelEn}
                      </div>
                      <div className="text-[9px] text-[#6D99C2] mt-0.5 truncate">
                        {locale === 'zh-CN' ? descZh : descEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* 右侧内容区 */}
            <TooltipProvider delayDuration={200}>
              <div className="flex-1 overflow-y-auto p-4 hud-light-bridge">
                {activeTab === 'monitoring' && (
                  <div className="space-y-3">
                    <div className="text-[11px] font-semibold text-[#00D4FF] mb-1">
                      {locale === 'zh-CN' ? '监测参数与安全阈值' : 'Monitoring Parameters & Thresholds'}
                    </div>
                    <ConfidenceSlider />
                    {!physicalTruthMode ? (
                      <GasThresholdSlider />
                    ) : (
                      <div className="rounded border border-[#FFAE33]/35 bg-[#FFAE33]/10 px-3 py-2 text-[11px] text-[#FFD080]">
                        {locale === 'zh-CN'
                          ? '当前处于物理真值模式，瓦斯阈值渲染已临时关闭。'
                          : 'Physical Truth Mode is active; gas threshold overlay is paused.'}
                      </div>
                    )}
                    <div className="rounded border border-[#00D4FF]/22 bg-[#051B38]/80 px-3 py-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-semibold text-[#E8F4FF]">
                          {locale === 'zh-CN' ? '物理真值模式' : 'Physical Truth Mode'}
                        </div>
                        <div className="text-[9px] text-[#7DA9CF] mt-0.5">
                          {locale === 'zh-CN' ? '隐藏 AI 解译图层，仅显示原始点云与实测节点' : 'Hide AI overlays and show raw measurements only'}
                        </div>
                      </div>
                      <button
                        onClick={() => setPhysicalTruthMode(!physicalTruthMode)}
                        className={`px-3 py-1 rounded text-[10px] font-semibold border transition-all ${
                          physicalTruthMode
                            ? 'bg-[#00D4FF] text-[#031526] border-[#7CEBFF]'
                            : 'bg-[#062040] text-[#9CC7E8] border-[#00D4FF]/35 hover:text-white'
                        }`}
                      >
                        {physicalTruthMode ? (locale === 'zh-CN' ? '已开启' : 'ON') : (locale === 'zh-CN' ? '已关闭' : 'OFF')}
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'layers' && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-semibold text-[#00D4FF] mb-1">
                      {locale === 'zh-CN' ? '3D 场景图层开关' : '3D Scene Layers'}
                    </div>
                    <LayerToggle />
                  </div>
                )}

                {activeTab === 'general' && (
                  <div className="space-y-4">
                    <div className="rounded border border-[#00D4FF]/22 bg-[#051B38]/80 p-3 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#00D4FF]">
                        <Shield className="w-3.5 h-3.5" />
                        <span>{locale === 'zh-CN' ? '当前操作角色（权限控制）' : 'Active Role (Permissions)'}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(['manager', 'safety', 'engineer', 'operator'] as ProductRole[]).map((role) => (
                          <button
                            key={role}
                            onClick={() => setProductRole(role)}
                            className={`px-3 py-2 rounded border text-left text-[11px] transition-all ${
                              productRole === role
                                ? 'bg-[#00D4FF]/25 border-[#00D4FF] text-white font-semibold shadow-[0_0_10px_rgba(0,212,255,0.22)]'
                                : 'bg-[#041830] border-[#00D4FF]/20 text-[#8BB3D6] hover:text-white'
                            }`}
                          >
                            {roleLabel(role, locale)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded border border-[#00D4FF]/22 bg-[#051B38]/80 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-[#00D4FF]" />
                        <div>
                          <div className="text-[11px] font-semibold text-[#E8F4FF]">
                            {locale === 'zh-CN' ? '界面语言' : 'Language'}
                          </div>
                          <div className="text-[9px] text-[#7DA9CF]">
                            {locale === 'zh-CN' ? '切换中 / 英文显示' : 'Switch between Chinese and English'}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        {(['zh-CN', 'en-US'] as const).map((lang) => (
                          <button
                            key={lang}
                            onClick={() => setLocale(lang)}
                            className={`px-2.5 py-1 rounded border text-[10px] font-medium transition-all ${
                              locale === lang
                                ? 'bg-[#00D4FF] text-[#031526] border-[#7CEBFF] font-bold'
                                : 'bg-[#041830] text-[#8BB3D6] border-[#00D4FF]/25 hover:text-white'
                            }`}
                          >
                            {lang === 'zh-CN' ? '中文' : 'EN'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded border border-[#00D4FF]/22 bg-[#051B38]/80 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <HelpCircle className="w-4 h-4 text-[#00D4FF]" />
                        <div>
                          <div className="text-[11px] font-semibold text-[#E8F4FF]">
                            {locale === 'zh-CN' ? '新手操作引导' : 'Interactive Tour'}
                          </div>
                          <div className="text-[9px] text-[#7DA9CF]">
                            {locale === 'zh-CN' ? '重新播放四大功能模块引导提示' : 'Replay the 4-step guided tour'}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => { setOpen(false); setTimeout(() => startOnboarding(), 150); }}
                        className="px-3 py-1 rounded border border-[#00D4FF]/50 bg-[#0A3A70]/70 text-[10px] text-[#D2ECFF] hover:text-white hover:border-[#00D4FF]"
                      >
                        {locale === 'zh-CN' ? '启动引导' : 'Start Tour'}
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'ai' && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-[10px] text-[#8BB3D6] mb-1.5">{t('settings.provider', locale)}</label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['deepseek', 'openai', 'qwen', 'custom'] as const).map((p) => (
                          <button
                            key={p}
                            onClick={() => handleProviderChange(p)}
                            className={`px-2 py-1.5 rounded text-[10px] font-medium border transition-all ${
                              settings.provider === p
                                ? 'bg-[#00D4FF]/25 text-white border-[#00D4FF]'
                                : 'bg-[#041830] text-[#8BB3D6] border-[#00D4FF]/20 hover:text-white'
                            }`}
                          >
                            {p === 'deepseek' ? 'DeepSeek' : p === 'openai' ? 'OpenAI' : p === 'qwen' ? (locale === 'zh-CN' ? '通义千问' : 'Qwen') : (locale === 'zh-CN' ? '自定义' : 'Custom')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] text-[#8BB3D6] mb-1">{t('settings.baseUrl', locale)}</label>
                      <input
                        type="text"
                        value={settings.baseUrl}
                        onChange={(e) => { setSettings((s) => ({ ...s, baseUrl: e.target.value })); setTestStatus('idle'); }}
                        className="w-full px-3 py-2 border rounded text-xs focus:outline-none"
                        placeholder="https://api.deepseek.com"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-[#8BB3D6] mb-1">{t('settings.apiKey', locale)}</label>
                      <div className="relative">
                        <input
                          type={showKey ? 'text' : 'password'}
                          value={settings.apiKey}
                          onChange={(e) => { setSettings((s) => ({ ...s, apiKey: e.target.value })); setTestStatus('idle'); }}
                          className="w-full px-3 py-2 pr-8 border rounded text-xs focus:outline-none"
                          placeholder="sk-..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey(!showKey)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8BB3D6] hover:text-[#00D4FF]"
                        >
                          {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] text-[#8BB3D6] mb-1">{t('settings.model', locale)}</label>
                      <input
                        type="text"
                        value={settings.model}
                        onChange={(e) => { setSettings((s) => ({ ...s, model: e.target.value })); setTestStatus('idle'); }}
                        className="w-full px-3 py-2 border rounded text-xs focus:outline-none"
                        placeholder="deepseek-chat"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={handleTest}
                        disabled={testStatus === 'testing'}
                        className="px-3 py-1.5 rounded border border-[#00D4FF]/40 bg-[#062448] text-[10px] text-[#E8F4FF] hover:border-[#00D4FF] flex items-center gap-1.5"
                      >
                        {testStatus === 'testing' ? (
                          <><Loader2 className="w-3 h-3 animate-spin" /> {t('settings.testing', locale)}</>
                        ) : (
                          <>{t('settings.test', locale)}</>
                        )}
                      </button>
                      {testStatus === 'success' && (
                        <span className="flex items-center gap-1 text-[10px] text-[#10E896]">
                          <CheckCircle2 className="w-3 h-3" /> {testMessage}
                        </span>
                      )}
                      {testStatus === 'fail' && (
                        <span className="flex items-center gap-1 text-[10px] text-[#FF6B6B]">
                          <AlertCircle className="w-3 h-3" /> {testMessage}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </TooltipProvider>
          </div>

          {/* 底栏 */}
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-[#00D4FF]/22 bg-[#031328]/85">
            <span className="text-[9px] text-[#6D99C2]">
              {locale === 'zh-CN' ? '参数变更实时生效，AI 模型配置需点击保存' : 'Thresholds apply immediately; click Save for AI model config'}
            </span>
            <div className="flex items-center gap-2">
              <Dialog.Close asChild>
                <button className="px-3.5 py-1.5 rounded border border-[#00D4FF]/25 text-[11px] text-[#9CC7E8] hover:text-white transition-colors">
                  {t('settings.cancel', locale)}
                </button>
              </Dialog.Close>
              <button
                onClick={handleSave}
                className="px-4 py-1.5 rounded border border-[#7CEBFF] bg-gradient-to-b from-[#00D4FF] to-[#0088CC] text-[11px] font-bold text-[#031526] hover:brightness-110 transition-all"
              >
                {t('settings.save', locale)}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
