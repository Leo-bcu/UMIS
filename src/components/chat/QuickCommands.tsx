import { useQuickCommands } from '../../hooks/useQuickCommands';
import { useSceneStore } from '../../store/useSceneStore';

interface QuickCommandsProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export function QuickCommands({ onSend, disabled = false }: QuickCommandsProps) {
  const { data: quickCommands } = useQuickCommands();
  const locale = useSceneStore((s) => s.locale);

  return (
    <div className="px-3.5 py-2.5 border-t border-[#D9E1EA] bg-[#F8FAFC]">
      <div className="text-[10.5px] font-medium text-[#667085] tracking-wider uppercase mb-1.5">
        {locale === 'zh-CN' ? '快捷指令' : 'Quick Commands'}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {quickCommands.map((cmd) => (
          <button
            key={cmd.command}
            type="button"
            data-testid="quick-command"
            aria-label={`${locale === 'zh-CN' ? '执行快捷指令' : 'Run quick command'}: ${cmd.label}`}
            disabled={disabled}
            className="inline-flex items-center rounded-full border border-[#D0D5DD] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition-all hover:border-[#9A6700]/60 hover:bg-[#FFFAF0] hover:text-[#9A6700] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C99A2E]/30 disabled:pointer-events-none disabled:opacity-50"
            onClick={() => onSend(cmd.command)}
          >
            {cmd.label}
          </button>
        ))}
      </div>
    </div>
  );
}
