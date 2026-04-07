import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/state';

export default function StickyNotesDashboard() {
  const navigate = useNavigate();
  const { chats, stickyNotesInMessages, setActiveChat, removeMessageStickyNote } = useStore();

  const rows = useMemo(() => {
    const messageByKey = new Map<string, { content: string }>();
    for (const c of chats) {
      for (const m of c.messages) {
        messageByKey.set(`${c.id}:${m.id}`, { content: m.content });
      }
    }
    const chatTitle = new Map(chats.map((c) => [c.id, c.title]));
    return [...stickyNotesInMessages]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((note) => {
        const msg = messageByKey.get(`${note.chatId}:${note.messageId}`);
        const raw = msg ? msg.content.slice(note.startOffset, note.endOffset) : '';
        const snippet =
          raw.length > 200 ? `${raw.slice(0, 200)}…` : raw || '(message missing)';
        return { note, snippet, title: chatTitle.get(note.chatId) ?? 'Unknown chat' };
      });
  }, [chats, stickyNotesInMessages]);

  return (
    <div className="h-full overflow-auto p-6">
      <h1 className="mb-1 text-xl font-semibold text-[var(--text-primary)]">Sticky notes</h1>
      <p className="mb-6 text-sm text-[var(--text-secondary)]">
        Notes attached to text in a single chat. Right-click a selection in chat to add one.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">No sticky notes yet.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ note, snippet, title }) => (
            <li
              key={note.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
            >
              <div className="mb-2 text-xs font-medium text-[var(--text-secondary)]">{title}</div>
              <blockquote className="mb-2 border-l-2 border-[#3b82f6] pl-3 text-sm text-[var(--text-primary)]">
                {snippet}
              </blockquote>
              <p className="mb-3 text-sm text-[var(--text-secondary)]">{note.body}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveChat(note.chatId);
                    navigate('/');
                  }}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  Open chat
                </button>
                <button
                  type="button"
                  onClick={() => removeMessageStickyNote(note.id)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
