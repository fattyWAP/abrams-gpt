import { useState } from 'react';
import { useStore } from '../store/state';
import type { Chat, Folder } from '../store/types';
import type { FolderTreeItem } from '../lib/folderTree';
import ChatRow, { DRAG_CHAT_TYPE, getDraggedChatId } from './ChatRow';
import ColorPicker from './ColorPicker';

interface FolderSectionProps {
  folder: Folder;
  childNodes: FolderTreeItem[];
  chats: Chat[];
  activeChatId: string | null;
}

export default function FolderSection({
  folder,
  childNodes,
  chats,
  activeChatId,
}: FolderSectionProps) {
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(folder.name);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(folder.name);
  const [editDescription, setEditDescription] = useState(folder.description ?? '');
  const [editColor, setEditColor] = useState<string | undefined>(folder.color);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showNewSubfolder, setShowNewSubfolder] = useState(false);
  const [newSubfolderName, setNewSubfolderName] = useState('');

  const {
    renameFolder,
    updateFolder,
    deleteFolder,
    createFolder,
    setActiveChat,
    setSidebarOpen,
    moveChatToFolder,
  } = useStore();

  const handleSelectChat = (id: string) => {
    setActiveChat(id);
    if (typeof window !== 'undefined' && window.innerWidth < 768) setSidebarOpen(false);
  };

  const folderChats = [...chats.filter((c) => c.folderId === folder.id)].sort(
    (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
  );

  const handleSaveRename = () => {
    if (name.trim()) renameFolder(folder.id, name.trim());
    setEditing(false);
  };

  const openEditModal = () => {
    setEditName(folder.name);
    setEditDescription(folder.description ?? '');
    setEditColor(folder.color);
    setShowEditModal(true);
  };

  const saveEditModal = () => {
    const newName = editName.trim() || folder.name;
    updateFolder(folder.id, {
      name: newName,
      description: editDescription.trim() || undefined,
      color: editColor,
    });
    setName(newName);
    setShowEditModal(false);
  };

  const handleNewSubfolder = () => {
    if (newSubfolderName.trim()) {
      createFolder(newSubfolderName.trim(), folder.id);
      setNewSubfolderName('');
      setShowNewSubfolder(false);
    }
  };

  const hasDescendants = childNodes.length > 0;
  const deleteConfirmMessage = hasDescendants
    ? `Delete folder "${folder.name}"? Sub-folders will be deleted and chats moved to uncategorized.`
    : `Delete folder "${folder.name}"? Chats will be moved to uncategorized.`;

  return (
    <div className="group mb-3">
      <div
        className={`flex items-center gap-1 rounded-lg py-0.5 transition-colors ${isDragOver ? 'bg-white/[0.08] ring-1 ring-[var(--accent)]' : ''}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(DRAG_CHAT_TYPE)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            setIsDragOver(true);
          }
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const chatId = getDraggedChatId(e.dataTransfer);
          if (chatId) moveChatToFolder(chatId, folder.id);
        }}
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
        {/* Color dot */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowColorPicker((v) => !v);
            }}
            className="h-3.5 w-3.5 rounded-full border border-[var(--border-subtle)] flex-shrink-0"
            style={{ backgroundColor: folder.color || 'transparent' }}
            title="Folder color"
            aria-label="Set folder color"
          />
          {showColorPicker && (
            <>
              <div
                className="fixed inset-0 z-10"
                aria-hidden
                onClick={() => setShowColorPicker(false)}
              />
              <div className="absolute left-0 top-full z-20 mt-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-xl">
                <ColorPicker
                  value={folder.color}
                  onSelect={(color) => {
                    updateFolder(folder.id, { color });
                    setShowColorPicker(false);
                  }}
                />
              </div>
            </>
          )}
        </div>
        {editing ? (
          <div className="flex flex-1 items-center gap-1">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename();
                if (e.key === 'Escape') setEditing(false);
              }}
              onBlur={handleSaveRename}
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-sm focus:border-[var(--accent)] focus:outline-none"
              autoFocus
            />
          </div>
        ) : (
          <>
            <div
              className="flex flex-1 min-w-0 flex-col truncate px-1"
              title={folder.description ?? undefined}
            >
              <span className="truncate text-xs font-medium text-[var(--text-secondary)]">
                {folder.name}
              </span>
              {expanded && folder.description && (
                <span className="truncate text-[10px] text-[var(--text-secondary)] opacity-80">
                  {folder.description}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded p-1 text-[var(--text-secondary)] opacity-0 hover:bg-white/[0.06] hover:text-[var(--text-primary)] group-hover:opacity-100"
              aria-label="Rename folder"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={openEditModal}
              className="rounded p-1 text-[var(--text-secondary)] opacity-0 hover:bg-white/[0.06] hover:text-[var(--text-primary)] group-hover:opacity-100"
              aria-label="Edit folder"
              title="Edit folder (name, description, color)"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                if (folderChats.length > 0 || hasDescendants) {
                  if (!confirm(deleteConfirmMessage)) return;
                }
                deleteFolder(folder.id);
              }}
              className="rounded p-1 text-[var(--text-secondary)] opacity-0 hover:bg-white/[0.06] hover:text-red-400 group-hover:opacity-100"
              aria-label="Delete folder"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </>
        )}
      </div>
      {expanded && (
        <div className="ml-4 mt-0.5 border-l border-[var(--border-subtle)] pl-2">
          {/* Child folders (recursive) */}
          {childNodes.length > 0 && (
            <div className="mb-1 space-y-0.5">
              {childNodes.map((node) => (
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
          {/* New subfolder */}
          {showNewSubfolder ? (
            <div className="mb-2 flex items-center gap-1.5 py-1">
              <input
                type="text"
                value={newSubfolderName}
                onChange={(e) => setNewSubfolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleNewSubfolder();
                  if (e.key === 'Escape') setShowNewSubfolder(false);
                }}
                placeholder="Subfolder name"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={handleNewSubfolder}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
                aria-label="Create subfolder"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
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
              className="mb-1 text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              + Subfolder
            </button>
          )}
          {/* Chats in this folder */}
          <ul className="space-y-0.5">
            {folderChats.map((chat) => (
              <ChatRow
                key={chat.id}
                chat={chat}
                isActive={activeChatId === chat.id}
                onSelect={() => handleSelectChat(chat.id)}
                compact
              />
            ))}
          </ul>
        </div>
      )}

      {/* Edit folder modal */}
      {showEditModal && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/50"
            aria-hidden
            onClick={() => setShowEditModal(false)}
          />
          <div className="fixed left-1/2 top-1/2 z-40 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 shadow-xl">
            <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">Edit folder</h3>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-secondary)]">Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  placeholder="Folder name"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-secondary)]">Description</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
                  placeholder="Project or folder description"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--text-secondary)]">Color</label>
                <ColorPicker
                  value={editColor}
                  onSelect={setEditColor}
                  allowClear
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="rounded-lg px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditModal}
                className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm text-white hover:bg-[var(--accent-hover)]"
              >
                Save
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
