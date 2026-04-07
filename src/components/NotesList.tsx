import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/state';
import type { Note } from '../store/types';
import { noteBlocksFromMarkdown } from '../lib/noteBlocksFromMarkdown';
import { plainTextFromNoteDocument } from '../lib/noteDocumentSnippet';

type SortMode = 'updated-desc' | 'updated-asc' | 'title-asc';

const TEMPLATES: {
  id: string;
  label: string;
  markdown: string | null;
  title?: string;
}[] = [
  { id: 'blank', label: 'Blank', markdown: null },
  {
    id: 'meeting',
    label: 'Meeting notes',
    markdown:
      '# Meeting notes\n\n**Date:** \n**Attendees:** \n\n## Agenda\n\n\n## Notes\n\n',
    title: 'Meeting notes',
  },
  {
    id: 'todo',
    label: 'To-do list',
    markdown: '# To-do\n\n- [ ] First item\n- [ ] \n- [ ] \n\n',
    title: 'To-do',
  },
  {
    id: 'doc',
    label: 'Simple doc',
    markdown: '# Title\n\nStart writing here.\n\n',
    title: 'Untitled',
  },
];

function folderLabel(noteFolders: { id: string; name: string }[], folderId: string | null): string | null {
  if (!folderId) return null;
  return noteFolders.find((f) => f.id === folderId)?.name ?? null;
}

function formatUpdated(iso: string): string {
  const d = new Date(iso);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfThatDay = new Date(d);
  startOfThatDay.setHours(0, 0, 0, 0);
  if (startOfThatDay.getTime() === startOfToday.getTime()) {
    return `Updated ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  }
  return `Updated ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function sortNotes(notes: Note[], mode: SortMode): Note[] {
  const copy = [...notes];
  copy.sort((a, b) => {
    if (mode === 'title-asc') {
      return (a.title || 'Untitled').localeCompare(b.title || 'Untitled', undefined, { sensitivity: 'base' });
    }
    const ta = new Date(a.updatedAt).getTime();
    const tb = new Date(b.updatedAt).getTime();
    return mode === 'updated-desc' ? tb - ta : ta - tb;
  });
  return copy;
}

function NoteCardMenu({ onOpen, onDelete }: { onOpen: () => void; onDelete: () => void }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e.target instanceof Node && !el.contains(e.target)) el.open = false;
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  return (
    <details ref={ref} className="relative shrink-0">
      <summary
        className="list-none cursor-pointer rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-[var(--text-primary)] [&::-webkit-details-marker]:hidden"
        aria-label="More options"
        onClick={(e) => e.stopPropagation()}
      >
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
        </svg>
      </summary>
      <div
        className="absolute right-0 top-full z-20 mt-1 min-w-[9rem] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="block w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06]"
          onClick={() => {
            if (ref.current) ref.current.open = false;
            onOpen();
          }}
        >
          Open
        </button>
        <button
          type="button"
          className="block w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-white/[0.06]"
          onClick={() => {
            if (ref.current) ref.current.open = false;
            onDelete();
          }}
        >
          Delete
        </button>
      </div>
    </details>
  );
}

