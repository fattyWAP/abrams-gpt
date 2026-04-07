import { useRef } from 'react';
import type { Message } from '../store/types';

interface MinimapProps {
  messages: Message[];
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onSelectMessagePair?: (indices: number[]) => void;
  highlightedIndices?: number[] | null;
}

export default function Minimap({
  messages,
  scrollHeight,
  clientHeight,
  scrollRef,
  onSelectMessagePair,
  highlightedIndices,
}: MinimapProps) {
  const minimapRef = useRef<HTMLDivElement>(null);

  const handleRowClick = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    if (!onSelectMessagePair) return;
    const msg = messages[index];
    if (!msg) return;
    let pair: number[];
    if (msg.role === 'user') {
      pair = index + 1 < messages.length ? [index, index + 1] : [index];
    } else {
      pair = index > 0 ? [index - 1, index] : [index];
    }
    onSelectMessagePair(pair);
  };

  const handleBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = minimapRef.current;
    const scrollEl = scrollRef.current;
    if (!el || !scrollEl || scrollHeight <= 0) return;
    const rect = el.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const fraction = Math.max(0, Math.min(1, y / rect.height));
    const newScrollTop = fraction * scrollHeight - clientHeight / 2;
    scrollEl.scrollTop = Math.max(0, newScrollTop);
  };

  const PREVIEW_LENGTH = 36;

  if (messages.length === 0) {
    return (
      <div className="flex w-36 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-1.5">
        <div className="flex-1 rounded bg-white/[0.04]" />
        <p className="mt-1 truncate px-0.5 text-[10px] text-[var(--text-secondary)]">No messages</p>
      </div>
    );
  }

  return (
    <div
      ref={minimapRef}
      className="relative flex w-36 shrink-0 cursor-pointer flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-1.5"
      onClick={handleBackgroundClick}
      role="presentation"
      aria-label="Minimap: click to scroll"
    >
      <div className="relative flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden rounded py-0.5">
        {messages.map((msg, index) => {
          const preview =
            msg.content.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_LENGTH) +
            (msg.content.length > PREVIEW_LENGTH ? '…' : '');
          const isHighlighted = highlightedIndices?.includes(index) ?? false;
          return (
            <div
              key={msg.id}
              role="button"
              tabIndex={0}
              className={`flex min-h-[20px] flex-1 cursor-pointer items-center rounded px-1.5 py-0.5 transition-colors ${
                msg.role === 'user'
                  ? 'justify-end bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'justify-start bg-white/[0.06] text-[var(--text-secondary)]'
              } ${isHighlighted ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-sidebar)]' : ''}`}
              title={msg.content.slice(0, 200)}
              onClick={(e) => handleRowClick(e, index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleRowClick(e as unknown as React.MouseEvent, index);
                }
              }}
            >
              <span className="truncate text-[10px] leading-tight">{preview || '(empty)'}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
