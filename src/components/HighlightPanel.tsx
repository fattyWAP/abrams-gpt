import { useCallback, useMemo, useState } from 'react';
import { useStore } from '../store/state';
import type { HighlightTag, MessageHighlight } from '../store/types';

const COLOR_PRESETS: { label: string; value: string }[] = [
  { label: 'Yellow', value: '#fef08a' },
  { label: 'Green', value: '#bbf7d0' },
  { label: 'Blue', value: '#bfdbfe' },
  { label: 'Pink', value: '#fbcfe8' },
  { label: 'Orange', value: '#fed7aa' },
  { label: 'Purple', value: '#e9d5ff' },
];

function snippetForHighlight(h: MessageHighlight, messages: { id: string; content: string }[]): string {
  const msg = messages.find((m) => m.id === h.messageId);
  if (!msg) return '';
  const s = Math.max(0, Math.min(h.startOffset, msg.content.length));
  const e = Math.max(s, Math.min(h.endOffset, msg.content.length));
  const raw = msg.content.slice(s, e).replace(/\s+/g, ' ').trim();
  return raw.length > 120 ? `${raw.slice(0, 120)}…` : raw;
}

function displayTagLabel(
  h: MessageHighlight,
  tagById: Map<string, HighlightTag>
): string | null {
  if (h.tagId) {
    const t = tagById.get(h.tagId);
    if (t) return t.label;
  }
  const n = h.note?.trim();
  return n || null;
}

function HighlightTagBadge({ label }: { label: string }) {
  return (
    <span
      className="mt-1.5 inline-block max-w-full min-w-0 self-start overflow-hidden text-ellipsis whitespace-nowrap rounded-md border border-[#d4a0a8] bg-[#fce8ec] px-2.5 py-1 text-center text-[11px] font-medium leading-snug text-[#2d2424]"
      title={label}
    >
      {label}
    </span>
  );
}

