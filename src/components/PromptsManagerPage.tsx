import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store/state';
import type { Folder, Prompt } from '../store/types';
import { getDescendantFolderIds, getFolderTree, type FolderTreeItem } from '../lib/folderTree';
import { cardDescription, childFolderCount, countPromptsInSubtree, effectiveStepCount } from '../lib/promptUtils';
import PromptFormModal from './PromptFormModal';

type Category =
  | { kind: 'recent' }
  | { kind: 'favorites' }
  | { kind: 'public' }
  | { kind: 'folder'; folderId: string };

function matchesCategory(p: Prompt, cat: Category, promptFolders: Folder[]): boolean {
  if (cat.kind === 'recent') return true;
  if (cat.kind === 'favorites') return p.favorite;
  if (cat.kind === 'public') return p.isPublic;
  const ids = getDescendantFolderIds(promptFolders, cat.folderId);
  return p.folderId !== null && ids.has(p.folderId);
}

export default function PromptsManagerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    prompts,
    promptFolders,
    createPrompt,
    updatePrompt,
    deletePrompt,
    togglePromptFavorite,
    createPromptFolder,
  } = useStore();

  const [category, setCategory] = useState<Category>({ kind: 'recent' });
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'title'>('updated');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Prompt | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setFormOpen(true);
      setEditing(null);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const p of prompts) for (const t of p.tags) s.add(t);
    return Array.from(s).sort();
  }, [prompts]);

  const allLangs = useMemo(() => {
    const s = new Set<string>();
    for (const p of prompts) if (p.language) s.add(p.language);
    return Array.from(s).sort();
  }, [prompts]);

  const filtered = useMemo(() => {
    let list = prompts.filter((p) => matchesCategory(p, category, promptFolders));
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (tagFilter !== 'all') list = list.filter((p) => p.tags.includes(tagFilter));
    if (langFilter !== 'all') list = list.filter((p) => p.language === langFilter);
    if (sortBy === 'updated') {
      list = [...list].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    } else {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [prompts, category, search, tagFilter, langFilter, sortBy, promptFolders]);

  const breadcrumbLabel = useMemo(() => {
    if (category.kind === 'recent') return 'All prompts';
    if (category.kind === 'favorites') return 'Favorite prompts';
    if (category.kind === 'public') return 'Public prompts';
    const f = promptFolders.find((x) => x.id === category.folderId);
    return f?.name ?? 'Folder';
  }, [category, promptFolders]);

  const folderTree = useMemo(() => getFolderTree(promptFolders), [promptFolders]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (p: Prompt) => {
    setEditing(p);
    setFormOpen(true);
  };

  const handleSave = (data: Omit<Prompt, 'id' | 'updatedAt'>) => {
    if (editing) {
      updatePrompt(editing.id, data);
    } else {
      createPrompt(data);
    }
  };

  const handleNewFolder = () => {
    if (newFolderName.trim()) {
      createPromptFolder(newFolderName.trim());
      setNewFolderName('');
      setNewFolderOpen(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--bg-base)]">
      <aside className="flex w-[260px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
        <div className="flex-1 overflow-y-auto p-3">
          <h2 className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
            Categories
          </h2>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setCategory({ kind: 'recent' })}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                category.kind === 'recent'
                  ? 'bg-white/[0.08] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
              }`}
            >
              <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Recent
            </button>
            <button
              type="button"
              onClick={() => setCategory({ kind: 'favorites' })}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                category.kind === 'favorites'
                  ? 'bg-white/[0.08] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
              }`}
            >
              <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
              Favorites
            </button>
            <button
              type="button"
              onClick={() => setCategory({ kind: 'public' })}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                category.kind === 'public'
                  ? 'bg-white/[0.08] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]'
              }`}
            >
              <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Public
            </button>
          </div>
          <div className="mt-4 space-y-px">
            {folderTree.map((node) => (
              <FolderRow
                key={node.folder.id}
                node={node}
                depth={0}
                promptFolders={promptFolders}
                prompts={prompts}
                selectedId={category.kind === 'folder' ? category.folderId : null}
                onSelect={(id) => setCategory({ kind: 'folder', folderId: id })}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-2 py-2">
          <button
            type="button"
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-white/[0.06]"
            aria-label="Menu"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setNewFolderOpen((v) => !v)}
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
            aria-label="New category"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
        {newFolderOpen && (
          <div className="border-t border-[var(--border-subtle)] px-3 pb-3">
            <input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNewFolder();
                if (e.key === 'Escape') setNewFolderOpen(false);
              }}
              placeholder="Folder name"
              className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-sm"
              autoFocus
            />
            <button
              type="button"
              onClick={handleNewFolder}
              className="mt-2 w-full rounded-lg bg-[var(--accent)] py-1.5 text-sm text-white"
            >
              Create folder
            </button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0 border-b border-[var(--border-subtle)] px-6 py-5">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">Prompts manager</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Create and manage all your prompts in one place.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prompts"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 pl-8 pr-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updated' | 'title')}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="updated">Update date</option>
              <option value="title">Title</option>
            </select>
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="all">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="all">All languages</option>
              {allLangs.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white hover:bg-[var(--accent-hover)]"
            >
              New prompt
            </button>
          </div>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-sm text-[var(--text-primary)]">
            <svg className="h-4 w-4 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            {breadcrumbLabel}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((p) => (
              <article
                key={p.id}
                className="relative flex flex-col rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 transition-colors hover:border-white/10"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 flex-1 font-semibold text-[var(--text-primary)]">{p.title}</h3>
                  <button
                    type="button"
                    onClick={() => togglePromptFavorite(p.id)}
                    className="shrink-0 rounded p-0.5 text-[var(--text-secondary)] hover:text-amber-400"
                    aria-label={p.favorite ? 'Remove favorite' : 'Add favorite'}
                  >
                    <svg
                      className={`h-4 w-4 ${p.favorite ? 'fill-amber-400 text-amber-400' : ''}`}
                      fill={p.favorite ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                    </svg>
                  </button>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">{cardDescription(p)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {p.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                  <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" className="rounded border-[var(--border-subtle)]" disabled />
                  </label>
                  <span className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    {effectiveStepCount(p)} Steps
                  </span>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpenId((id) => (id === p.id ? null : p.id))}
                      className="rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                      aria-label="More"
                    >
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                      </svg>
                    </button>
                    {menuOpenId === p.id && (
                      <>
                        <div className="fixed inset-0 z-10" aria-hidden onClick={() => setMenuOpenId(null)} />
                        <div className="absolute right-0 top-full z-20 mt-1 min-w-[120px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1 shadow-lg">
                          <button
                            type="button"
                            className="block w-full px-3 py-1.5 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
                            onClick={() => {
                              openEdit(p);
                              setMenuOpenId(null);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="block w-full px-3 py-1.5 text-left text-sm text-red-400 hover:bg-white/[0.06]"
                            onClick={() => {
                              deletePrompt(p.id);
                              setMenuOpenId(null);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="py-12 text-center text-sm text-[var(--text-secondary)]">No prompts match your filters.</p>
          )}
        </div>
      </div>

      <PromptFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
        initial={editing}
        promptFolders={promptFolders}
        onCreateFolder={createPromptFolder}
      />
    </div>
  );
}

function FolderRow({
  node,
  depth,
  promptFolders,
  prompts,
  selectedId,
  onSelect,
}: {
  node: FolderTreeItem;
  depth: number;
  promptFolders: Folder[];
  prompts: Prompt[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { folder, children } = node;
  const subs = childFolderCount(promptFolders, folder.id);
  const promptCount = countPromptsInSubtree(prompts, promptFolders, folder.id);
  const borderColor = folder.color ?? '#3b82f6';

  return (
    <div style={{ paddingLeft: depth * 12 }}>
      <button
        type="button"
        onClick={() => onSelect(folder.id)}
        className={`mb-1 flex w-full items-start gap-2 rounded-lg border-l-4 p-2 text-left text-sm transition-colors ${
          selectedId === folder.id ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
        }`}
        style={{ borderLeftColor: borderColor }}
      >
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-[var(--text-primary)]">{folder.name}</span>
          <span className="text-[11px] text-[var(--text-secondary)]">
            {subs} folders · {promptCount} prompts
          </span>
        </span>
      </button>
      {children.map((ch) => (
        <FolderRow
          key={ch.folder.id}
          node={ch}
          depth={depth + 1}
          promptFolders={promptFolders}
          prompts={prompts}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
