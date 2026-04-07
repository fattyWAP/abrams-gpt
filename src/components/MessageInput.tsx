import { useState, useRef, useCallback, useMemo } from 'react';
import { useStore } from '../store/state';
import PromptPicker from './PromptPicker';

interface MessageInputProps {
  chatId: string;
  /** Selected text from the chat to use as context (ask about this). */
  selectedTextContext?: string | null;
  onClearSelectedContext?: () => void;
  /** When set, sends messages as thread replies under this message. */
  threadReplyTo?: { chatId: string; messageId: string } | null;
  /** Called when the user clears thread reply mode (e.g. close thread panel). */
  onClearThreadReply?: () => void;
}

const CONTEXT_PREVIEW_MAX = 80;
const PASTE_PROMPT_THRESHOLD = 150;
const PASTED_PREVIEW_MAX = 120;

export default function MessageInput({
  chatId,
  selectedTextContext,
  onClearSelectedContext,
  threadReplyTo,
  onClearThreadReply,
}: MessageInputProps) {
  const [value, setValue] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [pastedModalOpen, setPastedModalOpen] = useState(false);
  const [pastedModalValue, setPastedModalValue] = useState('');
  const [promptPickerOpen, setPromptPickerOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const {
    addMessage,
    isSending,
    queuedMessages,
    prompts,
    pendingReferenceChatId,
    setPendingReferenceChat,
    chats,
    setActiveChat,
  } = useStore();
  const queueForThisChat = queuedMessages.filter((m) => m.chatId === chatId);
  const sortedPrompts = useMemo(
    () => [...prompts].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [prompts]
  );

  const referencedChat = useMemo(() => {
    if (!pendingReferenceChatId) return null;
    return chats.find((c) => c.id === pendingReferenceChatId) ?? null;
  }, [pendingReferenceChatId, chats]);

  const referenceTitlePreview = useMemo(() => {
    const t = referencedChat?.title ?? 'Unknown chat';
    return t.length > CONTEXT_PREVIEW_MAX ? `${t.slice(0, CONTEXT_PREVIEW_MAX)}…` : t;
  }, [referencedChat]);

  const openPastedModal = useCallback(() => {
    setPastedModalValue(pastedContent);
    setPastedModalOpen(true);
  }, [pastedContent]);

  const closePastedModal = useCallback(() => {
    setPastedContent(pastedModalValue);
    setPastedModalOpen(false);
  }, [pastedModalValue]);

  const clearPasted = useCallback(() => {
    setPastedContent('');
    setPastedModalOpen(false);
  }, []);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData('text/plain');
    const isPromptLike = text.includes('\n') || text.length > PASTE_PROMPT_THRESHOLD;
    if (isPromptLike) {
      e.preventDefault();
      setPastedContent(text);
    }
  }, []);

  const send = useCallback(() => {
    const fullText = [pastedContent.trim(), value.trim()].filter(Boolean).join('\n\n');
    if (!fullText) return;
    setValue('');
    setPastedContent('');
    setPastedModalOpen(false);
    const refId = pendingReferenceChatId;
    if (threadReplyTo) {
      addMessage(chatId, fullText, {
        parentMessageId: threadReplyTo.messageId,
        referenceChatId: refId ?? undefined,
      });
    } else {
      addMessage(chatId, fullText, {
        context: selectedTextContext ?? undefined,
        referenceChatId: refId ?? undefined,
      });
      onClearSelectedContext?.();
    }
    if (refId) setPendingReferenceChat(null);
  }, [
    chatId,
    value,
    pastedContent,
    addMessage,
    selectedTextContext,
    onClearSelectedContext,
    threadReplyTo,
    pendingReferenceChatId,
    setPendingReferenceChat,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === '/' && value === '' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      setPromptPickerOpen(true);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const contextPreview =
    selectedTextContext && selectedTextContext.length > CONTEXT_PREVIEW_MAX
      ? `${selectedTextContext.slice(0, CONTEXT_PREVIEW_MAX)}…`
      : selectedTextContext ?? '';

  const pastedPreview =
    pastedContent.length > PASTED_PREVIEW_MAX
      ? `${pastedContent.slice(0, PASTED_PREVIEW_MAX)}…`
      : pastedContent;

  const showContextChip = selectedTextContext && !threadReplyTo;
  const showThreadChip = Boolean(threadReplyTo);
  const showPastedChip = Boolean(pastedContent.trim());
  const showReferenceChip = Boolean(pendingReferenceChatId);

  const openReferencedChat = useCallback(() => {
    if (!pendingReferenceChatId) return;
    setActiveChat(pendingReferenceChatId);
    setPendingReferenceChat(null);
  }, [pendingReferenceChatId, setActiveChat, setPendingReferenceChat]);

  const hasComposerChips =
    showThreadChip || showReferenceChip || showContextChip || showPastedChip;

  return (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-3">
      {showThreadChip && (
        <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-t-lg border border-b-0 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <span className="text-[var(--text-secondary)]" aria-hidden>
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </span>
          <span className="min-w-0 flex-1 text-sm text-[var(--text-primary)]">Replying in thread</span>
          {onClearThreadReply && (
            <button
              type="button"
              onClick={onClearThreadReply}
              className="shrink-0 rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="Close thread"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      )}
      {showReferenceChip && (
        <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-t-lg border border-b-0 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <span className="text-[var(--text-secondary)]" aria-hidden title="Referenced chat">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </span>
          <span
            className="min-w-0 flex-1 truncate text-sm text-[var(--text-primary)]"
            title={referencedChat?.title ?? pendingReferenceChatId ?? ''}
          >
            {referenceTitlePreview}
          </span>
          <button
            type="button"
            onClick={openReferencedChat}
            disabled={!referencedChat}
            className="shrink-0 rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-40"
            aria-label="Open referenced chat"
            title="Open chat"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setPendingReferenceChat(null)}
            className="shrink-0 rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            aria-label="Remove reference chat"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      {showContextChip && (
        <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-t-lg border border-b-0 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <span className="text-[var(--text-secondary)]" aria-hidden>
            ↳
          </span>
          <span
            className="min-w-0 flex-1 truncate text-sm text-[var(--text-primary)]"
            title={selectedTextContext}
          >
            &quot;{contextPreview}&quot;
          </span>
          <button
            type="button"
            onClick={onClearSelectedContext}
            className="shrink-0 rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            aria-label="Clear selection context"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      {showPastedChip && (
        <div className="mx-auto mb-2 flex max-w-3xl items-start gap-2 rounded-t-lg border border-b-0 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <div
            role="button"
            tabIndex={0}
            onClick={openPastedModal}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPastedModal();
              }
            }}
            className="min-w-0 flex-1 cursor-pointer rounded-md py-1 text-left text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 focus:ring-offset-2 focus:ring-offset-[var(--bg-elevated)]"
            aria-label="Edit pasted content"
          >
            <p className="whitespace-pre-wrap break-words" title={pastedContent}>
              {pastedPreview}
            </p>
            <span className="mt-1.5 inline-block rounded bg-white/[0.08] px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
              PASTED
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearPasted();
            }}
            className="shrink-0 rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            aria-label="Clear pasted content"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      {(isSending || queueForThisChat.length > 0) && (
        <div className="mx-auto mb-2 max-w-3xl space-y-1">
          {isSending && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent)]" />
              Sending...
            </div>
          )}
          {queueForThisChat.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[var(--text-secondary)]">Queued:</span>
              {queueForThisChat.map((m, i) => (
                <span
                  key={i}
                  className="max-w-[200px] truncate rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)]"
                  title={m.content}
                >
                  {m.content}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="relative mx-auto max-w-3xl">
        {promptPickerOpen && (
          <div
            className="fixed inset-0 z-[35] bg-black/50"
            aria-hidden
            onClick={() => setPromptPickerOpen(false)}
          />
        )}
        {promptPickerOpen && (
          <div className="absolute bottom-full left-0 right-0 z-[45] mb-2">
            <PromptPicker
              prompts={sortedPrompts}
              onClose={() => setPromptPickerOpen(false)}
              onSelect={(p) => {
                setValue(p.body);
                setPromptPickerOpen(false);
                requestAnimationFrame(() => textareaRef.current?.focus());
              }}
            />
          </div>
        )}
        <div
          className={`flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20 ${hasComposerChips ? 'rounded-t-none' : ''}`}
        >
        <button
          type="button"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label="Add attachment"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setPromptPickerOpen(true)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label="Insert saved prompt"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </button>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder="Ask anything"
          rows={1}
          className="max-h-32 min-w-0 flex-1 resize-none bg-transparent text-[15px] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none"
        />
        <button
          type="button"
          onClick={send}
          disabled={!value.trim() && !pastedContent.trim()}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:pointer-events-none disabled:opacity-40"
          aria-label="Send"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
          </svg>
        </button>
        </div>
      </div>
      {pastedModalOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/50"
            aria-hidden
            onClick={closePastedModal}
          />
          <div className="fixed left-1/2 top-1/2 z-40 flex w-full max-w-2xl max-h-[85vh] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Pasted content</h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {`${(pastedModalValue.length / 1024).toFixed(2)} KB`}
                  {' · '}
                  {`${pastedModalValue ? pastedModalValue.split('\n').length : 0} lines`}
                  {' · '}
                  Formatting may be inconsistent from source
                </p>
              </div>
              <button
                type="button"
                onClick={closePastedModal}
                className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                aria-label="Close"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <textarea
              value={pastedModalValue}
              onChange={(e) => setPastedModalValue(e.target.value)}
              className="min-h-[200px] flex-1 resize-none border-0 bg-[var(--bg-base)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-0"
              placeholder="Pasted content"
              spellCheck={false}
            />
            <div className="shrink-0 border-t border-[var(--border-subtle)] px-4 py-2">
              <button
                type="button"
                onClick={closePastedModal}
                className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm text-white hover:bg-[var(--accent-hover)]"
              >
                Done
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
