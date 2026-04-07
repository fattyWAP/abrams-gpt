import { useMemo, useState } from 'react';
import { getFolderTree } from '../lib/folderTree';
import { useStore } from '../store/state';
import ChatRow, { DRAG_CHAT_TYPE, getDraggedChatId } from './ChatRow';
import FolderSection from './FolderSection';

export default function Sidebar() {
  const {
    chats,
    folders,
    activeChatId,
    sidebarOpen,
    toggleSidebar,
    createChat,
    createFolder,
    setActiveChat,
    setSidebarOpen,
    moveChatToFolder,
  } = useStore();
  const [chatsDropOver, setChatsDropOver] = useState(false);

  const handleSelectChat = (id: string) => {
    setActiveChat(id);
    if (typeof window !== 'undefined' && window.innerWidth < 768) setSidebarOpen(false);
  };
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const folderTree = useMemo(() => getFolderTree(folders), [folders]);

  const uncategorizedChats = [...chats.filter((c) => !c.folderId)].sort(
    (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
  );

  const handleNewFolder = () => {
    if (newFolderName.trim()) {
      createFolder(newFolderName.trim());
      setNewFolderName('');
      setShowNewFolder(false);
    }
  };

  return (
    <>
      <div className="flex h-14 items-center justify-end gap-2 border-b border-[var(--border-subtle)] px-3">
        <button
          type="button"
          onClick={toggleSidebar}
          className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          <svg
            className={`h-4 w-4 transition-transform ${sidebarOpen ? '' : 'rotate-180'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto py-3">
        {/* Folders section: label + plus + folder list + inline new-folder form */}
        <div className="mb-3 px-2">
          <div className="mb-1.5 flex items-center gap-1 px-2">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
              Folders
            </span>
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="New folder"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
          {showNewFolder && (
            <div className="mb-2 flex items-center gap-1.5 py-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleNewFolder();
                  if (e.key === 'Escape') setShowNewFolder(false);
                }}
                placeholder="Folder name"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
                autoFocus
              />
              <button type="button" onClick={handleNewFolder} className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]" aria-label="Create folder">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </button>
              <button type="button" onClick={() => setShowNewFolder(false)} className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]" aria-label="Cancel">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}
          {folderTree.length > 0 && (
            <div>
              {folderTree.map((node) => (
                <FolderSection
                  key={node.folder.id}
                  folder={node.folder}
                  childNodes={node.children}
                  chats={chats}
                  activeChatId={activeChatId}
                />
              ))}
            </div>
          )}
        </div>

        {/* Chats section: label + plus (drop zone for uncategorized) + chat list */}
        <div className="mb-3 px-2">
          <div
            className={`mb-1.5 flex items-center gap-1 rounded-lg px-2 py-1 transition-colors ${chatsDropOver ? 'bg-white/[0.08] ring-1 ring-[var(--accent)]' : ''}`}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_CHAT_TYPE)) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setChatsDropOver(true);
              }
            }}
            onDragLeave={() => setChatsDropOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setChatsDropOver(false);
              const chatId = getDraggedChatId(e.dataTransfer);
              if (chatId) moveChatToFolder(chatId, null);
            }}
          >
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
              Chats
            </span>
            <button
              type="button"
              onClick={createChat}
              className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              aria-label="New chat"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
          {uncategorizedChats.length > 0 && (
            <ul className="space-y-0.5">
              {uncategorizedChats.map((chat) => (
                <ChatRow
                  key={chat.id}
                  chat={chat}
                  isActive={activeChatId === chat.id}
                  onSelect={() => handleSelectChat(chat.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </nav>
    </>
  );
}
