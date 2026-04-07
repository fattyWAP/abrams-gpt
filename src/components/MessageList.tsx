import { forwardRef, useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from 'react';
import type { Message } from '../store/types';
import { ChatStickyPopoverProvider, useChatStickyPopover } from '../context/chatStickyPopover';
import { useStore } from '../store/state';
import MessageBubble from './Message';
import SidebarToggle from './SidebarToggle';
import MinimapToggle from './MinimapToggle';
import StickyNotesViewControls from './StickyNotesViewControls';

export interface MessageListApi {
  scrollToIndex: (index: number) => void;
}

interface MessageListProps {
  messages: Message[];
  chatId?: string;
  linkedNoteMap?: Record<string, string>;
  onAskAboutSelection?: (selectedText: string) => void;
  onOpenThread?: (messageId: string) => void;
  onOpenBlowout?: (messageId: string) => void;
  blowoutMessageId?: string | null;
  onScroll?: (scrollTop: number, scrollHeight: number, clientHeight: number) => void;
  apiRef?: React.RefObject<MessageListApi | null>;
  highlightedIndices?: number[] | null;
}

interface MessageListBodyProps extends MessageListProps {
  bottomRef: RefObject<HTMLDivElement | null>;
  messageRefs: MutableRefObject<(HTMLLIElement | null)[]>;
}

function MessageListBody({
  messages,
  chatId,
  linkedNoteMap = {},
  onAskAboutSelection,
  onOpenThread,
  onOpenBlowout,
  blowoutMessageId,
  highlightedIndices,
  bottomRef,
  messageRefs,
}: MessageListBodyProps) {
  const { current: openStickyTarget } = useChatStickyPopover();
  const { stickyShowAllPanels, activeChatId, stickyNotesInMessages } = useStore();
  const messagesWithStickiesForShowAll = useMemo(() => {
    if (!chatId || !stickyShowAllPanels || chatId !== activeChatId) return null;
    const s = new Set<string>();
    for (const n of stickyNotesInMessages) {
      if (n.chatId === chatId) s.add(n.messageId);
    }
    return s;
  }, [chatId, activeChatId, stickyShowAllPanels, stickyNotesInMessages]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {messages.length === 0 ? (
        <p className="py-4 text-center text-sm text-[var(--text-secondary)]">
          Send a message to start the conversation.
        </p>
      ) : (
        <ul className="space-y-7">
          {messages.map((msg, i) => (
            <li
              key={msg.id}
              ref={(el) => {
                messageRefs.current[i] = el;
              }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} ${
                openStickyTarget?.messageId === msg.id || messagesWithStickiesForShowAll?.has(msg.id)
                  ? 'relative z-[80]'
                  : ''
              }`}
            >
              <MessageBubble
                message={msg}
                isHighlighted={highlightedIndices?.includes(i) ?? false}
                chatId={chatId}
                linkedNoteId={linkedNoteMap[msg.id]}
                onAskAboutSelection={onAskAboutSelection}
                onOpenThread={onOpenThread}
                onOpenBlowout={onOpenBlowout}
                blowoutMessageId={blowoutMessageId}
              />
            </li>
          ))}
        </ul>
      )}
      <div ref={bottomRef} />
    </div>
  );
}

const MessageList = forwardRef<HTMLDivElement, MessageListProps>(function MessageList(
  { messages, chatId, linkedNoteMap = {}, onAskAboutSelection, onOpenThread, onOpenBlowout, blowoutMessageId, onScroll, apiRef, highlightedIndices },
  ref
) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<(HTMLLIElement | null)[]>([]);
  const {
    stickyAnchorsVisible,
    stickyShowAllPanels,
    setStickyAnchorsVisible,
    setStickyShowAllPanels,
    exitStickyShowAll,
  } = useStore();

  useEffect(() => {
    if (messages.length === 0) return;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === 'user') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      scrollToIndex(index: number) {
        messageRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    };
  }, [apiRef, messages.length]);

  useEffect(() => {
    if (typeof ref === 'function' || !ref?.current || !onScroll) return;
    const el = ref.current;
    onScroll(el.scrollTop, el.scrollHeight, el.clientHeight);
  }, [messages.length, onScroll]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    onScroll?.(el.scrollTop, el.scrollHeight, el.clientHeight);
  };

  return (
    <div
      ref={ref}
      className="flex-1 overflow-y-auto"
      onScroll={handleScroll}
    >
      <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-base)] px-2 py-1">
        <SidebarToggle />
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <StickyNotesViewControls
            anchorsVisible={stickyAnchorsVisible}
            showAll={stickyShowAllPanels}
            onAnchorsVisibleChange={setStickyAnchorsVisible}
            onShowAllChange={setStickyShowAllPanels}
          />
          <MinimapToggle />
        </div>
      </div>
      <ChatStickyPopoverProvider
        onEscape={exitStickyShowAll}
        listenEscapeForShowAll={stickyShowAllPanels}
      >
        <MessageListBody
          messages={messages}
          chatId={chatId}
          linkedNoteMap={linkedNoteMap}
          onAskAboutSelection={onAskAboutSelection}
          onOpenThread={onOpenThread}
          onOpenBlowout={onOpenBlowout}
          blowoutMessageId={blowoutMessageId}
          highlightedIndices={highlightedIndices}
          bottomRef={bottomRef}
          messageRefs={messageRefs}
        />
      </ChatStickyPopoverProvider>
    </div>
  );
});

export default MessageList;
