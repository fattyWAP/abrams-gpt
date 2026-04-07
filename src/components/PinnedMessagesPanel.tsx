import { useCallback, useMemo } from 'react';
import { MarkdownWithHighlights } from '../lib/markdownWithHighlights';
import { useStore } from '../store/state';
import type { Message } from '../store/types';

type PinnedMessagesPanelProps = {
  onScrollToMessage: (messageId: string) => void;
};

export default function PinnedMessagesPanel({ onScrollToMessage }: PinnedMessagesPanelProps) {
  const {
    chats,
    activeChatId,
    pinnedChatMessages,
    unpinMessage,
  } = useStore();

  const chat = activeChatId ? chats.find((c) => c.id === activeChatId) : null;
  const messages = chat?.messages ?? [];

  const orderedPins = useMemo(() => {
    if (!activeChatId) return [];
    const byId = new Map(messages.map((m) => [m.id, m]));
    const list: { messageId: string; message: Message }[] = [];
    for (const p of pinnedChatMessages) {
      if (p.chatId !== activeChatId) continue;
      const m = byId.get(p.messageId);
      if (m && !m.parentMessageId) list.push({ messageId: p.messageId, message: m });
    }
    return list;
  }, [activeChatId, pinnedChatMessages, messages]);

  const handleRowClick = useCallback(
    (messageId: string) => {
      onScrollToMessage(messageId);
    },
    [onScrollToMessage]
  );

  if (!chat || !activeChatId || orderedPins.length === 0) {
    return null;
  }

  return (
    <div className="flex w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-base)] md:w-[360px] md:min-w-[320px]">
      <div className="flex shrink-0 items-center border-b border-[var(--border-subtle)] px-3 py-2">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Pinned</h2>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-3">
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {orderedPins.map(({ messageId, message: msg }) => (
            <li
              key={messageId}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                    msg.role === 'user'
                      ? 'bg-[var(--accent)]/25 text-[var(--text-primary)]'
                      : 'bg-white/[0.08] text-[var(--text-secondary)]'
                  }`}
                >
                  {msg.role === 'user' ? 'You' : 'Assistant'}
                </span>
                <button
                  type="button"
                  onClick={() => unpinMessage(activeChatId, messageId)}
                  className="shrink-0 rounded px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label="Unpin message"
                >
                  Unpin
                </button>
              </div>
              <div
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a')) return;
                  handleRowClick(messageId);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleRowClick(messageId);
                  }
                }}
                className="max-h-[min(70vh,28rem)] w-full cursor-pointer overflow-y-auto rounded-md px-1 py-1 text-left text-[13px] leading-snug text-[var(--text-secondary)] transition-colors hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              >
                {msg.role === 'assistant' ? (
                  msg.content.trim() ? (
                    <div className="message-content pointer-events-auto text-[var(--text-primary)] select-text">
                      <MarkdownWithHighlights
                        markdown={msg.content}
                        highlights={[]}
                        stickyNotes={[]}
                        sourceOffsetBase={0}
                        sourceOffsetEnd={msg.content.length}
                        compactParagraphs
                      />
                    </div>
                  ) : (
                    <span className="text-[var(--text-primary)]">(empty message)</span>
                  )
                ) : (
                  <span className="block whitespace-pre-wrap break-words text-[var(--text-primary)] select-text">
                    {msg.content.length > 0 ? msg.content : '(empty message)'}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
