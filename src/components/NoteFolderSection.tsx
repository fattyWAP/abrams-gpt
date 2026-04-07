import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDroppable } from '@dnd-kit/core';
import { useStore } from '../store/state';
import type { Folder } from '../store/types';
import type { Note } from '../store/types';
import type { FolderTreeItem } from '../lib/folderTree';
import NoteRow from './NoteRow';

export const NOTE_DROP_PREFIX = 'note-folder-';
export function getNoteFolderDropId(folderId: string | null): string {
  return folderId === null ? 'note-uncategorized' : `${NOTE_DROP_PREFIX}${folderId}`;
}

interface NoteFolderSectionProps {
  folder: Folder;
  childNodes: FolderTreeItem[];
  notesByFolder: Map<string, Note[]>;
  activeNoteId: string | null;
  depth?: number;
}

export default function NoteFolderSection({
  folder,
  childNodes,
  notesByFolder,
  activeNoteId,
  depth = 0,
}: NoteFolderSectionProps) {
  const folderNotes = notesByFolder.get(folder.id) ?? [];
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(folder.name);
  const [showNewSubfolder, setShowNewSubfolder] = useState(false);
  const [newSubfolderName, setNewSubfolderName] = useState('');

  const navigate = useNavigate();
  const {
    renameNoteFolder,
    deleteNoteFolder,
    createNoteFolder,
    createNote,
  } = useStore();

  const dropId = getNoteFolderDropId(folder.id);
  const { isOver, setNodeRef } = useDroppable({
    id: dropId,
    data: { folderId: folder.id },
  });

  const handleSaveRename = () => {
    if (name.trim()) renameNoteFolder(folder.id, name.trim());
    setEditing(false);
  };

  const handleNewSubfolder = () => {
    if (newSubfolderName.trim()) {
      createNoteFolder(newSubfolderName.trim(), folder.id);
      setNewSubfolderName('');
      setShowNewSubfolder(false);
    }
  };

  const hasDescendants = childNodes.length > 0;
  const deleteConfirmMessage = hasDescendants
    ? `Delete folder "${folder.name}"? Sub-folders will be deleted and notes moved to uncategorized.`
    : `Delete folder "${folder.name}"? Notes will be moved to uncategorized.`;

  return (
    <div className="group mb-1" style={{ paddingLeft: depth * 12 }}>
      <div
        ref={setNodeRef}
        className={`flex items-center gap-1 rounded-lg py-0.5 transition-colors ${isOver ? 'bg-white/[0.08] ring-1 ring-[var(--accent)]' : ''}`}
      >
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label={expanded ? 'Collapse folder' : 'Expand folder'}
        >
          <svg
            className={`h-4 w-4 transition-transform ${expanded ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        {editing ? (
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleSaveRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveRename();
              if (e.key === 'Escape') {
                setName(folder.name);
                setEditing(false);
              }
            }}
            className="min-w-0 flex-1 rounded bg-white/[0.06] px-2 py-0.5 text-sm text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
            autoFocus
          />
        ) : (
          <span
            className="min-w-0 flex-1 truncate text-sm text-[var(--text-primary)]"
            title={folder.name}
          >
            {folder.name}
          </span>
        )}
        {!editing && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 [.group:hover_&]:opacity-100">
            <button
              type="button"
              onClick={() => {
                const id = createNote({ folderId: folder.id });
                navigate(`/dashboard/notes/${id}`);
              }}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="Add note in this folder"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="Rename folder"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm(deleteConfirmMessage)) deleteNoteFolder(folder.id);
              }}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-red-500/20 hover:text-red-400"
              aria-label="Delete folder"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <div className="group">
        {expanded && (
          <>
            {childNodes.map((node) => (
              <NoteFolderSection
                key={node.folder.id}
                folder={node.folder}
                childNodes={node.children}
                notesByFolder={notesByFolder}
                activeNoteId={activeNoteId}
                depth={depth + 1}
              />
            ))}
            {showNewSubfolder ? (
              <div className="ml-6 mt-1 flex items-center gap-1">
                <input
                  type="text"
                  value={newSubfolderName}
                  onChange={(e) => setNewSubfolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleNewSubfolder();
                    if (e.key === 'Escape') setShowNewSubfolder(false);
                  }}
                  placeholder="Subfolder name"
                  className="min-w-0 flex-1 rounded bg-white/[0.06] px-2 py-1 text-sm text-[var(--text-primary)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleNewSubfolder}
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label="Create subfolder"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewSubfolder(false)}
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                  aria-label="Cancel"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowNewSubfolder(true)}
                className="ml-6 mt-0.5 flex items-center gap-1 rounded py-0.5 text-xs text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              >
                + Subfolder
              </button>
            )}
            {/* Notes in this folder */}
            <ul className="ml-4 mt-0.5 space-y-0.5 border-l border-[var(--border-subtle)] pl-2">
              {folderNotes.map((note) => (
                <NoteRow
                  key={note.id}
                  note={note}
                  isActive={activeNoteId === note.id}
                  onSelect={() => navigate(`/dashboard/notes/${note.id}`)}
                  compact
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
