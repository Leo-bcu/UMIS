import { useState } from 'react';
import { Button } from '../ui/button';
import { Send } from 'lucide-react';
import { useSceneStore } from '../../store/useSceneStore';
import { t } from '../../domain/i18nCatalog';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [input, setInput] = useState('');
  const locale = useSceneStore((s) => s.locale);

  const handleSubmit = () => {
    if (!disabled && input.trim()) {
      onSend(input.trim());
      setInput('');
    }
  };

  return (
    <div className="px-3.5 py-3 border-t border-[#D9E1EA] bg-white">
      <div className="flex items-center gap-2 rounded-xl border border-[#D0D5DD] bg-[#F8FAFC] pl-3 pr-1.5 py-1.5 focus-within:border-[#1F2937]/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#1F2937]/10 transition-all">
        <input
          data-testid="chat-command-input"
          type="text"
          value={input}
          disabled={disabled}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          placeholder={t('chat.placeholder', locale)}
          className="flex-1 min-w-0 bg-transparent text-[13px] text-[#182230] placeholder:text-[#98A2B3] focus:outline-none py-1"
        />
        <Button
          size="icon"
          onClick={handleSubmit}
          disabled={disabled || !input.trim()}
          className="h-8 w-8 shrink-0 rounded-lg bg-[#1F2937] text-white hover:bg-[#111827] disabled:bg-[#E4E7EC] disabled:text-[#98A2B3] transition-colors"
          aria-label={locale === 'zh-CN' ? '发送' : 'Send'}
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
