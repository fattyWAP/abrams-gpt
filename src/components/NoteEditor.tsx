import { useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BlockNoteEditor } from '@blocknote/core';
import { useStore } from '../store/state';
import type { Block } from '@blocknote/core';
import '@blocknote/core/fonts/inter.css';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/mantine/style.css';

export default function NoteEditor() {
  const { noteId } = useParams<{ noteId: string }>();
  const navigate = useNavigate();
  const { notes, noteDocuments, setNoteDocument, updateNote } = useStore();
  const note = noteId ? notes.find((n) => n.id === noteId) : null;
  const noteDocumentsRef = useRef(noteDocuments);
  noteDocumentsRef.current = noteDocuments;

  const editor = useMemo(() => {
    if (!noteId) return null;
    const saved = noteDocumentsRef.current[noteId];
    const initialContent = Array.isArray(saved) ? (saved as Block[]) : undefined;
    return BlockNoteEditor.create({ initialContent });
  }, [noteId]);

  const handleChange = useCallback(() => {
    if (!editor || !noteId) return;
    const doc = editor.document;
    setNoteDocument(noteId, doc);
    const firstBlock = doc[0];
    const content = firstBlock?.content;
    let title = 'Untitled';
    if (Array.isArray(content)) {
      const textPart = content.find((c: { type?: string; text?: string }) => c.type === 'text');
      title = (textPart && 'text' in textPart ? textPart.text : '')?.slice(0, 100) || 'Untitled';
    }
    updateNote(noteId, { title });
  }, [editor, noteId, setNoteDocument, updateNote]);

  if (!noteId || !note) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <p className="text-[var(--text-secondary)]">Note not found.</p>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="ml-2 text-[var(--accent)] hover:underline"
        >
          Back to notes
        </button>
      </div>
    );
  }

  if (!editor) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <p className="text-[var(--text-secondary)]">Loading...</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-base)]">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--border-subtle)] px-6 py-3">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label="Back to notes"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="truncate text-lg font-semibold text-[var(--text-primary)]">
          {note.title || 'Untitled'}
        </h1>
        {note.linkedMessageId && note.linkedChatId && (
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); navigate('/'); }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white/[0.04] px-3 py-1 text-xs text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-[var(--text-primary)]"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            Linked to chat
          </a>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-3xl">
          <BlockNoteView
            editor={editor}
            onChange={handleChange}
            theme="dark"
          />
        </div>
      </div>
    </div>
  );
}
