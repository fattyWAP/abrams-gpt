import { useEffect, useState } from 'react';
import type { Folder, Prompt } from '../store/types';
import { getFolderTree, flattenFolderTree } from '../lib/folderTree';

interface PromptFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Omit<Prompt, 'id' | 'updatedAt'>) => void;
  initial?: Prompt | null;
  promptFolders: Folder[];
  onCreateFolder?: (name: string, parentId?: string | null) => string;
}

export default function PromptFormModal({
  open,
  onClose,
  onSave,
  initial,
  promptFolders,
  onCreateFolder,
}: PromptFormModalProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [language, setLanguage] = useState('');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [stepCount, setStepCount] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setBody(initial.body);
      setDescription(initial.description ?? '');
      setTagsInput(initial.tags.join(', '));
      setLanguage(initial.language ?? '');
      setFolderId(initial.folderId);
      setFavorite(initial.favorite);
      setIsPublic(initial.isPublic);
      setStepCount(initial.stepCount !== undefined ? String(initial.stepCount) : '');
    } else {
      setTitle('');
      setBody('');
      setDescription('');
      setTagsInput('');
      setLanguage('');
      setFolderId(null);
      setFavorite(false);
      setIsPublic(false);
      setStepCount('');
    }
    setShowNewFolder(false);
    setNewFolderName('');
  }, [open, initial]);

  if (!open) return null;

  const tree = getFolderTree(promptFolders);
  const flatFolders = flattenFolderTree(tree);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const sc = stepCount.trim() ? parseInt(stepCount, 10) : undefined;
    onSave({
      title: title.trim() || 'Untitled',
      body,
      description: description.trim() || undefined,
      tags,
      language: language.trim() || undefined,
      folderId,
      favorite,
      isPublic,
      stepCount: sc !== undefined && !Number.isNaN(sc) && sc >= 1 ? sc : undefined,
    });
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/60" aria-hidden onClick={onClose} />
      <div className="fixed left-1/2 top-1/2 z-[60] flex max-h-[90vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <h2 className="text-[var(--text-primary)]">{initial ? 'Edit prompt' : 'New prompt'}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                placeholder="Prompt title"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Body</span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={6}
                className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                placeholder="Full prompt text"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Description (optional, for cards)
              </span>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                placeholder="Short preview"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Tags (comma-separated)</span>
              <input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                placeholder="General, Email"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Language</span>
                <input
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  placeholder="en"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Step count</span>
                <input
                  value={stepCount}
                  onChange={(e) => setStepCount(e.target.value)}
                  type="number"
                  min={1}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  placeholder="Auto from lines"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Folder</span>
              <select
                value={folderId ?? ''}
                onChange={(e) => setFolderId(e.target.value || null)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">None</option>
                {flatFolders.map(({ folder, depth }) => (
                  <option key={folder.id} value={folder.id}>
                    {'\u00A0'.repeat(depth * 2)}
                    {folder.name}
                  </option>
                ))}
              </select>
            </label>
            {onCreateFolder && (
              <div className="flex flex-wrap items-center gap-2">
                {!showNewFolder ? (
                  <button
                    type="button"
                    onClick={() => setShowNewFolder(true)}
                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    + New folder
                  </button>
                ) : (
                  <div className="flex w-full gap-2">
                    <input
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name"
                      className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2 py-1.5 text-sm"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newFolderName.trim()) {
                            const id = onCreateFolder(newFolderName.trim());
                            setFolderId(id);
                            setNewFolderName('');
                            setShowNewFolder(false);
                          }
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="rounded-lg bg-[var(--accent)] px-2 py-1 text-xs text-white"
                      onClick={() => {
                        if (newFolderName.trim()) {
                          const id = onCreateFolder(newFolderName.trim());
                          setFolderId(id);
                          setNewFolderName('');
                          setShowNewFolder(false);
                        }
                      }}
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  className="rounded border-[var(--border-subtle)]"
                />
                Favorite
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded border-[var(--border-subtle)]"
                />
                Public
              </label>
            </div>
          </div>
          <div className="shrink-0 border-t border-[var(--border-subtle)] px-4 py-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white hover:bg-[var(--accent-hover)]"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
