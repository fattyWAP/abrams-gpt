import { useEffect, useMemo, useState } from 'react';
import { flattenFolderTree, getFolderTree } from '../lib/folderTree';
import { useStore } from '../store/state';
import ColorPicker from './ColorPicker';

export const DRAG_CHAT_TYPE = 'application/json';

export interface ChatRowProps {
  chat: { id: string; title: string; pinned?: boolean; color?: string };
  isActive: boolean;
  onSelect: () => void;
  /** When true, uses slightly smaller padding and icons (e.g. inside a folder). */
  compact?: boolean;
}

export function getDraggedChatId(dataTransfer: DataTransfer): string | null {
  try {
    const raw = dataTransfer.getData(DRAG_CHAT_TYPE);
    if (!raw) return null;
    const { chatId } = JSON.parse(raw) as { chatId?: string };
    return typeof chatId === 'string' ? chatId : null;
  } catch {
    return null;
  }
}

export function setDraggedChatId(dataTransfer: DataTransfer, chatId: string): void {
  dataTransfer.setData(DRAG_CHAT_TYPE, JSON.stringify({ chatId }));
  dataTransfer.effectAllowed = 'move';
}

type OverflowSubPanel = null | 'folder' | 'color';

function menuItemCls() {
  return 'flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-white/[0.06] disabled:pointer-events-none disabled:opacity-30';
}

