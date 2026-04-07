import { useMemo, useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useDroppable } from '@dnd-kit/core';
import { useStore } from '../store/state';
import { getFolderTree } from '../lib/folderTree';
import NoteFolderSection, { NOTE_DROP_PREFIX } from './NoteFolderSection';
import NoteRow from './NoteRow';
import type { Note } from '../store/types';

const UNCATEGORIZED_DROP_ID = 'note-uncategorized';

function UncategorizedDropZone() {
  const { isOver, setNodeRef } = useDroppable({
    id: UNCATEGORIZED_DROP_ID,
    data: { folderId: null },
  });

  return (
    <div
      ref={setNodeRef}
      className={`mb-2 rounded-lg border border-dashed py-2 px-3 text-sm transition-colors ${isOver ? 'border-[var(--accent)] bg-white/[0.06]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'}`}
    >
      Uncategorized
    </div>
  );
}

export default function NotesSidebar() {
  const navigate = useNavigate();
  const match = useMatch('/dashboard/notes/:noteId');
  const activeNoteId = match?.params?.noteId ?? null;

  const {
    notes,
    noteFolders,
    createNote,
    createNoteFolder,
    moveNoteToFolder,
  } = useStore();

  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const folderTree = useMemo(() => getFolderTree(noteFolders), [noteFolders]);

  const { uncategorized, notesByFolder } = useMemo(() => {
    const uncat: Note[] = [];
    const byFolder = new Map<string, Note[]>();
    for (const note of notes) {
      if (!note.folderId) uncat.push(note);
      else {
        const list = byFolder.get(note.folderId) ?? [];
        list.push(note);
        byFolder.set(note.folderId, list);
      }
    }
    for (const list of byFolder.values()) {
      list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }
    uncat.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return { uncategorized: uncat, notesByFolder: byFolder };
  }, [notes]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const noteId = active.data.current?.noteId as string | undefined;
    if (!noteId) return;
    const overId = over.id as string;
    if (overId === UNCATEGORIZED_DROP_ID) {
      moveNoteToFolder(noteId, null);
      return;
    }
    if (typeof overId === 'string' && overId.startsWith(NOTE_DROP_PREFIX)) {
      const folderId = overId.slice(NOTE_DROP_PREFIX.length);
      moveNoteToFolder(noteId, folderId);
    }
  };

  const handleNewNote = () => {
    const id = createNote();
    navigate(`/dashboard/notes/${id}`);
  };

  const handleNewFolder = () => {
    if (newFolderName.trim()) {
      createNoteFolder(newFolderName.trim());
      setNewFolderName('');
      setShowNewFolder(false);
    }
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
            Folders
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="New folder"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={handleNewNote}
              className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="New note"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </button>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-2">
          <UncategorizedDropZone />
          {uncategorized.length > 0 && (
            <ul className="mb-2 space-y-0.5">
              {uncategorized.map((note) => (
                <NoteRow
                  key={note.id}
                  note={note}
                  isActive={activeNoteId === note.id}
                  onSelect={() => navigate(`/dashboard/notes/${note.id}`)}
                  compact
                />
              ))}
            </ul>
          )}
          {showNewFolder && (
            <div className="mb-2 flex items-center gap-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleNewFolder();
                  if (e.key === 'Escape') setShowNewFolder(false);
                }}
                placeholder="Folder name"
                className="min-w-0 flex-1 rounded bg-white/[0.06] px-2 py-1 text-sm text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
                autoFocus
              />
              <button
                type="button"
                onClick={handleNewFolder}
                className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                aria-label="Create folder"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setShowNewFolder(false)}
                className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06]"
                aria-label="Cancel"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}
          {folderTree.map((node) => (
            <NoteFolderSection
              key={node.folder.id}
              folder={node.folder}
              childNodes={node.children}
              notesByFolder={notesByFolder}
              activeNoteId={activeNoteId}
            />
          ))}
        </nav>
      </div>
    </DndContext>
  );
}
