import {
  useMemo,
  useRef,
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  type SyntheticEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useChatStickyPopover } from '../context/chatStickyPopover';
import type { Message as MessageType, MessageStickyNote } from '../store/types';
import { useStore } from '../store/state';
import { blowoutChunksWithGlobalOffsets } from '../lib/blowoutChunkOffsets';
import {
  getRangeSourceOffsets,
  getRangeSourceOffsetsPlainText,
  getSelectionSourceOffsets,
  getSelectionSourceOffsetsPlainText,
} from '../lib/messageSelectionOffsets';
import {
  MarkdownWithHighlights,
  DEFAULT_MESSAGE_HIGHLIGHT_COLOR,
} from '../lib/markdownWithHighlights';
import { noteBlocksFromMarkdown } from '../lib/noteBlocksFromMarkdown';
import {
  mergeMessageTags,
  normalizeTagsFromInput,
  tagPillColorClasses,
} from '../lib/messageTags';

const SUGGESTED_MESSAGE_TAGS = ['code', 'research', 'idea', 'bug', 'important'] as const;

function renderPlainWithStickyNotes(
  content: string,
  stickies: MessageStickyNote[],
  activeId: string | null,
  onStickyClick: (id: string, e: SyntheticEvent<HTMLElement>) => void,
  anchorsOutlineVisible: boolean
): ReactNode {
  if (stickies.length === 0) return content;
  const sorted = [...stickies].sort((a, b) => a.startOffset - b.startOffset);
  const parts: ReactNode[] = [];
  let cursor = 0;
  const len = content.length;
  const outlineClass = anchorsOutlineVisible ? '' : 'message-md-sticky-note--no-outline';
  for (const s of sorted) {
    const a = s.startOffset;
    const b = s.endOffset;
    if (a < cursor || a > len || b > len || a >= b) continue;
    if (a > cursor) parts.push(content.slice(cursor, a));
    const active = activeId === s.id;
    parts.push(
      <span
        key={s.id}
        className={`message-md-sticky-note ${outlineClass} ${active ? 'message-md-sticky-note--active' : ''}`.trim()}
        data-sticky-id={s.id}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onStickyClick(s.id, e);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onStickyClick(s.id, e);
          }
        }}
        onMouseDown={(e) => e.preventDefault()}
      >
        {content.slice(a, b)}
      </span>
    );
    cursor = b;
  }
  if (cursor < len) parts.push(content.slice(cursor));
  return <>{parts}</>;
}

const STICKY_PANEL_MAX_W = 360;
const STICKY_PANEL_GAP = 8;
/** Rough height for vertical clamping inside the message (chrome + textarea + actions). */
const STICKY_PANEL_ESTIMATE_H = 220;

/** Coordinates relative to `messageRoot` (absolute positioning) so the panel scrolls with the message. */
function computeStickyEditPanelMessagePos(
  messageRoot: HTMLElement,
  anchor: HTMLElement,
  panelH: number
): { left: number; top: number } {
  const rootRect = messageRoot.getBoundingClientRect();
  const ar = anchor.getBoundingClientRect();
  const panelW = Math.min(STICKY_PANEL_MAX_W, Math.max(0, rootRect.width - 16));
  const left = -panelW - STICKY_PANEL_GAP;
  let top = ar.top - rootRect.top;
  top = Math.max(0, Math.min(top, rootRect.height - panelH));
  return { left, top };
}

function computeStickyComposerMessagePos(
  messageRoot: HTMLElement,
  clientY: number,
  panelH: number
): { left: number; top: number } {
  const rootRect = messageRoot.getBoundingClientRect();
  const panelW = Math.min(STICKY_PANEL_MAX_W, Math.max(0, rootRect.width - 16));
  const left = -panelW - STICKY_PANEL_GAP;
  let top = clientY - rootRect.top;
  top = Math.max(0, Math.min(top, rootRect.height - panelH));
  return { left, top };
}

function computeStickyEditPanelStackedMessagePos(
  messageRoot: HTMLElement,
  anchor: HTMLElement,
  panelH: number,
  stackIndex: number
): { left: number; top: number } {
  const base = computeStickyEditPanelMessagePos(messageRoot, anchor, panelH);
  const step = STICKY_PANEL_ESTIMATE_H + STICKY_PANEL_GAP;
  const rootH = messageRoot.getBoundingClientRect().height;
  let top = base.top + stackIndex * step;
  top = Math.max(0, Math.min(top, rootH - panelH));
  return { left: base.left, top };
}

