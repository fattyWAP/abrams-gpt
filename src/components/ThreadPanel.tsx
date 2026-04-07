import { useMemo } from 'react';
import { ChatStickyPopoverProvider, useChatStickyPopover } from '../context/chatStickyPopover';
import { useStore } from '../store/state';
import type { Message } from '../store/types';
import MessageBubble from './Message';
import MessageInput from './MessageInput';
import StickyNotesViewControls from './StickyNotesViewControls';

interface ThreadPanelProps {
  chatId: string;
  rootMessageId: string;
  onClose: () => void;
}

const CONTEXT_PREVIEW_MESSAGES = 2;

function ThreadPanelMessages({
  chatId,
  rootMessage,
  contextMessages,
  threadReplies,
  linkedNoteMap,
}: {
  chatId: string;
  rootMessage: Message;
  contextMessages: Message[];
  threadReplies: Message[];
  linkedNoteMap: Record<string, string>;
}) {
  const { current: openStickyTarget } = useChatStickyPopover();
  const { stickyShowAllPanels, activeChatId, stickyNotesInMessages } = useStore();
  const messagesWithStickiesForShowAll = useMemo(() => {
    if (!stickyShowAllPanels || chatId !== activeChatId) return null;
    const s = new Set<string>();
    for (const n of stickyNotesInMessages) {
      if (n.chatId === chatId) s.add(n.messageId);
    }
    return s;
  }, [chatId, activeChatId, stickyShowAllPanels, stickyNotesInMessages]);

  return (
    <div className="flex-1 overflow-y-auto px-3 py-3">
      <div className="space-y-4">
        {contextMessages.length > 0 && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
            <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">Conversation</p>
            <div className="space-y-2">
              {contextMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`text-[13px] ${msg.role === 'user' ? 'text-right' : 'text-left'}`}
                >
                  <span
                    className={`inline-block max-w-full truncate rounded px-2 py-0.5 ${
                      msg.role === 'user'
                        ? 'bg-[var(--accent)]/20 text-[var(--text-primary)]'
                        : 'bg-white/[0.06] text-[var(--text-secondary)]'
                    }`}
                    title={msg.content}
                  >
                    {msg.content.slice(0, 120)}
                    {msg.content.length > 120 ? '…' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div
          className={
            openStickyTarget?.messageId === rootMessage.id ||
            messagesWithStickiesForShowAll?.has(rootMessage.id)
              ? 'relative z-[80]'
              : ''
          }
        >
          <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">Message</p>
          <MessageBubble
            message={rootMessage}
            chatId={chatId}
            linkedNoteId={linkedNoteMap[rootMessage.id]}
            pinningEnabled={false}
          />
        </div>
        {threadReplies.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-medium text-[var(--text-secondary)]">Replies</p>
            <ul className="space-y-3">
              {threadReplies.map((msg) => (
                <li
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} ${
                    openStickyTarget?.messageId === msg.id || messagesWithStickiesForShowAll?.has(msg.id)
                      ? 'relative z-[80]'
                      : ''
                  }`}
                >
                  <MessageBubble
                    message={msg}
                    chatId={chatId}
                    linkedNoteId={linkedNoteMap[msg.id]}
                    pinningEnabled={false}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ThreadPanel({ chatId, rootMessageId, onClose }: ThreadPanelProps) {
  const {
    chats,
    notes,
    stickyAnchorsVisible,
    stickyShowAllPanels,
    setStickyAnchorsVisible,
    setStickyShowAllPanels,
    exitStickyShowAll,
  } = useStore();
  const chat = useMemo(() => chats.find((c) => c.id === chatId), [chats, chatId]);
  const linkedNoteMap = useMemo(() => {
    const m: Record<string, string> = {};
    if (!chat) return m;
    for (const n of notes) {
      if (n.linkedMessageId && n.linkedChatId === chat.id) m[n.linkedMessageId] = n.id;
    }
    return m;
  }, [notes, chat?.id]);

  const { rootMessage, contextMessages, threadReplies } = useMemo(() => {
    if (!chat) {
      return { rootMessage: null, contextMessages: [], threadReplies: [] };
    }
    const root = chat.messages.find((m) => m.id === rootMessageId);
    if (!root) {
      return { rootMessage: null, contextMessages: [], threadReplies: [] };
    }
    const mainChannel = chat.messages.filter((m) => !m.parentMessageId);
    const rootIndex = mainChannel.findIndex((m) => m.id === rootMessageId);
    const contextMessages: Message[] = [];
    if (rootIndex > 0) {
      const start = Math.max(0, rootIndex - CONTEXT_PREVIEW_MESSAGES * 2);
      for (let i = start; i < rootIndex; i++) {
        contextMessages.push(mainChannel[i]);
      }
    }
    const threadReplies = chat.messages.filter((m) => m.parentMessageId === rootMessageId);
    return { rootMessage: root, contextMessages, threadReplies };
  }, [chat, rootMessageId]);

  if (!chat || !rootMessage) {
    return null;
  }

  return (
    <div className="flex w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-base)] md:w-[400px] md:min-w-[360px]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Thread</h2>
        <div className="flex flex-wrap items-center gap-2">
          <StickyNotesViewControls
            anchorsVisible={stickyAnchorsVisible}
            showAll={stickyShowAllPanels}
            onAnchorsVisibleChange={setStickyAnchorsVisible}
            onShowAllChange={setStickyShowAllPanels}
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            aria-label="Close thread"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ChatStickyPopoverProvider
          onEscape={exitStickyShowAll}
          listenEscapeForShowAll={stickyShowAllPanels}
        >
          <ThreadPanelMessages
            chatId={chatId}
            rootMessage={rootMessage}
            contextMessages={contextMessages}
            threadReplies={threadReplies}
            linkedNoteMap={linkedNoteMap}
          />
          <MessageInput
            chatId={chatId}
            threadReplyTo={{ chatId, messageId: rootMessageId }}
            onClearThreadReply={onClose}
          />
        </ChatStickyPopoverProvider>
      </div>
    </div>
  );
}