export default function HighlightPanel() {
  const {
    chats,
    activeChatId,
    highlightsInMessages,
    highlightTags,
    activeMessageHighlightId,
    setActiveMessageHighlightId,
    updateMessageHighlight,
    removeMessageHighlight,
    addHighlightTag,
    updateHighlightTag,
    deleteHighlightTag,
    closeMessageHighlightPanel,
    messageHighlightPanelOpen,
  } = useStore();

  const chat = activeChatId ? chats.find((c) => c.id === activeChatId) : null;
  const chatHighlights = useMemo(
    () =>
      activeChatId
        ? highlightsInMessages.filter((h) => h.chatId === activeChatId)
        : [],
    [highlightsInMessages, activeChatId]
  );

  const chatTagList = useMemo(
    () =>
      activeChatId ? highlightTags.filter((t) => t.chatId === activeChatId) : [],
    [highlightTags, activeChatId]
  );

  const tagById = useMemo(() => {
    const m = new Map<string, HighlightTag>();
    for (const t of chatTagList) m.set(t.id, t);
    return m;
  }, [chatTagList]);

  const sortedTags = useMemo(
    () => [...chatTagList].sort((a, b) => a.label.localeCompare(b.label)),
    [chatTagList]
  );

  const messages = chat?.messages ?? [];

  const sortedHighlights = useMemo(
    () => [...chatHighlights].sort((a, b) => a.startOffset - b.startOffset),
    [chatHighlights]
  );

  const active = sortedHighlights.find((h) => h.id === activeMessageHighlightId) ?? null;

  const [newTagName, setNewTagName] = useState('');
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editLabelDraft, setEditLabelDraft] = useState('');

  const handleColor = useCallback(
    (color: string) => {
      if (!active) return;
      updateMessageHighlight(active.id, { color });
    },
    [active, updateMessageHighlight]
  );

  const handleRemoveHighlight = useCallback(() => {
    if (!active) return;
    removeMessageHighlight(active.id);
  }, [active, removeMessageHighlight]);

  const handleCreateTag = useCallback(() => {
    if (!activeChatId) return;
    const id = addHighlightTag(activeChatId, newTagName);
    if (id) setNewTagName('');
  }, [activeChatId, newTagName, addHighlightTag]);

  const handleApplyTag = useCallback(
    (tagId: string) => {
      if (!active) return;
      updateMessageHighlight(active.id, { tagId, note: undefined });
    },
    [active, updateMessageHighlight]
  );

  const handleRemoveTagFromHighlight = useCallback(() => {
    if (!active) return;
    updateMessageHighlight(active.id, { tagId: undefined, note: undefined });
  }, [active, updateMessageHighlight]);

  const startEditTag = useCallback((t: HighlightTag) => {
    setEditingTagId(t.id);
    setEditLabelDraft(t.label);
  }, []);

  const commitEditTag = useCallback(() => {
    if (!editingTagId) return;
    updateHighlightTag(editingTagId, { label: editLabelDraft });
    setEditingTagId(null);
  }, [editingTagId, editLabelDraft, updateHighlightTag]);

  const handleDeleteTag = useCallback(
    (tag: HighlightTag) => {
      if (!window.confirm(`Delete tag "${tag.label}"? Highlights using it will lose this tag.`)) return;
      deleteHighlightTag(tag.id);
      if (editingTagId === tag.id) {
        setEditingTagId(null);
      }
    },
    [deleteHighlightTag, editingTagId]
  );

  const hasTagOnActive = Boolean(
    active && (active.tagId || (active.note && active.note.trim().length > 0))
  );

  if (!messageHighlightPanelOpen || !chat || !activeChatId) {
    return null;
  }

  return (
    <div className="flex w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-base)] md:w-[360px] md:min-w-[320px]">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Highlights</h2>
        <button
          type="button"
          onClick={closeMessageHighlightPanel}
          className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label="Close highlights"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3">
        <div>
          <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">In this chat</p>
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
            {sortedHighlights.length === 0 ? (
              <li className="px-2 py-2 text-xs text-[var(--text-secondary)]">No highlights yet.</li>
            ) : (
              sortedHighlights.map((h) => {
                const preview = snippetForHighlight(h, messages);
                const isSel = h.id === activeMessageHighlightId;
                const tagLabel = displayTagLabel(h, tagById);
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => setActiveMessageHighlightId(h.id)}
                      className={`flex min-w-0 w-full flex-col items-stretch rounded-md px-2 py-1.5 text-left text-xs leading-snug transition-colors ${
                        isSel
                          ? 'bg-white/[0.1] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="line-clamp-2">{preview || '(empty)'}</span>
                      {tagLabel ? <HighlightTagBadge label={tagLabel} /> : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-3">
          <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">Color</p>
          <div className="flex flex-wrap gap-2">
            {COLOR_PRESETS.map(({ label, value }) => (
              <button
                key={value}
                type="button"
                disabled={!active}
                title={label}
                aria-label={label}
                onClick={() => handleColor(value)}
                className="h-8 w-8 shrink-0 rounded-md border border-[var(--border-subtle)] disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: value }}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={!active}
            onClick={handleRemoveHighlight}
            className="mt-3 w-full rounded-lg border border-red-500/40 bg-red-500/[0.08] px-3 py-2 text-left text-sm text-red-200 hover:bg-red-500/[0.14] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Remove highlight
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Tags</p>
          <p className="text-[10px] leading-snug text-[var(--text-secondary)]">
            Select a highlight, then click a tag to apply it. Create tags below to reuse on other highlights.
          </p>

          <div className="flex gap-2">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCreateTag();
                }
              }}
              placeholder="Tag name"
              className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
            />
            <button
              type="button"
              onClick={handleCreateTag}
              disabled={!newTagName.trim()}
              className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-white/[0.06] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Create tag
            </button>
          </div>

          <ul className="max-h-48 space-y-1.5 overflow-y-auto">
            {sortedTags.length === 0 ? (
              <li className="py-2 text-xs text-[var(--text-secondary)]">No tags yet. Create one above.</li>
            ) : (
              sortedTags.map((tag) => {
                const isApplied = active?.tagId === tag.id;
                const isEditing = editingTagId === tag.id;
                return (
                  <li
                    key={tag.id}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5"
                  >
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          value={editLabelDraft}
                          onChange={(e) => setEditLabelDraft(e.target.value)}
                          onBlur={commitEditTag}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitEditTag();
                            }
                            if (e.key === 'Escape') {
                              setEditingTagId(null);
                            }
                          }}
                          className="min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2 py-1 text-xs text-[var(--text-primary)]"
                          autoFocus
                          aria-label="Edit tag name"
                        />
                        <button
                          type="button"
                          onClick={commitEditTag}
                          className="shrink-0 rounded px-2 py-1 text-xs text-[var(--accent)] hover:bg-white/[0.06]"
                        >
                          Save
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!active}
                          onClick={() => handleApplyTag(tag.id)}
                          title={active ? 'Apply to selected highlight' : 'Select a highlight first'}
                          className={`min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            isApplied
                              ? 'bg-[var(--accent)]/25 text-[var(--text-primary)] ring-1 ring-[var(--accent)]/50'
                              : 'text-[var(--text-primary)] hover:bg-white/[0.08]'
                          }`}
                        >
                          {tag.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditTag(tag)}
                          className="shrink-0 rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-[var(--text-primary)]"
                          aria-label={`Edit tag ${tag.label}`}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(tag)}
                          className="shrink-0 rounded p-1.5 text-[var(--text-secondary)] hover:bg-red-500/15 hover:text-red-300"
                          aria-label={`Delete tag ${tag.label}`}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </>
                    )}
                  </li>
                );
              })
            )}
          </ul>

          {active && hasTagOnActive ? (
            <button
              type="button"
              onClick={handleRemoveTagFromHighlight}
              className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-left text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            >
              Remove tag from this highlight
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
