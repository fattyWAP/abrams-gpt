import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  useRef,
} from 'react';
import type {
  Chat,
  Folder,
  HighlightTag,
  Message,
  MessageHighlight,
  MessageStickyNote,
  Note,
  NoteHighlight,
  NoteDocument,
  PinnedChatMessage,
  Prompt,
} from './types';
import { normalizeTagsArray } from '../lib/messageTags';
import { loadState, saveState } from '../lib/storage';
import { getAssistantResponse, type ContextMessage } from '../lib/mockApi';
import { buildPromptWithContext, formatReferencedChatForPrompt } from '../lib/referenceChat';

interface QueuedMessage {
  chatId: string;
  content: string;
  /** Selected text used as context for this message (like "ask about this"). */
  context?: string;
  /** When set, this message is a reply in a thread under the message with this id. */
  parentMessageId?: string;
  /** Another chat whose main-channel transcript is prepended to the prompt. */
  referenceChatId?: string;
}

export interface AddMessageOptions {
  context?: string;
  parentMessageId?: string;
  referenceChatId?: string;
}

interface AppState {
  chats: Chat[];
  folders: Folder[];
  noteFolders: Folder[];
  activeChatId: string | null;
  sidebarOpen: boolean;
  minimapOpen: boolean;
  /** Messages waiting to be sent (in order). */
  queuedMessages: QueuedMessage[];
  isSending: boolean;
  notes: Note[];
  noteDocuments: Record<string, NoteDocument>;
  highlightsInMessages: MessageHighlight[];
  highlightsInNotes: NoteHighlight[];
  highlightTags: HighlightTag[];
  stickyNotesInMessages: MessageStickyNote[];
  pinnedChatMessages: PinnedChatMessage[];
  /** Ephemeral UI: highlights sidebar (not persisted). */
  messageHighlightPanelOpen: boolean;
  activeMessageHighlightId: string | null;
  /** Persisted: show blue borders on text linked to sticky notes. */
  stickyAnchorsVisible: boolean;
  /** Ephemeral: show every sticky panel in the chat at once. */
  stickyShowAllPanels: boolean;
  prompts: Prompt[];
  promptFolders: Folder[];
  /** Ephemeral: chat to attach as reference for the next message (not persisted). */
  pendingReferenceChatId: string | null;
}

