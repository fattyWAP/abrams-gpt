import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/state';
import MessageList from './MessageList';
import type { MessageListApi } from './MessageList';
import MessageInput from './MessageInput';
import SidebarToggle from './SidebarToggle';
import Minimap from './Minimap';
import ThreadPanel from './ThreadPanel';
import BlowoutPanel from './BlowoutPanel';
import HighlightPanel from './HighlightPanel';
import PinnedMessagesPanel from './PinnedMessagesPanel';

export default function ChatArea() {
  const {
    chats,
    activeChatId,
    minimapOpen,
    notes,
    messageHighlightPanelOpen,
    closeMessageHighlightPanel,
  } = useStore();
  const activeChat = activeChatId ? chats.find((c) => c.id === activeChatId) : null;
  const mainChannelMessages = useMemo(
    () => (activeChat ? activeChat.messages.filter((m) => !m.parentMessageId) : []),
    [activeChat]
  );
  const linkedNoteMap = useMemo(() => {
    const m: Record<string, string> = {};
    if (!activeChat) return m;
    for (const n of notes) {
      if (n.linkedMessageId && n.linkedChatId === activeChat.id) m[n.linkedMessageId] = n.id;
    }
    return m;
  }, [notes, activeChat?.id]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messageListApiRef = useRef<MessageListApi | null>(null);
  const [scrollState, setScrollState] = useState({
    scrollTop: 0,
    scrollHeight: 0,
    clientHeight: 0,
  });
  const [highlightedIndices, setHighlightedIndices] = useState<number[] | null>(null);
  const [selectedTextForContext, setSelectedTextForContext] = useState<string | null>(null);
  const [openThread, setOpenThread] = useState<{ chatId: string; rootMessageId: string } | null>(null);
  const [openBlowout, setOpenBlowout] = useState<{ chatId: string; messageId: string } | null>(null);

  const handleOpenThread = useCallback(
    (messageId: string) => {
      closeMessageHighlightPanel();
      if (activeChat) setOpenThread({ chatId: activeChat.id, rootMessageId: messageId });
    },
    [activeChat, closeMessageHighlightPanel]
  );

  const handleOpenBlowout = useCallback(
    (messageId: string) => {
      closeMessageHighlightPanel();
      if (activeChat) setOpenBlowout({ chatId: activeChat.id, messageId });
    },
    [activeChat, closeMessageHighlightPanel]
  );

  const handleAskAboutSelection = useCallback((text: string) => {
    setSelectedTextForContext(text?.trim() || null);
  }, []);

  const clearSelectedContext = useCallback(() => {
    setSelectedTextForContext(null);
    window.getSelection()?.removeAllRanges();
  }, []);

  const handleSelectMessagePair = useCallback((indices: number[]) => {
    setHighlightedIndices(indices);
    const first = indices[0];
    if (first !== undefined && messageListApiRef.current) {
      messageListApiRef.current.scrollToIndex(first);
    }
    setTimeout(() => setHighlightedIndices(null), 1000);
  }, []);

  const handleScroll = useCallback((scrollTop: number, scrollHeight: number, clientHeight: number) => {
    setScrollState({ scrollTop, scrollHeight, clientHeight });
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !activeChat) return;
    setScrollState({
      scrollTop: el.scrollTop,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    });
  }, [activeChat?.id, activeChat?.messages.length]);

  useEffect(() => {
    if (activeChatId && openThread && openThread.chatId !== activeChatId) {
      setOpenThread(null);
    }
  }, [activeChatId, openThread]);

  useEffect(() => {
    if (activeChatId && openBlowout && openBlowout.chatId !== activeChatId) {
      setOpenBlowout(null);
    }
  }, [activeChatId, openBlowout]);

  useEffect(() => {
    if (messageHighlightPanelOpen) {
      setOpenThread(null);
      setOpenBlowout(null);
    }
  }, [messageHighlightPanelOpen]);

  useEffect(() => {
    if (!activeChatId) {
      closeMessageHighlightPanel();
    }
  }, [activeChatId, closeMessageHighlightPanel]);

  const blowoutMessage = useMemo(() => {
    if (!openBlowout || !activeChat || openBlowout.chatId !== activeChat.id) return null;
    return activeChat.messages.find((m) => m.id === openBlowout.messageId) ?? null;
  }, [activeChat, openBlowout]);

  const handleScrollToSection = useCallback(
    (messageId: string, sectionId: string) => {
      const index = mainChannelMessages.findIndex((m) => m.id === messageId);
      if (index >= 0 && messageListApiRef.current) {
        messageListApiRef.current.scrollToIndex(index);
        requestAnimationFrame(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    },
    [mainChannelMessages]
  );

  const handleScrollToPinnedMessage = useCallback(
    (messageId: string) => {
      const index = mainChannelMessages.findIndex((m) => m.id === messageId);
      if (index >= 0 && messageListApiRef.current) {
        messageListApiRef.current.scrollToIndex(index);
      }
    },
    [mainChannelMessages]
  );

  if (!activeChat) {
    return (
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]">
          <div className="flex items-center justify-between px-4 py-2">
            <SidebarToggle />
            <span className="text-sm text-[var(--text-secondary)]" aria-hidden />
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.04]">
          <svg className="h-6 w-6 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <div className="text-center">
          <h2 className="text-lg font-medium text-[var(--text-primary)]">Start a conversation</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Create a new chat from the sidebar to begin.</p>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <MessageList
            ref={scrollContainerRef}
            messages={mainChannelMessages}
            chatId={activeChat.id}
            linkedNoteMap={linkedNoteMap}
            onAskAboutSelection={handleAskAboutSelection}
            onOpenThread={handleOpenThread}
            onOpenBlowout={handleOpenBlowout}
            blowoutMessageId={openBlowout?.chatId === activeChat.id ? openBlowout.messageId : null}
            onScroll={handleScroll}
            apiRef={messageListApiRef}
            highlightedIndices={highlightedIndices}
          />
        </div>
        <PinnedMessagesPanel onScrollToMessage={handleScrollToPinnedMessage} />
        {minimapOpen && (
          <Minimap
            messages={mainChannelMessages}
            scrollTop={scrollState.scrollTop}
            scrollHeight={scrollState.scrollHeight}
            clientHeight={scrollState.clientHeight}
            scrollRef={scrollContainerRef}
            onSelectMessagePair={handleSelectMessagePair}
            highlightedIndices={highlightedIndices}
          />
        )}
        {openThread && openThread.chatId === activeChat.id && (
          <ThreadPanel
            chatId={openThread.chatId}
            rootMessageId={openThread.rootMessageId}
            onClose={() => setOpenThread(null)}
          />
        )}
        {openBlowout && openBlowout.chatId === activeChat.id && blowoutMessage && (
          <BlowoutPanel
            message={blowoutMessage}
            onClose={() => setOpenBlowout(null)}
            onScrollToSection={handleScrollToSection}
          />
        )}
        {messageHighlightPanelOpen && <HighlightPanel />}
      </div>
      <MessageInput
        chatId={activeChat.id}
        selectedTextContext={selectedTextForContext}
        onClearSelectedContext={clearSelectedContext}
      />
    </div>
  );
}
