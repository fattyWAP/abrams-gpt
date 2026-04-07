import { useMemo } from 'react';
import type { Message } from '../store/types';
import { sentencesForBlowout } from '../lib/sentencesForBlowout';

interface BlowoutPanelProps {
  message: Message;
  onClose: () => void;
  /** Called when user clicks a section; sectionId is outline-0, outline-1, etc. */
  onScrollToSection?: (messageId: string, sectionId: string) => void;
}

function previewPlain(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine.startsWith('```')) return 'Code block';
  const plain = oneLine
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1');
  if (plain.length <= 160) return plain;
  return `${plain.slice(0, 157)}…`;
}

export default function BlowoutPanel({ message, onClose, onScrollToSection }: BlowoutPanelProps) {
  const sections = useMemo(() => sentencesForBlowout(message.content), [message.content]);

  const handleItemClick = (index: number) => {
    const sectionId = `outline-${index}`;
    onScrollToSection?.(message.id, sectionId);
  };

  return (
    <div className="flex w-52 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-2 py-1.5">
        <h2 className="truncate text-xs font-medium text-[var(--text-primary)]">Blowout</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label="Close blowout"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {sections.length === 0 ? (
          <p className="text-[10px] text-[var(--text-secondary)]">No sections for this message.</p>
        ) : (
          <div className="space-y-1.5 text-[10px] text-[var(--text-primary)]">
            {sections.map((text, i) => (
              <div
                key={`${i}-${text.slice(0, 24)}`}
                className="rounded-md border border-[var(--border-subtle)] bg-white/[0.03] px-2 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => handleItemClick(i)}
                  className="w-full text-left hover:text-[var(--text-primary)]"
                >
                  <span className="mb-0.5 block text-[9px] font-medium text-[var(--text-secondary)]">
                    {i + 1}
                  </span>
                  <span className="line-clamp-4 break-words text-[var(--text-primary)]">
                    {previewPlain(text)}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
