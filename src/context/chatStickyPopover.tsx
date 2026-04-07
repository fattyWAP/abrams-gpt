import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface ChatStickyPopoverTarget {
  messageId: string;
  stickyId: string;
}

interface ChatStickyPopoverContextValue {
  current: ChatStickyPopoverTarget | null;
  openSticky: (messageId: string, stickyId: string) => void;
  minimizeSticky: () => void;
}

const ChatStickyPopoverContext = createContext<ChatStickyPopoverContextValue | null>(null);

export function ChatStickyPopoverProvider({
  children,
  onEscape,
  listenEscapeForShowAll = false,
}: {
  children: ReactNode;
  /** Invoked after `minimizeSticky` when Escape is pressed (e.g. exit “show all” mode). */
  onEscape?: () => void;
  /** When true, Escape is handled even if no single sticky is focused (for global “show all” mode). */
  listenEscapeForShowAll?: boolean;
}) {
  const [current, setCurrent] = useState<ChatStickyPopoverTarget | null>(null);

  const openSticky = useCallback((messageId: string, stickyId: string) => {
    setCurrent({ messageId, stickyId });
  }, []);

  const minimizeSticky = useCallback(() => {
    setCurrent(null);
  }, []);

  useEffect(() => {
    if (!current && !listenEscapeForShowAll) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      minimizeSticky();
      onEscape?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, listenEscapeForShowAll, minimizeSticky, onEscape]);

  const value = useMemo(
    () => ({ current, openSticky, minimizeSticky }),
    [current, openSticky, minimizeSticky]
  );

  return (
    <ChatStickyPopoverContext.Provider value={value}>{children}</ChatStickyPopoverContext.Provider>
  );
}

export function useChatStickyPopover(): ChatStickyPopoverContextValue {
  const ctx = useContext(ChatStickyPopoverContext);
  if (!ctx) {
    throw new Error('useChatStickyPopover must be used within ChatStickyPopoverProvider');
  }
  return ctx;
}