interface AppActions {
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setMinimapOpen: (open: boolean) => void;
  toggleMinimap: () => void;
  createChat: () => string;
  branchChat: (chatId: string) => string;
  setActiveChat: (id: string | null) => void;
  addMessage: (chatId: string, content: string, options?: AddMessageOptions) => void;
  setPendingReferenceChat: (id: string | null) => void;
  renameChat: (chatId: string, title: string) => void;
  togglePinChat: (chatId: string) => void;
  deleteChat: (chatId: string) => void;
  createFolder: (name: string, parentId?: string | null) => string;
  renameFolder: (folderId: string, name: string) => void;
  updateFolder: (folderId: string, updates: Partial<Pick<Folder, 'name' | 'description' | 'color'>>) => void;
  deleteFolder: (folderId: string) => void;
  moveFolder: (folderId: string, newParentId: string | null) => void;
  moveChatToFolder: (chatId: string, folderId: string | null) => void;
  setChatColor: (chatId: string, color?: string) => void;
  createNoteFolder: (name: string, parentId?: string | null) => string;
  renameNoteFolder: (folderId: string, name: string) => void;
  updateNoteFolder: (folderId: string, updates: Partial<Pick<Folder, 'name' | 'description' | 'color'>>) => void;
  deleteNoteFolder: (folderId: string) => void;
  moveNoteFolder: (folderId: string, newParentId: string | null) => void;
  moveNoteToFolder: (noteId: string, folderId: string | null) => void;
  createNote: (options?: { linkedMessageId?: string; linkedChatId?: string; folderId?: string | null }) => string;
  updateNote: (noteId: string, updates: Partial<Pick<Note, 'title' | 'folderId'>>) => void;
  deleteNote: (noteId: string) => void;
  setNoteDocument: (noteId: string, doc: NoteDocument) => void;
  addMessageHighlight: (highlight: Omit<MessageHighlight, 'id'>) => string;
  updateMessageHighlight: (
    id: string,
    updates: Partial<Pick<MessageHighlight, 'color' | 'note' | 'tagId'>>
  ) => void;
  removeMessageHighlight: (id: string) => void;
  addHighlightTag: (chatId: string, label: string) => string | null;
  updateHighlightTag: (tagId: string, updates: Partial<Pick<HighlightTag, 'label'>>) => void;
  deleteHighlightTag: (tagId: string) => void;
  openMessageHighlightPanel: (highlightId: string) => void;
  closeMessageHighlightPanel: () => void;
  setActiveMessageHighlightId: (id: string | null) => void;
  addNoteHighlight: (highlight: Omit<NoteHighlight, 'id'>) => void;
  removeNoteHighlight: (id: string) => void;
  addMessageStickyNote: (note: Omit<MessageStickyNote, 'id' | 'createdAt'>) => string;
  updateMessageStickyNote: (id: string, updates: Partial<Pick<MessageStickyNote, 'body'>>) => void;
  removeMessageStickyNote: (id: string) => void;
  pinMessage: (chatId: string, messageId: string) => void;
  unpinMessage: (chatId: string, messageId: string) => void;
  setMessageTags: (chatId: string, messageId: string, tags: string[]) => void;
  setStickyAnchorsVisible: (visible: boolean) => void;
  setStickyShowAllPanels: (show: boolean) => void;
  exitStickyShowAll: () => void;
  createPrompt: (initial?: Partial<Omit<Prompt, 'id' | 'updatedAt'>>) => string;
  updatePrompt: (promptId: string, updates: Partial<Omit<Prompt, 'id' | 'updatedAt'>>) => void;
  deletePrompt: (promptId: string) => void;
  togglePromptFavorite: (promptId: string) => void;
  createPromptFolder: (name: string, parentId?: string | null) => string;
  renamePromptFolder: (folderId: string, name: string) => void;
  updatePromptFolder: (folderId: string, updates: Partial<Pick<Folder, 'name' | 'description' | 'color'>>) => void;
  deletePromptFolder: (folderId: string) => void;
  movePromptFolder: (folderId: string, newParentId: string | null) => void;
}

type StoreContextValue = AppState & AppActions;

const StoreContext = createContext<StoreContextValue | null>(null);

