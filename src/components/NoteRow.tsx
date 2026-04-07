import { useDraggable } from '@dnd-kit/core';
import type { Note } from '../store/types';

export interface NoteRowProps {
  note: Note;
  isActive: boolean;
  onSelect: () => void;
  compact?: boolean;
}

export default function NoteRow({ note, isActive, onSelect, compact = false }: NoteRowProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `note-${note.id}`,
    data: { noteId: note.id },
  });

  const py = compact ? 'py-1.5' : 'py-2.5';
  const iconSize = compact ? 'h-3 w-3' : 'h-4 w-4';

  return (
    <li ref={setNodeRef}>
      <div
        className={`flex items-center gap-2 rounded-lg px-2 ${py} text-left transition-colors ${isDragging ? 'opacity-50' : ''} ${isActive ? 'bg-white/[0.1]' : 'hover:bg-white/[0.06]'}`}
      >
        <button
          type="button"
          className="cursor-grab touch-none shrink-0 rounded p-0.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)] active:cursor-grabbing"
          aria-label="Drag to move"
          {...listeners}
          {...attributes}
          onClick={(e) => e.stopPropagation()}
        >
          <svg className={iconSize} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          aria-label={note.title || 'Untitled'}
          aria-current={isActive ? 'true' : undefined}
        >
          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
            {note.title || 'Untitled'}
          </span>
          {!compact && (
            <span className="ml-auto shrink-0 text-xs text-[var(--text-secondary)]">
              {new Date(note.updatedAt).toLocaleDateString()}
            </span>
          )}
        </button>
      </div>
    </li>
  );
}