interface MessageProps {
  message: MessageType;
  isHighlighted?: boolean;
  chatId?: string;
  linkedNoteId?: string | null;
  onAskAboutSelection?: (selectedText: string) => void;
  /** Called when the user clicks Thread on an assistant message. */
  onOpenThread?: (messageId: string) => void;
  /** Called when the user clicks Blowout on an assistant message. */
  onOpenBlowout?: (messageId: string) => void;
  /** When set and equal to message.id, blowout sections get outline ids for scroll-to-section. */
  blowoutMessageId?: string | null;
  /** When false, message pinning UI is hidden (e.g. in thread panel). Default true. */
  pinningEnabled?: boolean;
}

export default function Message({
  message,
  isHighlighted,
  chatId,
  linkedNoteId,
  onAskAboutSelection,
  onOpenThread,
  onOpenBlowout,
  blowoutMessageId,
  pinningEnabled = true,
}: MessageProps) {
  const isUser = message.role === 'user';
  const canPin = pinningEnabled && Boolean(chatId) && !message.parentMessageId;
  const navigate = useNavigate();
  const { current: stickyPopoverTarget, openSticky, minimizeSticky } = useChatStickyPopover();
  const {
    createNote,
    setNoteDocument,
    updateNote,
    highlightsInMessages,
    stickyNotesInMessages,
    addMessageHighlight,
    addMessageStickyNote,
    updateMessageStickyNote,
    removeMessageStickyNote,
    openMessageHighlightPanel,
    activeMessageHighlightId,
    activeChatId,
    stickyAnchorsVisible,
    stickyShowAllPanels,
    pinnedChatMessages,
    pinMessage,
    unpinMessage,
    setMessageTags,
    chats,
  } = useStore();
  const isPinned = useMemo(
    () =>
      Boolean(
        chatId &&
          pinnedChatMessages.some((p) => p.chatId === chatId && p.messageId === message.id)
      ),
    [chatId, message.id, pinnedChatMessages]
  );
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [stickyComposerOpen, setStickyComposerOpen] = useState(false);
  const [composerOffset, setComposerOffset] = useState<{ left: number; top: number } | null>(null);
  const [stickyDraft, setStickyDraft] = useState('');
  const [stickyEditDraft, setStickyEditDraft] = useState('');
  const [showAllDrafts, setShowAllDrafts] = useState<Record<string, string>>({});
  const [showAllPositions, setShowAllPositions] = useState<Record<string, { left: number; top: number }>>(
    {}
  );
  /** Position relative to message root (absolute); scrolls with the message. */
  const [stickyPopoverOffset, setStickyPopoverOffset] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const pendingSelectedTextRef = useRef<string | null>(null);
  const pendingOffsetsRef = useRef<{ startOffset: number; endOffset: number } | null>(null);
  /** Cloned on contextmenu — live Selection is often cleared before the menu item click fires. */
  const pendingRangeRef = useRef<Range | null>(null);
  const contextMenuPosRef = useRef<{ x: number; y: number } | null>(null);
  const stickySaveOffsetsRef = useRef<{ startOffset: number; endOffset: number } | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const userContentRef = useRef<HTMLDivElement>(null);
  const messageRootRef = useRef<HTMLDivElement>(null);
  const tagPopoverWrapRef = useRef<HTMLDivElement>(null);
  const [tagPopoverOpen, setTagPopoverOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');

  const openStickyForThisMessage =
    stickyPopoverTarget?.messageId === message.id ? stickyPopoverTarget : null;
  const activeStickyNoteId = openStickyForThisMessage?.stickyId ?? null;

  const blowoutChunks = useMemo(
    () =>
      !isUser && blowoutMessageId === message.id
        ? blowoutChunksWithGlobalOffsets(message.content)
        : null,
    [isUser, blowoutMessageId, message.id, message.content]
  );

  const messageHighlights = useMemo(
    () =>
      chatId
        ? highlightsInMessages.filter((h) => h.messageId === message.id && h.chatId === chatId)
        : [],
    [highlightsInMessages, message.id, chatId]
  );

  const messageStickyNotes = useMemo(
    () =>
      chatId
        ? stickyNotesInMessages.filter((n) => n.messageId === message.id && n.chatId === chatId)
        : [],
    [stickyNotesInMessages, message.id, chatId]
  );

  const showAllModeForChat = Boolean(stickyShowAllPanels && chatId && chatId === activeChatId);
  const anchorsOutlineOn = stickyShowAllPanels || stickyAnchorsVisible;
  const showAllPanelsHere = showAllModeForChat && messageStickyNotes.length > 0;

  const sortedStickyNotes = useMemo(
    () => [...messageStickyNotes].sort((a, b) => a.startOffset - b.startOffset),
    [messageStickyNotes]
  );

  useEffect(() => {
    if (!showAllPanelsHere) {
      setShowAllDrafts({});
      return;
    }
    setShowAllDrafts((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const n of messageStickyNotes) {
        if (next[n.id] === undefined) next[n.id] = n.body;
      }
      for (const id of Object.keys(next)) {
        if (!messageStickyNotes.some((m) => m.id === id)) delete next[id];
      }
      return next;
    });
  }, [showAllPanelsHere, messageStickyNotes]);

  useLayoutEffect(() => {
    if (!showAllPanelsHere) {
      setShowAllPositions({});
      return;
    }
    const root = messageRootRef.current;
    if (!root) return;
    const next: Record<string, { left: number; top: number }> = {};
    sortedStickyNotes.forEach((n, i) => {
      const el = root.querySelector(`[data-sticky-id="${n.id}"]`) as HTMLElement | null;
      if (!el) return;
      next[n.id] = computeStickyEditPanelStackedMessagePos(
        root,
        el,
        STICKY_PANEL_ESTIMATE_H,
        i
      );
    });
    setShowAllPositions(next);
  }, [showAllPanelsHere, sortedStickyNotes, message.content, blowoutMessageId, message.id]);

  useEffect(() => {
    const sid = openStickyForThisMessage?.stickyId;
    if (!sid) {
      setStickyEditDraft('');
      return;
    }
    const note = messageStickyNotes.find((n) => n.id === sid);
    setStickyEditDraft(note?.body ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-seed when switching which sticky is open; avoid wiping edits when store updates
  }, [openStickyForThisMessage?.stickyId]);

  useEffect(() => {
    if (!openStickyForThisMessage) setStickyPopoverOffset(null);
  }, [openStickyForThisMessage]);

  const resolveOffsetsFromPendingSelection = useCallback((): {
    startOffset: number;
    endOffset: number;
  } | null => {
    const root = isUser ? userContentRef.current : contentRef.current;
    const cached = pendingOffsetsRef.current;
    if (cached && cached.startOffset < cached.endOffset) return cached;
    const range = pendingRangeRef.current;
    if (!root || !range || range.collapsed) return null;
    return isUser
      ? getRangeSourceOffsetsPlainText(message.content, root, range)
      : getRangeSourceOffsets(message.content, root, range);
  }, [isUser, message.content]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (!chatId) return;
      e.preventDefault();
      const sel = window.getSelection();
      const selectedText = sel?.toString().trim() || null;
      pendingSelectedTextRef.current = selectedText;
      pendingOffsetsRef.current = null;
      pendingRangeRef.current = null;
      if (sel?.rangeCount && !sel.isCollapsed) {
        try {
          pendingRangeRef.current = sel.getRangeAt(0).cloneRange();
        } catch {
          pendingRangeRef.current = null;
        }
        const root = isUser ? userContentRef.current : contentRef.current;
        if (root) {
          const off = isUser
            ? getSelectionSourceOffsetsPlainText(message.content, root, sel)
            : getSelectionSourceOffsets(message.content, root, sel);
          if (off && off.startOffset < off.endOffset) pendingOffsetsRef.current = off;
        }
      }
      if (isUser && !selectedText && !onAskAboutSelection && !canPin) return;
      contextMenuPosRef.current = { x: e.clientX, y: e.clientY };
      setContextMenu({ x: e.clientX, y: e.clientY });
    },
    [isUser, chatId, onAskAboutSelection, message.content, canPin]
  );

  const handleCreateNoteFromMessage = useCallback(() => {
    if (!chatId) return;
    const noteId = createNote({
      linkedMessageId: message.id,
      linkedChatId: chatId,
      folderId: null,
    });
    const doc = noteBlocksFromMarkdown(message.content);
    if (doc) setNoteDocument(noteId, doc);
    const firstLine =
      message.content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0) ?? '';
    updateNote(noteId, { title: firstLine.slice(0, 100) || 'Untitled' });
    setContextMenu(null);
    pendingOffsetsRef.current = null;
    pendingRangeRef.current = null;
    contextMenuPosRef.current = null;
    navigate(`/dashboard/notes/${noteId}`);
  }, [
    chatId,
    createNote,
    message.content,
    message.id,
    navigate,
    setNoteDocument,
    updateNote,
  ]);

  const handleCreateNoteFromSelection = useCallback(() => {
    if (!chatId) return;
    const offsets = resolveOffsetsFromPendingSelection();
    const fallback = pendingSelectedTextRef.current?.trim() ?? '';
    const snippet =
      offsets && offsets.startOffset < offsets.endOffset
        ? message.content.slice(offsets.startOffset, offsets.endOffset).trim()
        : fallback;
    if (!snippet) return;
    const noteId = createNote({
      linkedMessageId: message.id,
      linkedChatId: chatId,
      folderId: null,
    });
    const doc = noteBlocksFromMarkdown(snippet);
    if (doc) setNoteDocument(noteId, doc);
    const firstLine =
      snippet
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0) ?? '';
    updateNote(noteId, { title: firstLine.slice(0, 100) || 'Untitled' });
    setContextMenu(null);
    pendingSelectedTextRef.current = null;
    pendingOffsetsRef.current = null;
    pendingRangeRef.current = null;
    contextMenuPosRef.current = null;
    navigate(`/dashboard/notes/${noteId}`);
  }, [
    chatId,
    createNote,
    message.content,
    message.id,
    navigate,
    resolveOffsetsFromPendingSelection,
    setNoteDocument,
    updateNote,
  ]);

  const handleAskAboutClick = useCallback(() => {
    const text = pendingSelectedTextRef.current?.trim();
    if (text && onAskAboutSelection) {
      onAskAboutSelection(text);
    }
    setContextMenu(null);
    pendingSelectedTextRef.current = null;
    pendingOffsetsRef.current = null;
    pendingRangeRef.current = null;
    contextMenuPosRef.current = null;
  }, [onAskAboutSelection]);

  const handleHighlightMenu = useCallback(() => {
    if (!chatId || !contentRef.current || isUser) return;
    const offsets = resolveOffsetsFromPendingSelection();
    if (!offsets) return;
    const id = addMessageHighlight({
      messageId: message.id,
      chatId,
      startOffset: offsets.startOffset,
      endOffset: offsets.endOffset,
      color: DEFAULT_MESSAGE_HIGHLIGHT_COLOR,
    });
    setContextMenu(null);
    pendingSelectedTextRef.current = null;
    pendingOffsetsRef.current = null;
    pendingRangeRef.current = null;
    contextMenuPosRef.current = null;
    window.getSelection()?.removeAllRanges();
    openMessageHighlightPanel(id);
  }, [
    chatId,
    isUser,
    message.id,
    addMessageHighlight,
    openMessageHighlightPanel,
    resolveOffsetsFromPendingSelection,
  ]);

  const handleHighlightMarkClick = useCallback(
    (id: string) => {
      openMessageHighlightPanel(id);
    },
    [openMessageHighlightPanel]
  );

  const handleStickyNoteMenuClick = useCallback(() => {
    if (!chatId) return;
    const off = resolveOffsetsFromPendingSelection();
    if (!off || off.startOffset >= off.endOffset) return;
    stickySaveOffsetsRef.current = off;
    const pos = contextMenuPosRef.current;
    const root = messageRootRef.current;
    const clientY = pos?.y ?? root?.getBoundingClientRect().top ?? 0;
    if (root) {
      setComposerOffset(computeStickyComposerMessagePos(root, clientY, STICKY_PANEL_ESTIMATE_H));
    } else {
      setComposerOffset({ left: 0, top: 0 });
    }
    setStickyDraft('');
    setStickyComposerOpen(true);
    setContextMenu(null);
    pendingSelectedTextRef.current = null;
    pendingOffsetsRef.current = null;
    pendingRangeRef.current = null;
    contextMenuPosRef.current = null;
    window.getSelection()?.removeAllRanges();
  }, [chatId, resolveOffsetsFromPendingSelection]);

  const closeStickyComposer = useCallback(() => {
    setStickyComposerOpen(false);
    setComposerOffset(null);
    setStickyDraft('');
    stickySaveOffsetsRef.current = null;
    pendingOffsetsRef.current = null;
  }, []);

  const handleStickyComposerSave = useCallback(() => {
    const body = stickyDraft.trim();
    const off = stickySaveOffsetsRef.current;
    if (!chatId || !off || !body) return;
    addMessageStickyNote({
      chatId,
      messageId: message.id,
      startOffset: off.startOffset,
      endOffset: off.endOffset,
      body,
    });
    closeStickyComposer();
  }, [chatId, message.id, stickyDraft, addMessageStickyNote, closeStickyComposer]);

  const handleStickyNoteMarkClick = useCallback(
    (stickyId: string, e: SyntheticEvent<HTMLElement>) => {
      const anchor = e.currentTarget as HTMLElement;
      const root = messageRootRef.current;
      if (root) {
        setStickyPopoverOffset(
          computeStickyEditPanelMessagePos(root, anchor, STICKY_PANEL_ESTIMATE_H)
        );
      } else {
        setStickyPopoverOffset({ left: 0, top: STICKY_PANEL_GAP });
      }
      openSticky(message.id, stickyId);
    },
    [message.id, openSticky]
  );

  const openStickyNote = messageStickyNotes.find((n) => n.id === openStickyForThisMessage?.stickyId);

  const trimmedEdit = stickyEditDraft.trim();
  const canSaveSticky =
    Boolean(openStickyNote && trimmedEdit && trimmedEdit !== openStickyNote.body);

  const handleStickyPopoverSave = useCallback(() => {
    if (!openStickyNote || !trimmedEdit || trimmedEdit === openStickyNote.body) return;
    updateMessageStickyNote(openStickyNote.id, { body: trimmedEdit });
  }, [openStickyNote, trimmedEdit, updateMessageStickyNote]);

  const handleStickyPopoverDelete = useCallback(() => {
    if (!openStickyNote) return;
    removeMessageStickyNote(openStickyNote.id);
    minimizeSticky();
  }, [openStickyNote, removeMessageStickyNote, minimizeSticky]);

  const handleShowAllStickySave = useCallback(
    (stickyId: string) => {
      const t = (showAllDrafts[stickyId] ?? '').trim();
      const note = messageStickyNotes.find((n) => n.id === stickyId);
      if (!note || !t || t === note.body) return;
      updateMessageStickyNote(stickyId, { body: t });
    },
    [showAllDrafts, messageStickyNotes, updateMessageStickyNote]
  );

  const handleShowAllStickyDelete = useCallback(
    (stickyId: string) => {
      removeMessageStickyNote(stickyId);
      setShowAllDrafts((p) => {
        const n = { ...p };
        delete n[stickyId];
        return n;
      });
    },
    [removeMessageStickyNote]
  );

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard API not available or failed
    }
  }, [message.content]);

  const handlePinToggle = useCallback(() => {
    if (!chatId || !canPin) return;
    if (isPinned) unpinMessage(chatId, message.id);
    else pinMessage(chatId, message.id);
  }, [chatId, canPin, isPinned, message.id, pinMessage, unpinMessage]);

  const handlePinFromContextMenu = useCallback(() => {
    handlePinToggle();
    setContextMenu(null);
    pendingSelectedTextRef.current = null;
    pendingOffsetsRef.current = null;
    pendingRangeRef.current = null;
    contextMenuPosRef.current = null;
  }, [handlePinToggle]);

  const handleAddMessageTagsSubmit = useCallback(() => {
    if (!chatId) return;
    const added = normalizeTagsFromInput(tagDraft);
    if (added.length === 0) {
      setTagPopoverOpen(false);
      return;
    }
    setMessageTags(chatId, message.id, mergeMessageTags(message.tags, added));
    setTagDraft('');
    setTagPopoverOpen(false);
  }, [chatId, tagDraft, message.id, message.tags, setMessageTags]);

  const isAskAboutThis = isUser && Boolean(message.contextUsed);
  const hasReferenceChat = isUser && Boolean(message.referencedChatId);
  const referenceChatTitle = useMemo(() => {
    if (!message.referencedChatId) return '';
    const c = chats.find((x) => x.id === message.referencedChatId);
    return c?.title ?? 'Deleted chat';
  }, [message.referencedChatId, chats]);
  const useContextBubbleStyle = isAskAboutThis || hasReferenceChat;

  const editPopoverPos = stickyPopoverOffset ?? { left: 0, top: STICKY_PANEL_GAP };

  useEffect(() => {
    if (!tagPopoverOpen) return;
    const onDown = (e: MouseEvent) => {
      const el = tagPopoverWrapRef.current;
      if (el && !el.contains(e.target as Node)) {
        setTagPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [tagPopoverOpen]);

  return (
    <div
      ref={messageRootRef}
      className={`relative flex max-w-[85%] flex-col items-end gap-1 transition-shadow duration-300 ${
        !isUser ? 'items-start' : ''
      } ${isHighlighted ? 'animate-message-highlight' : ''} ${
        isPinned && canPin ? 'rounded-2xl ring-2 ring-amber-400/50 ring-offset-2 ring-offset-[var(--bg-base)]' : ''
      }`}
    >
      {isUser ? (
        <>
          {isAskAboutThis && (
            <span className="text-xs text-[var(--text-secondary)]" aria-hidden>
              ↳ Selection
            </span>
          )}
          {hasReferenceChat && (
            <span className="max-w-full truncate text-xs text-[var(--text-secondary)]" title={referenceChatTitle}>
              Reference · {referenceChatTitle}
            </span>
          )}
          <div
            ref={userContentRef}
            className={`whitespace-pre-wrap text-[15px] leading-[1.55] select-text ${
              useContextBubbleStyle
                ? 'rounded-full bg-[var(--bg-elevated)] px-4 py-2 text-[var(--text-primary)]'
                : 'rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-white'
            }`}
            onContextMenu={handleContextMenu}
          >
            {renderPlainWithStickyNotes(
              message.content,
              messageStickyNotes,
              activeStickyNoteId,
              handleStickyNoteMarkClick,
              anchorsOutlineOn
            )}
          </div>
          {canPin && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handlePinToggle}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                aria-label={isPinned ? 'Unpin message' : 'Pin message'}
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                  />
                </svg>
                {isPinned ? 'Unpin' : 'Pin'}
              </button>
            </div>
          )}
        </>
      ) : (
        <div
          className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-[var(--text-primary)] ${isHighlighted ? 'animate-message-highlight' : ''}`}
        >
          <div className="space-y-1">
            {linkedNoteId && (
              <div className="flex justify-start">
                <a
                  href={`/dashboard/notes/${linkedNoteId}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/dashboard/notes/${linkedNoteId}`);
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-[var(--accent)] hover:bg-white/[0.06]"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  Open linked note
                </a>
              </div>
            )}
            <div
              ref={contentRef}
              className="message-content text-[15px] leading-[1.55] select-text"
              onContextMenu={handleContextMenu}
            >
              {blowoutChunks && blowoutChunks.length > 0 ? (
                <div className="space-y-0">
                  {blowoutChunks.map((chunk, i) => (
                    <div
                      key={`${i}-${chunk.markdown.slice(0, 20)}`}
                      id={`outline-${i}`}
                      className="scroll-mt-6"
                    >
                      <MarkdownWithHighlights
                        markdown={chunk.markdown}
                        highlights={messageHighlights}
                        stickyNotes={messageStickyNotes}
                        sourceOffsetBase={chunk.globalStart}
                        sourceOffsetEnd={chunk.globalEnd}
                        compactParagraphs
                        activeHighlightId={activeMessageHighlightId}
                        onHighlightMarkClick={handleHighlightMarkClick}
                        activeStickyNoteId={activeStickyNoteId}
                        onStickyNoteMarkClick={handleStickyNoteMarkClick}
                        stickyAnchorsOutlineVisible={anchorsOutlineOn}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <MarkdownWithHighlights
                  markdown={message.content}
                  highlights={messageHighlights}
                  stickyNotes={messageStickyNotes}
                  sourceOffsetBase={0}
                  sourceOffsetEnd={message.content.length}
                  activeHighlightId={activeMessageHighlightId}
                  onHighlightMarkClick={handleHighlightMarkClick}
                  activeStickyNoteId={activeStickyNoteId}
                  onStickyNoteMarkClick={handleStickyNoteMarkClick}
                  stickyAnchorsOutlineVisible={anchorsOutlineOn}
                />
              )}
            </div>
            {chatId && (
              <div className="relative mt-2" ref={tagPopoverWrapRef}>
                <ul className="list-none flex flex-wrap items-center gap-1.5" aria-label="Message tags">
                  {(message.tags ?? []).map((tag) => {
                    const c = tagPillColorClasses(tag);
                    return (
                      <li key={tag} className="list-none">
                        <span
                          className={`inline-flex max-w-full items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs ${c.bg} ${c.text} ${c.border}`}
                        >
                          <span className="truncate">#{tag}</span>
                          <button
                            type="button"
                            className="shrink-0 rounded p-0.5 hover:bg-white/10"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() => {
                              setMessageTags(
                                chatId,
                                message.id,
                                (message.tags ?? []).filter((t) => t !== tag)
                              );
                            }}
                          >
                            ×
                          </button>
                        </span>
                      </li>
                    );
                  })}
                  <li className="list-none">
                    <button
                      type="button"
                      className="rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                      aria-expanded={tagPopoverOpen}
                      aria-controls={`message-tag-panel-${message.id}`}
                      onClick={() =>
                        setTagPopoverOpen((o) => {
                          if (!o) setTagDraft('');
                          return !o;
                        })
                      }
                    >
                      Add tag
                    </button>
                  </li>
                </ul>
                {tagPopoverOpen && (
                  <div
                    id={`message-tag-panel-${message.id}`}
                    role="dialog"
                    aria-label="Add tags"
                    className="absolute left-0 top-full z-[70] mt-1 w-[min(100%,280px)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 shadow-xl"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <label htmlFor={`message-tag-input-${message.id}`} className="sr-only">
                      Tag names
                    </label>
                    <input
                      id={`message-tag-input-${message.id}`}
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMessageTagsSubmit();
                        }
                      }}
                      placeholder="#code or code, research"
                      className="mb-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
                    />
                    <p className="mb-1.5 text-xs text-[var(--text-secondary)]">Suggestions</p>
                    <div className="mb-3 flex flex-wrap gap-1">
                      {SUGGESTED_MESSAGE_TAGS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                          onClick={() => {
                            if (!chatId) return;
                            setMessageTags(chatId, message.id, mergeMessageTags(message.tags, [t]));
                          }}
                        >
                          #{t}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTagPopoverOpen(false);
                          setTagDraft('');
                        }}
                        className="rounded-lg px-3 py-1.5 text-sm text-[var(--accent)] hover:bg-white/[0.06]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleAddMessageTagsSubmit}
                        className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="mt-2 flex items-center gap-1 border-t border-[var(--border-subtle)] pt-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                aria-label="Copy response"
              >
                {copied ? (
                  <>
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Copied
                  </>
                ) : (
                  <>
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                    Copy
                  </>
                )}
              </button>
              {onOpenThread && (
                <button
                  type="button"
                  onClick={() => onOpenThread(message.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label="Open thread"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
                    />
                  </svg>
                  Thread
                </button>
              )}
              {onOpenBlowout && (
                <button
                  type="button"
                  onClick={() => onOpenBlowout(message.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label="Open blowout outline"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
                  </svg>
                  Blowout
                </button>
              )}
              {chatId && (
                <button
                  type="button"
                  onClick={handleCreateNoteFromMessage}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label="Add message to note"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11V9m0 0V7m0 2h2m-2 0H10" />
                  </svg>
                  Add to note
                </button>
              )}
              {canPin && (
                <button
                  type="button"
                  onClick={handlePinToggle}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label={isPinned ? 'Unpin message' : 'Pin message'}
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                    />
                  </svg>
                  {isPinned ? 'Unpin' : 'Pin'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {contextMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[10000]"
              aria-hidden
              onClick={() => {
                setContextMenu(null);
                pendingSelectedTextRef.current = null;
                pendingOffsetsRef.current = null;
                pendingRangeRef.current = null;
                contextMenuPosRef.current = null;
              }}
            />
            <div
              className="fixed z-[10001] min-w-[160px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1 shadow-xl"
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onMouseDown={(e) => e.preventDefault()}
              role="menu"
            >
              {pendingSelectedTextRef.current && onAskAboutSelection && (
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
                  onClick={handleAskAboutClick}
                >
                  Ask about this
                </button>
              )}
              {!isUser && pendingSelectedTextRef.current && (
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
                  onClick={handleHighlightMenu}
                >
                  Highlight
                </button>
              )}
              {pendingSelectedTextRef.current && chatId && (
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
                  onClick={handleStickyNoteMenuClick}
                >
                  Sticky note
                </button>
              )}
              {!isUser && (
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
                  onClick={
                    pendingSelectedTextRef.current
                      ? handleCreateNoteFromSelection
                      : handleCreateNoteFromMessage
                  }
                >
                  {pendingSelectedTextRef.current
                    ? 'Create note from selected text'
                    : 'Create note from message'}
                </button>
              )}
              {canPin && (
                <button
                  type="button"
                  role="menuitem"
                  className="w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
                  onClick={handlePinFromContextMenu}
                >
                  {isPinned ? 'Unpin message' : 'Pin message'}
                </button>
              )}
            </div>
          </>,
          document.body
        )}
      {stickyComposerOpen &&
        composerOffset &&
        createPortal(
          <div className="fixed inset-0 z-[55]" aria-hidden onClick={closeStickyComposer} />,
          document.body
        )}
      {stickyComposerOpen && composerOffset && (
        <div
          className="absolute z-[60] w-[min(100%,360px)] max-w-[360px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-xl"
          style={{ left: composerOffset.left, top: composerOffset.top }}
          role="dialog"
          aria-label="New sticky note"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <p className="mb-3 text-sm font-medium text-[var(--text-primary)]">Sticky note</p>
          <textarea
            value={stickyDraft}
            onChange={(e) => setStickyDraft(e.target.value)}
            placeholder="Write your note…"
            rows={3}
            className="mb-4 w-full resize-none rounded-xl border border-[#3b82f6] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeStickyComposer}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--accent)] hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!stickyDraft.trim()}
              onClick={handleStickyComposerSave}
              className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </div>
      )}
      {showAllPanelsHere &&
        sortedStickyNotes.map((note) => {
          const pos = showAllPositions[note.id] ?? { left: -STICKY_PANEL_MAX_W - STICKY_PANEL_GAP, top: STICKY_PANEL_GAP };
          const draft = showAllDrafts[note.id] ?? note.body;
          const trimmed = draft.trim();
          const canSave = Boolean(trimmed && trimmed !== note.body);
          return (
            <div
              key={note.id}
              className="absolute z-[60] w-[min(100%,360px)] max-w-[360px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-xl"
              style={{ left: pos.left, top: pos.top }}
              role="dialog"
              aria-label="Sticky note"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <p className="mb-3 text-sm font-medium text-[var(--text-primary)]">Sticky note</p>
              <textarea
                value={draft}
                onChange={(e) =>
                  setShowAllDrafts((p) => ({
                    ...p,
                    [note.id]: e.target.value,
                  }))
                }
                placeholder="Write your note…"
                rows={4}
                className="mb-4 w-full resize-none rounded-xl border border-[#3b82f6] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleShowAllStickyDelete(note.id)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-red-400 hover:bg-white/[0.06]"
                >
                  Delete
                </button>
                <button
                  type="button"
                  disabled={!canSave}
                  onClick={() => handleShowAllStickySave(note.id)}
                  className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Save
                </button>
              </div>
            </div>
          );
        })}
      {openStickyForThisMessage && openStickyNote && !showAllPanelsHere && (
        <div
          className="absolute z-[60] w-[min(100%,360px)] max-w-[360px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-xl"
          style={{ left: editPopoverPos.left, top: editPopoverPos.top }}
          role="dialog"
          aria-label="Sticky note"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--text-primary)]">Sticky note</p>
            <button
              type="button"
              onClick={minimizeSticky}
              className="rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="Minimize sticky note"
            >
              Minimize
            </button>
          </div>
          <textarea
            value={stickyEditDraft}
            onChange={(e) => setStickyEditDraft(e.target.value)}
            placeholder="Write your note…"
            rows={4}
            className="mb-4 w-full resize-none rounded-xl border border-[#3b82f6] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleStickyPopoverDelete}
              className="rounded-lg px-3 py-2 text-sm font-medium text-red-400 hover:bg-white/[0.06]"
            >
              Delete
            </button>
            <button
              type="button"
              disabled={!canSaveSticky}
              onClick={handleStickyPopoverSave}
              className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