export default function ChatRow({ chat, isActive, onSelect, compact = false }: ChatRowProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(chat.title);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [subPanel, setSubPanel] = useState<OverflowSubPanel>(null);
  const {
    renameChat,
    togglePinChat,
    moveChatToFolder,
    deleteChat,
    branchChat,
    setChatColor,
    folders,
    activeChatId,
    pendingReferenceChatId,
    setPendingReferenceChat,
  } = useStore();
  const pinned = !!(chat.pinned);

  const folderListWithDepth = useMemo(
    () => flattenFolderTree(getFolderTree(folders)),
    [folders]
  );

  const closeOverflow = () => {
    setOverflowOpen(false);
    setSubPanel(null);
  };

  useEffect(() => {
    if (!overflowOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subPanel) setSubPanel(null);
        else closeOverflow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overflowOpen, subPanel]);

  const handleSaveRename = () => {
    if (title.trim()) renameChat(chat.id, title.trim());
    setEditing(false);
  };

  const handleDragStart = (e: React.DragEvent) => {
    setDraggedChatId(e.dataTransfer, chat.id);
  };

  const iconCls = compact ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const btnCls = compact ? 'rounded p-1' : 'rounded p-1.5';
  const mainPy = compact ? 'py-1.5' : 'py-2';
  const inputPy = compact ? 'py-1' : 'py-1.5';
  const menuWidth = compact ? 'min-w-[200px]' : 'min-w-[220px]';

  return (
    <li className="group relative flex min-w-0 items-center rounded-lg">
      {/* Drag handle - only this element starts a drag */}
      <div
        draggable
        onDragStart={handleDragStart}
        className={`shrink-0 cursor-grab active:cursor-grabbing touch-none rounded p-1 text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 hover:bg-white/[0.06] hover:text-[var(--text-primary)] ${compact ? 'p-0.5' : ''}`}
        aria-label="Drag to move chat"
      >
        <svg className={iconCls} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path d="M8 6h2v2H8V6zm0 5h2v2H8v-2zm0 5h2v2H8v-2zm5-10h2v2h-2V6zm0 5h2v2h-2v-2zm0 5h2v2h-2v-2z" />
        </svg>
      </div>
      {editing ? (
        <div className={`flex min-w-0 flex-1 items-center gap-1 px-2 ${inputPy}`}>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveRename();
              if (e.key === 'Escape') setEditing(false);
            }}
            onBlur={handleSaveRename}
            className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-sm focus:border-[var(--accent)] focus:outline-none"
            autoFocus
          />
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={onSelect}
            className={`flex min-w-0 flex-1 items-center gap-2 truncate rounded-lg px-2.5 ${mainPy} text-left text-sm transition-colors ${
              isActive
                ? 'border-l-2 border-[var(--accent)] bg-white/[0.06] pl-2 text-[var(--text-primary)]'
                : 'border-l-2 border-transparent text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-primary)]'
            }`}
            style={
              chat.color && !isActive
                ? { borderLeftColor: chat.color }
                : undefined
            }
          >
            {chat.color && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: chat.color }}
                aria-hidden
              />
            )}
            {pinned && (
              <span className="shrink-0 text-[var(--accent)]" aria-hidden>
                <svg className={iconCls} fill="currentColor" viewBox="0 0 24 24">
                  <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                </svg>
              </span>
            )}
            <span className="min-w-0 truncate">{chat.title}</span>
          </button>
          <div
            className={`relative shrink-0 ${overflowOpen ? 'opacity-100' : 'opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100'}`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (overflowOpen) closeOverflow();
                else {
                  setSubPanel(null);
                  setOverflowOpen(true);
                }
              }}
              className={`${btnCls} text-[var(--text-secondary)] hover:bg-white/[0.08] hover:text-[var(--text-primary)]`}
              aria-label="Chat actions"
              aria-expanded={overflowOpen}
              aria-haspopup="menu"
            >
              <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01" />
              </svg>
            </button>
            {overflowOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  aria-hidden
                  onClick={closeOverflow}
                />
                <div
                  role="menu"
                  aria-label={subPanel === 'folder' ? 'Move to folder' : subPanel === 'color' ? 'Chat color' : 'Chat actions'}
                  className={`absolute right-0 top-full z-20 mt-1 max-h-[min(24rem,calc(100vh-6rem))] overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1 shadow-xl ${menuWidth}`}
                >
                  {subPanel === null && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          togglePinChat(chat.id);
                          closeOverflow();
                        }}
                        className={menuItemCls()}
                      >
                        <svg className={iconCls} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                        </svg>
                        {pinned ? 'Unpin chat' : 'Pin chat'}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setEditing(true);
                          closeOverflow();
                        }}
                        className={menuItemCls()}
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                        Rename
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          branchChat(chat.id);
                          closeOverflow();
                        }}
                        className={menuItemCls()}
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                        </svg>
                        Branch chat
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={chat.id === activeChatId}
                        onClick={() => {
                          setPendingReferenceChat(
                            pendingReferenceChatId === chat.id ? null : chat.id
                          );
                          closeOverflow();
                        }}
                        className={menuItemCls()}
                        title={
                          chat.id === activeChatId
                            ? 'Cannot reference the open chat'
                            : undefined
                        }
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                        {pendingReferenceChatId === chat.id ? 'Clear reference' : 'Reference this chat'}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setSubPanel('color')}
                        className={menuItemCls()}
                      >
                        <span
                          className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--border-subtle)]"
                          style={{ backgroundColor: chat.color || 'transparent' }}
                          aria-hidden
                        />
                        Set color
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setSubPanel('folder')}
                        className={menuItemCls()}
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                        </svg>
                        Move to folder
                      </button>
                      <div className="my-1 border-t border-[var(--border-subtle)]" role="separator" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          if (confirm('Delete this chat?')) {
                            deleteChat(chat.id);
                            closeOverflow();
                          }
                        }}
                        className={`${menuItemCls()} text-red-400 hover:bg-red-500/10 hover:text-red-300`}
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Delete chat
                      </button>
                    </>
                  )}
                  {subPanel === 'color' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSubPanel(null)}
                        className={`${menuItemCls()} text-[var(--text-secondary)]`}
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back
                      </button>
                      <div className="border-t border-[var(--border-subtle)] px-1 py-1">
                        <ColorPicker
                          value={chat.color}
                          onSelect={(color) => {
                            setChatColor(chat.id, color);
                            closeOverflow();
                          }}
                        />
                      </div>
                    </>
                  )}
                  {subPanel === 'folder' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSubPanel(null)}
                        className={`${menuItemCls()} text-[var(--text-secondary)]`}
                      >
                        <svg className={iconCls} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          moveChatToFolder(chat.id, null);
                          closeOverflow();
                        }}
                        className={menuItemCls()}
                      >
                        No folder
                      </button>
                      {folderListWithDepth.map(({ folder: f, depth }) => (
                        <button
                          key={f.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            moveChatToFolder(chat.id, f.id);
                            closeOverflow();
                          }}
                          className={menuItemCls()}
                          style={{ paddingLeft: 12 + depth * 12 }}
                        >
                          {f.name}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </li>
  );
}