function persist(state: AppState): void {
  saveState({
    chats: state.chats,
    folders: state.folders,
    noteFolders: state.noteFolders,
    activeChatId: state.activeChatId,
    notes: state.notes,
    noteDocuments: state.noteDocuments,
    highlightsInMessages: state.highlightsInMessages,
    highlightsInNotes: state.highlightsInNotes,
    highlightTags: state.highlightTags,
    stickyNotesInMessages: state.stickyNotesInMessages,
    pinnedChatMessages: state.pinnedChatMessages,
    stickyAnchorsVisible: state.stickyAnchorsVisible,
    prompts: state.prompts,
    promptFolders: state.promptFolders,
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => {
    const loaded = loadState();
    return {
      ...loaded,
      prompts: loaded.prompts ?? [],
      promptFolders: loaded.promptFolders ?? [],
      stickyNotesInMessages: loaded.stickyNotesInMessages ?? [],
      pinnedChatMessages: loaded.pinnedChatMessages ?? [],
      stickyAnchorsVisible: loaded.stickyAnchorsVisible !== false,
      stickyShowAllPanels: false,
      sidebarOpen: true,
      minimapOpen: false,
      queuedMessages: [],
      isSending: false,
      messageHighlightPanelOpen: false,
      activeMessageHighlightId: null,
      pendingReferenceChatId: null,
    };
  });
  const chatsRef = useRef(state.chats);
  chatsRef.current = state.chats;
  const queueRef = useRef<QueuedMessage[]>([]);
  const workerRunningRef = useRef(false);
  const threadContextRef = useRef<ContextMessage[]>([]);
  const branchCreatedIdRef = useRef('');

  useEffect(() => {
    persist(state);
  }, [
    state.chats,
    state.folders,
    state.noteFolders,
    state.activeChatId,
    state.notes,
    state.noteDocuments,
    state.highlightsInMessages,
    state.highlightsInNotes,
    state.highlightTags,
    state.stickyNotesInMessages,
    state.pinnedChatMessages,
    state.stickyAnchorsVisible,
    state.prompts,
    state.promptFolders,
  ]);

  const setSidebarOpen = useCallback((open: boolean) => {
    setState((s) => ({ ...s, sidebarOpen: open }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setState((s) => ({ ...s, sidebarOpen: !s.sidebarOpen }));
  }, []);

  const setMinimapOpen = useCallback((open: boolean) => {
    setState((s) => ({ ...s, minimapOpen: open }));
  }, []);

  const toggleMinimap = useCallback(() => {
    setState((s) => ({ ...s, minimapOpen: !s.minimapOpen }));
  }, []);

  const createChat = useCallback((): string => {
    const id = crypto.randomUUID();
    const chat: Chat = {
      id,
      title: 'New chat',
      folderId: null,
      messages: [],
      createdAt: new Date().toISOString(),
      pinned: false,
    };
    setState((s) => ({
      ...s,
      chats: [chat, ...s.chats],
      activeChatId: id,
    }));
    return id;
  }, []);

  const setActiveChat = useCallback((id: string | null) => {
    setState((s) => ({ ...s, activeChatId: id }));
  }, []);

  const setPendingReferenceChat = useCallback((id: string | null) => {
    setState((s) => ({ ...s, pendingReferenceChatId: id }));
  }, []);

  const processQueue = useCallback(async () => {
    workerRunningRef.current = true;
    setState((s) => ({ ...s, isSending: true }));

    while (queueRef.current.length > 0) {
      const { chatId, content, context, parentMessageId, referenceChatId } =
        queueRef.current.shift()!;
      setState((s) => ({ ...s, queuedMessages: [...queueRef.current] }));

      const refChat = referenceChatId
        ? chatsRef.current.find((c) => c.id === referenceChatId)
        : undefined;
      const referenceBlock = refChat ? formatReferencedChatForPrompt(refChat) : undefined;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content,
        ...(context?.trim() ? { contextUsed: context.trim() } : {}),
        ...(referenceChatId ? { referencedChatId: referenceChatId } : {}),
        ...(parentMessageId ? { parentMessageId } : {}),
      };
      setState((s) => {
        const chats = s.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                messages: [...c.messages, userMsg],
                title: c.title === 'New chat' ? content.slice(0, 50) || 'New chat' : c.title,
              }
            : c
        );
        const chatBeforeUpdate = s.chats.find((c) => c.id === chatId);
        if (parentMessageId && chatBeforeUpdate) {
          const mainChannel = chatBeforeUpdate.messages.filter((m) => !m.parentMessageId);
          const rootIndex = mainChannel.findIndex((m) => m.id === parentMessageId);
          const contextMessages: ContextMessage[] = [];
          if (rootIndex >= 0) {
            for (let i = 0; i <= rootIndex; i++) {
              contextMessages.push({
                role: mainChannel[i].role,
                content: mainChannel[i].content,
              });
            }
          }
          const threadReplies = chatBeforeUpdate.messages.filter(
            (m) => m.parentMessageId === parentMessageId
          );
          for (const m of threadReplies) {
            contextMessages.push({ role: m.role, content: m.content });
          }
          threadContextRef.current = contextMessages;
        } else {
          threadContextRef.current = [];
        }
        return { ...s, chats };
      });

      const promptForApi = buildPromptWithContext(content, context, referenceBlock);
      const apiOptions =
        parentMessageId && threadContextRef.current.length > 0
          ? { contextMessages: threadContextRef.current }
          : undefined;
      const assistantContent = await getAssistantResponse(promptForApi, apiOptions);
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: assistantContent,
        ...(parentMessageId ? { parentMessageId } : {}),
      };
      setState((s) => ({
        ...s,
        chats: s.chats.map((c) =>
          c.id === chatId ? { ...c, messages: [...c.messages, assistantMsg] } : c
        ),
      }));
    }

    workerRunningRef.current = false;
    setState((s) => ({ ...s, isSending: false, queuedMessages: [] }));
  }, []);

  const addMessage = useCallback(
    (chatId: string, content: string, options?: AddMessageOptions) => {
      queueRef.current.push({
        chatId,
        content,
        context: options?.context?.trim() || undefined,
        parentMessageId: options?.parentMessageId,
        referenceChatId: options?.referenceChatId,
      });
      setState((s) => ({ ...s, queuedMessages: [...queueRef.current] }));

      if (!workerRunningRef.current) {
        processQueue();
      }
    },
    [processQueue]
  );

  const renameChat = useCallback((chatId: string, title: string) => {
    setState((s) => ({
      ...s,
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, title: title.trim() || c.title } : c)),
    }));
  }, []);

  const togglePinChat = useCallback((chatId: string) => {
    setState((s) => ({
      ...s,
      chats: s.chats.map((c) =>
        c.id === chatId ? { ...c, pinned: !(c.pinned ?? false) } : c
      ),
    }));
  }, []);

  const deleteChat = useCallback((chatId: string) => {
    setState((s) => ({
      ...s,
      chats: s.chats.filter((c) => c.id !== chatId),
      activeChatId: s.activeChatId === chatId ? null : s.activeChatId,
      pendingReferenceChatId:
        s.pendingReferenceChatId === chatId ? null : s.pendingReferenceChatId,
      highlightsInMessages: s.highlightsInMessages.filter((h) => h.chatId !== chatId),
      highlightTags: s.highlightTags.filter((t) => t.chatId !== chatId),
      stickyNotesInMessages: s.stickyNotesInMessages.filter((n) => n.chatId !== chatId),
      pinnedChatMessages: s.pinnedChatMessages.filter((p) => p.chatId !== chatId),
    }));
  }, []);

  const pinMessage = useCallback((chatId: string, messageId: string) => {
    setState((s) => {
      if (s.pinnedChatMessages.some((p) => p.chatId === chatId && p.messageId === messageId)) {
        return s;
      }
      return {
        ...s,
        pinnedChatMessages: [...s.pinnedChatMessages, { chatId, messageId }],
      };
    });
  }, []);

  const unpinMessage = useCallback((chatId: string, messageId: string) => {
    setState((s) => ({
      ...s,
      pinnedChatMessages: s.pinnedChatMessages.filter(
        (p) => !(p.chatId === chatId && p.messageId === messageId)
      ),
    }));
  }, []);

  const setMessageTags = useCallback((chatId: string, messageId: string, tags: string[]) => {
    const normalized = normalizeTagsArray(tags);
    setState((s) => ({
      ...s,
      chats: s.chats.map((c) => {
        if (c.id !== chatId) return c;
        return {
          ...c,
          messages: c.messages.map((m) => {
            if (m.id !== messageId || m.role !== 'assistant') return m;
            if (normalized.length === 0) {
              const { tags, ...rest } = m;
              void tags;
              return rest;
            }
            return { ...m, tags: normalized };
          }),
        };
      }),
    }));
  }, []);

  const branchChat = useCallback((chatId: string): string => {
    branchCreatedIdRef.current = '';
    setState((s) => {
      const chat = s.chats.find((c) => c.id === chatId);
      if (!chat) return s;
      const mainChannel = chat.messages.filter((m) => !m.parentMessageId);
      if (mainChannel.length === 0) return s;
      const newId = crypto.randomUUID();
      branchCreatedIdRef.current = newId;
      const copiedMessages: Message[] = mainChannel.map((m) => ({
        id: crypto.randomUUID(),
        role: m.role,
        content: m.content,
        ...(m.contextUsed ? { contextUsed: m.contextUsed } : {}),
        ...(m.referencedChatId ? { referencedChatId: m.referencedChatId } : {}),
        ...(m.tags?.length ? { tags: [...m.tags] } : {}),
      }));
      const branchTitle =
        chat.title.length > 40 ? `Branch: ${chat.title.slice(0, 40)}…` : `Branch: ${chat.title}`;
      const newChat: Chat = {
        id: newId,
        title: branchTitle,
        folderId: null,
        messages: copiedMessages,
        createdAt: new Date().toISOString(),
        pinned: false,
      };
      return {
        ...s,
        chats: [newChat, ...s.chats],
        activeChatId: newChat.id,
      };
    });
    return branchCreatedIdRef.current;
  }, []);

  const createFolder = useCallback((name: string, parentId?: string | null): string => {
    const id = crypto.randomUUID();
    const folder: Folder = {
      id,
      name: name.trim() || 'New folder',
      parentId: parentId ?? null,
    };
    setState((s) => ({ ...s, folders: [...s.folders, folder] }));
    return id;
  }, []);

  const renameFolder = useCallback((folderId: string, name: string) => {
    setState((s) => ({
      ...s,
      folders: s.folders.map((f) =>
        f.id === folderId ? { ...f, name: name.trim() || f.name } : f
      ),
    }));
  }, []);

  const updateFolder = useCallback(
    (folderId: string, updates: Partial<Pick<Folder, 'name' | 'description' | 'color'>>) => {
      setState((s) => ({
        ...s,
        folders: s.folders.map((f) =>
          f.id === folderId ? { ...f, ...updates } : f
        ),
      }));
    },
    []
  );

  function getDescendantIds(folders: Folder[], folderId: string): Set<string> {
    const ids = new Set<string>([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        const parentId = f.parentId ?? null;
        if (parentId !== null && ids.has(parentId) && !ids.has(f.id)) {
          ids.add(f.id);
          added = true;
        }
      }
    }
    return ids;
  }

  const deleteFolder = useCallback((folderId: string) => {
    setState((s) => {
      const toRemove = getDescendantIds(s.folders, folderId);
      return {
        ...s,
        folders: s.folders.filter((f) => !toRemove.has(f.id)),
        chats: s.chats.map((c) =>
          c.folderId && toRemove.has(c.folderId) ? { ...c, folderId: null } : c
        ),
      };
    });
  }, []);

  const moveFolder = useCallback((folderId: string, newParentId: string | null) => {
    setState((s) => {
      const descendants = getDescendantIds(s.folders, folderId);
      if (newParentId !== null && descendants.has(newParentId)) return s;
      return {
        ...s,
        folders: s.folders.map((f) =>
          f.id === folderId ? { ...f, parentId: newParentId } : f
        ),
      };
    });
  }, []);

  const moveChatToFolder = useCallback((chatId: string, folderId: string | null) => {
    setState((s) => ({
      ...s,
      chats: s.chats.map((c) => (c.id === chatId ? { ...c, folderId } : c)),
    }));
  }, []);

  const setChatColor = useCallback((chatId: string, color?: string) => {
    setState((s) => ({
      ...s,
      chats: s.chats.map((c) =>
        c.id === chatId ? { ...c, color: color || undefined } : c
      ),
    }));
  }, []);

  const createNoteFolder = useCallback((name: string, parentId?: string | null): string => {
    const id = crypto.randomUUID();
    const folder: Folder = {
      id,
      name: name.trim() || 'New folder',
      parentId: parentId ?? null,
    };
    setState((s) => ({ ...s, noteFolders: [...s.noteFolders, folder] }));
    return id;
  }, []);

  const renameNoteFolder = useCallback((folderId: string, name: string) => {
    setState((s) => ({
      ...s,
      noteFolders: s.noteFolders.map((f) =>
        f.id === folderId ? { ...f, name: name.trim() || f.name } : f
      ),
    }));
  }, []);

  const updateNoteFolder = useCallback(
    (folderId: string, updates: Partial<Pick<Folder, 'name' | 'description' | 'color'>>) => {
      setState((s) => ({
        ...s,
        noteFolders: s.noteFolders.map((f) =>
          f.id === folderId ? { ...f, ...updates } : f
        ),
      }));
    },
    []
  );

  const deleteNoteFolder = useCallback((folderId: string) => {
    setState((s) => {
      const toRemove = getDescendantIds(s.noteFolders, folderId);
      return {
        ...s,
        noteFolders: s.noteFolders.filter((f) => !toRemove.has(f.id)),
        notes: s.notes.map((n) =>
          n.folderId && toRemove.has(n.folderId) ? { ...n, folderId: null } : n
        ),
      };
    });
  }, []);

  const moveNoteFolder = useCallback((folderId: string, newParentId: string | null) => {
    setState((s) => {
      const descendants = getDescendantIds(s.noteFolders, folderId);
      if (newParentId !== null && descendants.has(newParentId)) return s;
      return {
        ...s,
        noteFolders: s.noteFolders.map((f) =>
          f.id === folderId ? { ...f, parentId: newParentId } : f
        ),
      };
    });
  }, []);

  const moveNoteToFolder = useCallback((noteId: string, folderId: string | null) => {
    setState((s) => ({
      ...s,
      notes: s.notes.map((n) =>
        n.id === noteId
          ? { ...n, folderId, updatedAt: new Date().toISOString() }
          : n
      ),
    }));
  }, []);

  const createNote = useCallback(
    (options?: { linkedMessageId?: string; linkedChatId?: string; folderId?: string | null }) => {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const note: Note = {
        id,
        title: 'Untitled',
        folderId: options?.folderId ?? null,
        createdAt: now,
        updatedAt: now,
        linkedMessageId: options?.linkedMessageId ?? null,
        linkedChatId: options?.linkedChatId ?? null,
      };
      setState((s) => ({
        ...s,
        notes: [note, ...s.notes],
        noteDocuments: s.noteDocuments,
      }));
      return id;
    },
    []
  );

  const updateNote = useCallback(
    (noteId: string, updates: Partial<Pick<Note, 'title' | 'folderId'>>) => {
      setState((s) => ({
        ...s,
        notes: s.notes.map((n) =>
          n.id === noteId
            ? { ...n, ...updates, updatedAt: new Date().toISOString() }
            : n
        ),
      }));
    },
    []
  );

  const deleteNote = useCallback((noteId: string) => {
    setState((s) => {
      const { [noteId]: _, ...rest } = s.noteDocuments;
      return {
        ...s,
        notes: s.notes.filter((n) => n.id !== noteId),
        noteDocuments: rest,
        highlightsInNotes: s.highlightsInNotes.filter((h) => h.noteId !== noteId),
      };
    });
  }, []);

  const setNoteDocument = useCallback((noteId: string, doc: NoteDocument) => {
    setState((s) => ({
      ...s,
      noteDocuments: { ...s.noteDocuments, [noteId]: doc },
      notes: s.notes.map((n) =>
        n.id === noteId ? { ...n, updatedAt: new Date().toISOString() } : n
      ),
    }));
  }, []);

  const addMessageHighlight = useCallback((highlight: Omit<MessageHighlight, 'id'>) => {
    const id = crypto.randomUUID();
    setState((s) => ({
      ...s,
      highlightsInMessages: [...s.highlightsInMessages, { ...highlight, id }],
    }));
    return id;
  }, []);

  const updateMessageHighlight = useCallback(
    (id: string, updates: Partial<Pick<MessageHighlight, 'color' | 'note' | 'tagId'>>) => {
      setState((s) => ({
        ...s,
        highlightsInMessages: s.highlightsInMessages.map((h) =>
          h.id === id ? { ...h, ...updates } : h
        ),
      }));
    },
    []
  );

  const addHighlightTag = useCallback((chatId: string, label: string): string | null => {
    const trimmed = label.trim();
    if (!trimmed) return null;
    const id = crypto.randomUUID();
    const tag: HighlightTag = { id, chatId, label: trimmed };
    setState((s) => ({
      ...s,
      highlightTags: [...s.highlightTags, tag],
    }));
    return id;
  }, []);

  const updateHighlightTag = useCallback(
    (tagId: string, updates: Partial<Pick<HighlightTag, 'label'>>) => {
      setState((s) => ({
        ...s,
        highlightTags: s.highlightTags.map((t) => {
          if (t.id !== tagId) return t;
          if (updates.label !== undefined) {
            const trimmed = updates.label.trim();
            return { ...t, label: trimmed || t.label };
          }
          return { ...t, ...updates };
        }),
      }));
    },
    []
  );

  const deleteHighlightTag = useCallback((tagId: string) => {
    setState((s) => ({
      ...s,
      highlightTags: s.highlightTags.filter((t) => t.id !== tagId),
      highlightsInMessages: s.highlightsInMessages.map((h) =>
        h.tagId === tagId ? { ...h, tagId: undefined } : h
      ),
    }));
  }, []);

  const removeMessageHighlight = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      highlightsInMessages: s.highlightsInMessages.filter((h) => h.id !== id),
      activeMessageHighlightId:
        s.activeMessageHighlightId === id ? null : s.activeMessageHighlightId,
    }));
  }, []);

  const openMessageHighlightPanel = useCallback((highlightId: string) => {
    setState((s) => ({
      ...s,
      messageHighlightPanelOpen: true,
      activeMessageHighlightId: highlightId,
    }));
  }, []);

  const closeMessageHighlightPanel = useCallback(() => {
    setState((s) => ({
      ...s,
      messageHighlightPanelOpen: false,
    }));
  }, []);

  const setActiveMessageHighlightId = useCallback((id: string | null) => {
    setState((s) => ({ ...s, activeMessageHighlightId: id }));
  }, []);

  const addNoteHighlight = useCallback((highlight: Omit<NoteHighlight, 'id'>) => {
    const id = crypto.randomUUID();
    setState((s) => ({
      ...s,
      highlightsInNotes: [...s.highlightsInNotes, { ...highlight, id }],
    }));
  }, []);

  const removeNoteHighlight = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      highlightsInNotes: s.highlightsInNotes.filter((h) => h.id !== id),
    }));
  }, []);

  const addMessageStickyNote = useCallback((note: Omit<MessageStickyNote, 'id' | 'createdAt'>) => {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    setState((s) => ({
      ...s,
      stickyNotesInMessages: [...s.stickyNotesInMessages, { ...note, id, createdAt }],
    }));
    return id;
  }, []);

  const updateMessageStickyNote = useCallback(
    (id: string, updates: Partial<Pick<MessageStickyNote, 'body'>>) => {
      setState((s) => ({
        ...s,
        stickyNotesInMessages: s.stickyNotesInMessages.map((n) =>
          n.id === id ? { ...n, ...updates } : n
        ),
      }));
    },
    []
  );

  const removeMessageStickyNote = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      stickyNotesInMessages: s.stickyNotesInMessages.filter((n) => n.id !== id),
    }));
  }, []);

  const setStickyAnchorsVisible = useCallback((visible: boolean) => {
    setState((s) => ({ ...s, stickyAnchorsVisible: visible }));
  }, []);

  const setStickyShowAllPanels = useCallback((show: boolean) => {
    setState((s) => ({ ...s, stickyShowAllPanels: show }));
  }, []);

  const exitStickyShowAll = useCallback(() => {
    setState((s) => ({ ...s, stickyShowAllPanels: false }));
  }, []);

  const createPrompt = useCallback((initial?: Partial<Omit<Prompt, 'id' | 'updatedAt'>>): string => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const prompt: Prompt = {
      id,
      title: (initial?.title ?? 'Untitled').trim() || 'Untitled',
      body: initial?.body ?? '',
      description: initial?.description,
      tags: initial?.tags ?? [],
      language: initial?.language,
      folderId: initial?.folderId ?? null,
      favorite: initial?.favorite ?? false,
      isPublic: initial?.isPublic ?? false,
      updatedAt: now,
      stepCount: initial?.stepCount,
    };
    setState((s) => ({ ...s, prompts: [prompt, ...s.prompts] }));
    return id;
  }, []);

  const updatePrompt = useCallback(
    (promptId: string, updates: Partial<Omit<Prompt, 'id' | 'updatedAt'>>) => {
      const now = new Date().toISOString();
      setState((s) => ({
        ...s,
        prompts: s.prompts.map((p) =>
          p.id === promptId ? { ...p, ...updates, updatedAt: now } : p
        ),
      }));
    },
    []
  );

  const deletePrompt = useCallback((promptId: string) => {
    setState((s) => ({
      ...s,
      prompts: s.prompts.filter((p) => p.id !== promptId),
    }));
  }, []);

  const togglePromptFavorite = useCallback((promptId: string) => {
    const now = new Date().toISOString();
    setState((s) => ({
      ...s,
      prompts: s.prompts.map((p) =>
        p.id === promptId ? { ...p, favorite: !p.favorite, updatedAt: now } : p
      ),
    }));
  }, []);

  const createPromptFolder = useCallback((name: string, parentId?: string | null): string => {
    const id = crypto.randomUUID();
    const folder: Folder = {
      id,
      name: name.trim() || 'New folder',
      parentId: parentId ?? null,
    };
    setState((s) => ({ ...s, promptFolders: [...s.promptFolders, folder] }));
    return id;
  }, []);

  const renamePromptFolder = useCallback((folderId: string, name: string) => {
    setState((s) => ({
      ...s,
      promptFolders: s.promptFolders.map((f) =>
        f.id === folderId ? { ...f, name: name.trim() || f.name } : f
      ),
    }));
  }, []);

  const updatePromptFolder = useCallback(
    (folderId: string, updates: Partial<Pick<Folder, 'name' | 'description' | 'color'>>) => {
      setState((s) => ({
        ...s,
        promptFolders: s.promptFolders.map((f) =>
          f.id === folderId ? { ...f, ...updates } : f
        ),
      }));
    },
    []
  );

  const deletePromptFolder = useCallback((folderId: string) => {
    setState((s) => {
      const toRemove = getDescendantIds(s.promptFolders, folderId);
      return {
        ...s,
        promptFolders: s.promptFolders.filter((f) => !toRemove.has(f.id)),
        prompts: s.prompts.map((p) =>
          p.folderId && toRemove.has(p.folderId) ? { ...p, folderId: null } : p
        ),
      };
    });
  }, []);

  const movePromptFolder = useCallback((folderId: string, newParentId: string | null) => {
    setState((s) => {
      const descendants = getDescendantIds(s.promptFolders, folderId);
      if (newParentId !== null && descendants.has(newParentId)) return s;
      return {
        ...s,
        promptFolders: s.promptFolders.map((f) =>
          f.id === folderId ? { ...f, parentId: newParentId } : f
        ),
      };
    });
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      ...state,
      setSidebarOpen,
      toggleSidebar,
      setMinimapOpen,
      toggleMinimap,
      createChat,
      branchChat,
      setActiveChat,
      addMessage,
      setPendingReferenceChat,
      renameChat,
      togglePinChat,
      deleteChat,
      createFolder,
      renameFolder,
      updateFolder,
      deleteFolder,
      moveFolder,
      moveChatToFolder,
      setChatColor,
      createNoteFolder,
      renameNoteFolder,
      updateNoteFolder,
      deleteNoteFolder,
      moveNoteFolder,
      moveNoteToFolder,
      createNote,
      updateNote,
      deleteNote,
      setNoteDocument,
      addMessageHighlight,
      updateMessageHighlight,
      removeMessageHighlight,
      addHighlightTag,
      updateHighlightTag,
      deleteHighlightTag,
      openMessageHighlightPanel,
      closeMessageHighlightPanel,
      setActiveMessageHighlightId,
      addNoteHighlight,
      removeNoteHighlight,
      addMessageStickyNote,
      updateMessageStickyNote,
      removeMessageStickyNote,
      pinMessage,
      unpinMessage,
      setMessageTags,
      setStickyAnchorsVisible,
      setStickyShowAllPanels,
      exitStickyShowAll,
      createPrompt,
      updatePrompt,
      deletePrompt,
      togglePromptFavorite,
      createPromptFolder,
      renamePromptFolder,
      updatePromptFolder,
      deletePromptFolder,
      movePromptFolder,
    }),
    [
      state,
      setSidebarOpen,
      toggleSidebar,
      setMinimapOpen,
      toggleMinimap,
      createChat,
      branchChat,
      setActiveChat,
      addMessage,
      setPendingReferenceChat,
      renameChat,
      togglePinChat,
      deleteChat,
      createFolder,
      renameFolder,
      updateFolder,
      deleteFolder,
      moveFolder,
      moveChatToFolder,
      setChatColor,
      createNoteFolder,
      renameNoteFolder,
      updateNoteFolder,
      deleteNoteFolder,
      moveNoteFolder,
      moveNoteToFolder,
      createNote,
      updateNote,
      deleteNote,
      setNoteDocument,
      addMessageHighlight,
      updateMessageHighlight,
      removeMessageHighlight,
      addHighlightTag,
      updateHighlightTag,
      deleteHighlightTag,
      openMessageHighlightPanel,
      closeMessageHighlightPanel,
      setActiveMessageHighlightId,
      addNoteHighlight,
      removeNoteHighlight,
      addMessageStickyNote,
      updateMessageStickyNote,
      removeMessageStickyNote,
      pinMessage,
      unpinMessage,
      setMessageTags,
      setStickyAnchorsVisible,
      setStickyShowAllPanels,
      exitStickyShowAll,
      createPrompt,
      updatePrompt,
      deletePrompt,
      togglePromptFavorite,
      createPromptFolder,
      renamePromptFolder,
      updatePromptFolder,
      deletePromptFolder,
      movePromptFolder,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