export default function NotesList() {
  const navigate = useNavigate();
  const {
    notes,
    noteDocuments,
    noteFolders,
    createNote,
    setNoteDocument,
    updateNote,
    deleteNote,
  } = useStore();

  const [sortMode, setSortMode] = useState<SortMode>('updated-desc');
  const [view, setView] = useState<'grid' | 'list'>('grid');

  const sortedNotes = useMemo(() => sortNotes(notes, sortMode), [notes, sortMode]);

  const createFromTemplate = useCallback(
    (markdown: string | null, title?: string) => {
      const id = createNote();
      if (markdown) {
        const doc = noteBlocksFromMarkdown(markdown);
        if (doc) setNoteDocument(id, doc);
      }
      if (title) updateNote(id, { title });
      navigate(`/dashboard/notes/${id}`);
    },
    [createNote, setNoteDocument, updateNote, navigate]
  );

  const handleDelete = useCallback(
    (noteId: string, noteTitle: string) => {
      if (!window.confirm(`Delete "${noteTitle || 'Untitled'}"? This cannot be undone.`)) return;
      deleteNote(noteId);
    },
    [deleteNote]
  );

  return (
    <div className="h-full overflow-y-auto p-6">
      <section className="mb-10">
        <h2 className="mb-4 text-sm font-medium text-[var(--text-secondary)]">Start a new note</h2>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => createFromTemplate(t.markdown, t.title)}
              className="flex w-[140px] shrink-0 flex-col gap-2 text-left transition-opacity hover:opacity-90"
            >
              <div className="flex aspect-[4/5] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-sm">
                {t.id === 'blank' ? (
                  <div className="h-[85%] w-[72%] rounded border border-[var(--border-subtle)] bg-white/[0.92]" />
                ) : (
                  <div className="flex h-[85%] w-[72%] flex-col gap-1 rounded border border-[var(--border-subtle)] bg-white/[0.92] p-2">
                    <div className="h-2 w-3/4 rounded bg-neutral-300/80" />
                    <div className="h-1.5 w-full rounded bg-neutral-200/90" />
                    <div className="h-1.5 w-5/6 rounded bg-neutral-200/90" />
                    <div className="mt-auto h-1.5 w-2/3 rounded bg-neutral-200/80" />
                  </div>
                )}
              </div>
              <span className="text-sm font-medium text-[var(--text-primary)]">{t.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Recent notes</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="notes-sort">
              Sort notes
            </label>
            <select
              id="notes-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white/[0.06] px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
            >
              <option value="updated-desc">Last modified (newest)</option>
              <option value="updated-asc">Last modified (oldest)</option>
              <option value="title-asc">Title (A–Z)</option>
            </select>
            <div
              className="flex rounded-lg border border-[var(--border-subtle)] p-0.5"
              role="group"
              aria-label="View layout"
            >
              <button
                type="button"
                onClick={() => setView('grid')}
                aria-pressed={view === 'grid'}
                className={`rounded-md p-1.5 ${view === 'grid' ? 'bg-white/[0.1] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                title="Grid view"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                aria-pressed={view === 'list'}
                className={`rounded-md p-1.5 ${view === 'list' ? 'bg-white/[0.1] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                title="List view"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {notes.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">No notes yet. Pick a template above or use the sidebar.</p>
        ) : view === 'grid' ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
            {sortedNotes.map((note) => {
              const snippet =
                plainTextFromNoteDocument(noteDocuments[note.id]) || 'Empty note';
              const folder = folderLabel(noteFolders, note.folderId);
              return (
                <li key={note.id}>
                  <div className="relative flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] transition-colors hover:border-white/[0.12]">
                    <button
                      type="button"
                      onClick={() => navigate(`/dashboard/notes/${note.id}`)}
                      className="flex min-h-0 flex-1 flex-col text-left"
                    >
                      <div className="relative min-h-[120px] bg-neutral-200/15 p-3">
                        <div className="mx-auto h-full min-h-[100px] max-h-[140px] overflow-hidden rounded border border-neutral-400/30 bg-white p-2 shadow-sm">
                          <p className="line-clamp-6 text-[10px] leading-snug text-neutral-800">{snippet}</p>
                        </div>
                      </div>
                      <div className="border-t border-[var(--border-subtle)] p-3 pr-11">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--text-primary)]">
                            {note.title || 'Untitled'}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {formatUpdated(note.updatedAt)}
                            {folder ? ` · ${folder}` : ''}
                          </p>
                        </div>
                      </div>
                    </button>
                    <div className="absolute bottom-2 right-2">
                      <NoteCardMenu
                        onOpen={() => navigate(`/dashboard/notes/${note.id}`)}
                        onDelete={() => handleDelete(note.id, note.title)}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-2">
            {sortedNotes.map((note) => {
              const snippet =
                plainTextFromNoteDocument(noteDocuments[note.id]) || 'Empty note';
              const folder = folderLabel(noteFolders, note.folderId);
              return (
                <li key={note.id}>
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 transition-colors hover:border-white/[0.12]">
                    <button
                      type="button"
                      onClick={() => navigate(`/dashboard/notes/${note.id}`)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">{note.title || 'Untitled'}</p>
                      <p className="mt-0.5 line-clamp-1 text-sm text-[var(--text-secondary)]">{snippet}</p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {formatUpdated(note.updatedAt)}
                        {folder ? ` · ${folder}` : ''}
                      </p>
                    </button>
                    <NoteCardMenu
                      onOpen={() => navigate(`/dashboard/notes/${note.id}`)}
                      onDelete={() => handleDelete(note.id, note.title)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
