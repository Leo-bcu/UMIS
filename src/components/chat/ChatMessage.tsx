import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, Camera, MapPin } from 'lucide-react';
import type { ChatMessage as ChatMessageType } from '../../types';
import { useSceneStore } from '../../store/useSceneStore';
import { buildSceneDataset } from '../../domain/sceneDataset';
import { stripLeakedToolMarkup } from '../../api/aiApi';

function extractUniqueMatches(text: string, regex: RegExp, limit = 6): string[] {
  const seen = new Set<string>();
  const matches = text.match(regex) ?? [];
  for (const m of matches) {
    seen.add(m);
    if (seen.size >= limit) break;
  }
  return Array.from(seen);
}

export function ChatMessage({ message }: { message: ChatMessageType }) {
  const isUser = message.role === 'user';

  const displayContent = useMemo(
    () => (isUser ? message.content : stripLeakedToolMarkup(message.content)),
    [isUser, message.content],
  );

  const refs = useMemo(() => {
    if (isUser) return { monitors: [], fractures: [] };
    return {
      monitors: extractUniqueMatches(displayContent, /\bJ-\d{3}\b/g, 6),
      fractures: extractUniqueMatches(displayContent, /\b[CF]-\d{3}\b/g, 6),
    };
  }, [isUser, displayContent]);

  if (isUser) {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[85%] bg-[#1F2937] border border-[#1F2937] rounded-xl rounded-tr-sm px-3.5 py-2.5">
          <div className="text-[13px] leading-relaxed text-white">{message.content}</div>
        </div>
      </div>
    );
  }

  const handleOpenMonitor = (monitorId: string) => {
    const store = useSceneStore.getState();
    const monitors = buildSceneDataset(store.dataSource, store.scenario).monitors;
    const target = monitors.find((m) => m.id === monitorId);
    if (!target) return;
    store.openMonitorDetail(target);
    store.flyTo({ position: target.position, region: `摄像头: ${target.id}`, zoom: 'close' });
    store.highlightWithTimer(target.position, 1.6, 5000);
  };

  const handleOpenFracture = (fractureId: string) => {
    const store = useSceneStore.getState();
    const target = store.fractures.find((f) => f.id === fractureId);
    if (!target) return;
    store.selectFracture(target);
    const center = target.path.reduce(
      (acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]],
      [0, 0, 0],
    );
    const n = target.path.length || 1;
    store.flyTo({
      position: [center[0] / n, center[1] / n, center[2] / n],
      region: target.name,
      zoom: 'close',
    });
  };

  const hasQuickLinks = refs.monitors.length > 0 || refs.fractures.length > 0;

  return (
    <div className="flex justify-start animate-fade-in">
      <div className="flex gap-2.5 max-w-[94%]">
        <div className="flex-shrink-0 w-7 h-7 rounded-full bg-[#1F2937] border border-[#1F2937] flex items-center justify-center mt-0.5">
          <Bot className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="bg-[#F8FAFC] border border-[#D9E1EA] rounded-xl rounded-tl-sm px-3.5 py-2.5 min-w-0">
          <div className="text-[13px] leading-relaxed text-[#182230] prose-chat [&>p]:my-1.5 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0 [&>h2]:text-[14.5px] [&>h2]:text-[#9A6700] [&>h2]:font-semibold [&>h2]:mb-1.5 [&>h2]:mt-2.5 [&>h2:first-child]:mt-0 [&>h3]:text-[13px] [&>h3]:text-[#182230] [&>h3]:font-semibold [&>h3]:mt-2.5 [&>h3]:mb-1 [&>ul]:my-1.5 [&>ul]:ml-4 [&>ol]:my-1.5 [&>ol]:ml-4 [&>li]:my-1 [&>table]:my-2.5 [&>table]:w-full [&>blockquote]:border-l-2 [&>blockquote]:border-[#C99A2E]/40 [&>blockquote]:pl-2.5 [&>blockquote]:text-[#667085] [&_code]:text-[#9A6700] [&_code]:bg-[#FFFAF0] [&_code]:px-1 [&_code]:rounded [&_code]:text-[11.5px] [&_td]:border [&_td]:border-[#D9E1EA] [&_td]:px-2 [&_td]:py-1 [&_td]:text-[12px] [&_th]:border [&_th]:border-[#D9E1EA] [&_th]:px-2 [&_th]:py-1 [&_th]:text-[12px] [&_th]:text-[#9A6700] [&_th]:bg-[#FFFAF0]">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayContent}</ReactMarkdown>
          </div>

          {hasQuickLinks && (
            <div className="mt-2.5 pt-2 border-t border-[#D9E1EA] flex flex-wrap gap-1.5">
              {refs.monitors.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleOpenMonitor(id)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#1F2937]/20 bg-[#1F2937] px-2 py-0.5 text-[10.5px] text-white hover:bg-[#111827] transition-colors"
                >
                  <Camera className="w-3 h-3" />
                  {id}
                </button>
              ))}
              {refs.fractures.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleOpenFracture(id)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D9E1EA] bg-white px-2 py-0.5 text-[10.5px] text-[#344054] hover:border-[#9A6700]/50 hover:text-[#9A6700] transition-colors"
                >
                  <MapPin className="w-3 h-3" />
                  {id}
                </button>
              ))}
            </div>
          )}

          {message.action && (
            <div className="mt-1.5 flex items-center gap-1 text-[9px] text-[#9A6700]">
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                <path d="M2 12h20" />
              </svg>
              Generative UI 已触发：视角飞行 + 区域高亮
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
