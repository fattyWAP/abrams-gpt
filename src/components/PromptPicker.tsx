import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { Prompt } from '../store/types';
import { cardDescription } from '../lib/promptUtils';

interface PromptPickerProps {
  onClose: () => void;
  onSelect: (prompt: Prompt) => void;
  prompts: Prompt[];
}

export default function PromptPicker({ onClose, onSelect, prompts }: PromptPickerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-xl">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">All prompts (/)</h2>
        <Link
          to="/prompts?new=1"
          onClick={onClose}
          className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-white/90"
        >
          + Add new prompt
        </Link>
      </div>
      <div className="max-h-[min(40vh,280px)] overflow-y-auto px-2 py-2">
        {prompts.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-[var(--text-secondary)]">
            No saved prompts yet. Create one in Prompts or click above.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {prompts.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(p);
                    onClose();
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <span className="font-medium text-[var(--text-primary)]">{p.title}</span>
                  <span className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                    {cardDescription(p)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex justify-center border-t border-[var(--border-subtle)] py-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label="Close"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
